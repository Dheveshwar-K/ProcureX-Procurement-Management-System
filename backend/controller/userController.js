import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User, {
  Department,
  Supplier,
  SupplierDocument,
  ProductCategory,
  Product,
  StockMovement,
  PurchaseRequisition,
  RFQ,
  Quotation,
  PurchaseOrder,
  GoodsReceipt,
  SupplierInvoice,
  Payment,
  Budget,
  Contract,
  ApprovalRule,
  Notification,
  AuditLog,
  OrganizationSettings,
  CalendarEvent,
  roundMoney,
  calculateLineTotals,
  normalizeRole,
} from "../model/user.js";
import {
  recordAuditLog,
  createNotification,
  generateSequenceCode,
  getOrgSettings,
  resolveApprovalRoles,
  maskSupplierForRole,
  runWithTransaction,
} from "../middleware/roleMiddlWare.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import { sanitizeObject, sanitizeString } from "../utils/sanitizeOutput.js";
import logger from "../utils/logger.js";

const buildCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 24 * 60 * 60 * 1000,
});

const serializeUser = (userDoc) => {
  const u = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete u.password;
  u.role = normalizeRole(u.role);
  return u;
};

// ============================================================================
// 1. AUTHENTICATION & PROFILE
// ============================================================================

export const registerUser = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const { name, email, department, age, password, phone, designation } = body;

    if (!name || !email || !department || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, department, and password are required.",
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    // Always enforce least-privilege default role on public registration
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      department: department.trim(),
      age: age ? Number(age) : 25,
      phone: phone || "",
      designation: designation || "Procurement Requester",
      password: hashedPassword,
      role: "employee",
      isActive: true,
    });

    await recordAuditLog({
      req,
      user,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user._id,
      entityIdentifier: user.email,
      changes: { department: user.department, role: "employee" },
    });

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: serializeUser(user),
    });
  } catch (error) {
    logger.error("Error registering user", { error: error.message });
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = sanitizeObject(req.body || {});
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
      "+password"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Contact Super Admin.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await recordAuditLog({
        req,
        user,
        action: "USER_LOGIN_FAILED",
        entityType: "User",
        entityId: user._id,
        entityIdentifier: user.email,
        result: "FAILURE",
      });
      return res.status(401).json({
        success: false,
        message: "Invalid Password",
      });
    }

    user.lastLoginAt = new Date();
    user.loginHistory = [
      {
        timestamp: new Date(),
        ipAddress: req.ip || "",
        userAgent: String(req.headers["user-agent"] || "").slice(0, 120),
      },
      ...(user.loginHistory || []).slice(0, 14),
    ];
    await user.save();

    const normalizedRole = normalizeRole(user.role);
    const token = jwt.sign(
      {
        id: user._id,
        name: user.name,
        email: user.email,
        department: user.department,
        role: normalizedRole,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.cookie("token", token, buildCookieOptions());

    await recordAuditLog({
      req,
      user,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user._id,
      entityIdentifier: user.email,
      changes: { role: normalizedRole },
    });

    return res.json({
      success: true,
      message: "Login successful",
      user: serializeUser(user),
    });
  } catch (error) {
    logger.error("Login error", { error: error.message });
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const logoutUser = async (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  });
  return res.json({ success: true, message: "Logged out successfully" });
};

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    return res.json({
      success: true,
      user: serializeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (body.name) user.name = body.name.trim();
    if (body.phone !== undefined) user.phone = body.phone;
    if (body.designation) user.designation = body.designation;
    if (body.employeeId !== undefined) user.employeeId = body.employeeId;
    if (body.reportingManager !== undefined) user.reportingManager = body.reportingManager;
    if (body.language) user.language = body.language;
    if (body.theme) user.theme = body.theme;
    if (body.twoFactorEnabled !== undefined) user.twoFactorEnabled = Boolean(body.twoFactorEnabled);
    if (body.notificationPreferences && typeof body.notificationPreferences === "object") {
      user.notificationPreferences = {
        ...(user.notificationPreferences?.toObject?.() || user.notificationPreferences || {}),
        ...body.notificationPreferences,
      };
    }
    if (body.newPassword) {
      if (String(body.newPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters.",
        });
      }
      user.password = await bcrypt.hash(body.newPassword, 10);
    }

    await user.save();
    await recordAuditLog({
      req,
      action: "PROFILE_UPDATED",
      entityType: "User",
      entityId: user._id,
      entityIdentifier: user.email,
    });

    return res.json({
      success: true,
      message: "Profile updated successfully",
      user: serializeUser(user),
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

// ============================================================================
// 2. USER & DEPARTMENT MANAGEMENT
// ============================================================================

export const getUsers = async (req, res) => {
  try {
    const { search = "", department = "", role = "" } = req.query;
    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }
    if (department) filter.department = department;
    if (role) filter.role = role;

    const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
    return res.status(200).json(users.map(serializeUser));
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const addUser = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    let imageUrl = body.imageUrl || "";
    let imagePublicId = body.imagePublicId || "";

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, req.file.originalname, "procurex-avatars");
      imageUrl = result.secure_url;
      imagePublicId = result.public_id;
    }

    const existing = await User.findOne({ email: String(body.email || "").toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email already exists." });
    }

    const hashedPassword = await bcrypt.hash(body.password || "ProcureX@123", 10);
    const user = await User.create({
      name: body.name,
      email: body.email,
      department: body.department,
      age: body.age ? Number(body.age) : 28,
      phone: body.phone || "",
      designation: body.designation || "Procurement Staff",
      role: body.role || "employee",
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      password: hashedPassword,
      imageUrl,
      imagePublicId,
    });

    await recordAuditLog({
      req,
      action: "USER_CREATED",
      entityType: "User",
      entityId: user._id,
      entityIdentifier: user.email,
      changes: { role: normalizeRole(user.role), department: user.department },
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user: serializeUser(user),
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    return res.status(200).json(serializeUser(user));
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateUser = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const existing = await User.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const previousRole = normalizeRole(existing.role);
    const previousActive = existing.isActive;

    const allowedFields = [
      "name",
      "email",
      "department",
      "age",
      "phone",
      "designation",
      "role",
      "isActive",
    ];
    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        existing[key] = body[key];
      }
    }
    if (body.password) {
      existing.password = await bcrypt.hash(body.password, 10);
    }

    await existing.save();
    const newRole = normalizeRole(existing.role);

    if (previousRole !== newRole || previousActive !== existing.isActive) {
      await recordAuditLog({
        req,
        action: "ROLE_PERMISSION_MODIFIED",
        entityType: "User",
        entityId: existing._id,
        entityIdentifier: existing.email,
        changes: {
          previousRole,
          newRole,
          previousActive,
          isActive: existing.isActive,
        },
      });
    } else {
      await recordAuditLog({
        req,
        action: "USER_UPDATED",
        entityType: "User",
        entityId: existing._id,
        entityIdentifier: existing.email,
      });
    }

    return res.status(200).json(serializeUser(existing));
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    if (req.user && req.user.id === req.params.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own active Super Admin account.",
      });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    await recordAuditLog({
      req,
      action: "USER_DEACTIVATED",
      entityType: "User",
      entityId: user._id,
      entityIdentifier: user.email,
    });

    return res.status(200).json({
      success: true,
      message: "User deactivated successfully",
      user: serializeUser(user),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getDepartments = async (req, res) => {
  try {
    const departments = await Department.find({ isActive: true })
      .populate("head", "name email")
      .sort({ name: 1 });
    return res.json({ success: true, departments });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createDepartment = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const dept = await Department.create({
      name: body.name,
      code: body.code,
      costCenter: body.costCenter || "",
      head: body.head || null,
      description: body.description || "",
    });
    await recordAuditLog({
      req,
      action: "DEPARTMENT_CREATED",
      entityType: "Department",
      entityId: dept._id,
      entityIdentifier: dept.code,
    });
    return res.status(201).json({ success: true, department: dept });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 3. SUPPLIER MANAGEMENT & ONBOARDING
// ============================================================================

export const getSuppliers = async (req, res) => {
  try {
    const { search = "", category = "", status = "", onboardingStatus = "", page = 1, limit = 50 } = req.query;
    const filter = { isDeleted: { $ne: true } };
    if (search) {
      filter.$or = [
        { companyName: { $regex: search, $options: "i" } },
        { supplierCode: { $regex: search, $options: "i" } },
        { contactPerson: { $regex: search, $options: "i" } },
        { gstin: { $regex: search, $options: "i" } },
      ];
    }
    if (category) filter.category = category;
    if (status) filter.status = status;
    if (onboardingStatus) filter.onboardingStatus = onboardingStatus;

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      Supplier.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Supplier.countDocuments(filter),
    ]);

    const suppliers = items.map((s) => maskSupplierForRole(s, req.user.role));
    return res.json({ success: true, suppliers, total, page: Number(page) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getSupplierById = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || supplier.isDeleted) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }
    const [documents, purchaseOrders, invoices, contracts] = await Promise.all([
      SupplierDocument.find({ supplier: supplier._id }).sort({ createdAt: -1 }),
      PurchaseOrder.find({ supplier: supplier._id, isDeleted: { $ne: true } })
        .select("poNumber orderDate expectedDeliveryDate grandTotal status")
        .sort({ createdAt: -1 })
        .limit(20),
      SupplierInvoice.find({ supplier: supplier._id, isDeleted: { $ne: true } })
        .select("invoiceNumber internalRef invoiceDate dueDate totalAmount paidAmount outstandingAmount status")
        .sort({ createdAt: -1 })
        .limit(20),
      Contract.find({ supplier: supplier._id }).sort({ expiryDate: 1 }),
    ]);

    return res.json({
      success: true,
      supplier: maskSupplierForRole(supplier, req.user.role),
      documents,
      purchaseOrders,
      invoices,
      contracts,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createSupplier = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.companyName || !body.contactPerson || !body.email || !body.phone || !body.address || !body.category) {
      return res.status(400).json({
        success: false,
        message: "Company name, contact person, email, phone, address, and category are required.",
      });
    }

    const supplierCode = await generateSequenceCode(Supplier, "supplierCode", "SUP");
    const supplier = await Supplier.create({
      supplierCode,
      companyName: body.companyName,
      contactPerson: body.contactPerson,
      email: body.email,
      phone: body.phone,
      address: body.address,
      city: body.city || "",
      state: body.state || "",
      pincode: body.pincode || "",
      gstin: body.gstin || "",
      pan: body.pan || "",
      category: body.category,
      paymentTerms: body.paymentTerms || "Net 30",
      bankDetails: body.bankDetails || {},
      onboardingStatus: body.gstin ? "documents_submitted" : "pending_verification",
      status: "inactive", // Must be verified & activated before restricted procurement ops
      createdBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: "SUPPLIER_CREATED",
      entityType: "Supplier",
      entityId: supplier._id,
      entityIdentifier: supplier.supplierCode,
      changes: { companyName: supplier.companyName, category: supplier.category },
    });

    return res.status(201).json({
      success: true,
      message: "Supplier registered successfully (pending verification).",
      supplier: maskSupplierForRole(supplier, req.user.role),
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateSupplier = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || supplier.isDeleted) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    const fields = [
      "companyName",
      "contactPerson",
      "email",
      "phone",
      "website",
      "address",
      "city",
      "state",
      "country",
      "pincode",
      "gstin",
      "pan",
      "businessRegNumber",
      "category",
      "paymentTerms",
      "isPreferred",
      "riskLevel",
      "riskNotes",
      "contacts",
      "bankDetails",
    ];
    for (const f of fields) {
      if (body[f] !== undefined) supplier[f] = body[f];
    }
    if (body.performance) {
      supplier.performance = { ...supplier.performance.toObject(), ...body.performance };
    }

    await supplier.save();
    await recordAuditLog({
      req,
      action: "SUPPLIER_UPDATED",
      entityType: "Supplier",
      entityId: supplier._id,
      entityIdentifier: supplier.supplierCode,
    });

    return res.json({
      success: true,
      supplier: maskSupplierForRole(supplier, req.user.role),
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateSupplierOnboarding = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || supplier.isDeleted) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    if (body.bankVerified !== undefined && supplier.bankDetails) {
      supplier.bankDetails.verified = Boolean(body.bankVerified);
    }
    if (body.onboardingStatus) {
      if (body.onboardingStatus === "verified" && !supplier.gstin) {
        return res.status(400).json({
          success: false,
          message: "Supplier GSTIN must be recorded before verification.",
        });
      }
      supplier.onboardingStatus = body.onboardingStatus;
      if (body.onboardingStatus === "verified") {
        supplier.verifiedBy = req.user._id;
        supplier.verifiedAt = new Date();
      }
    }
    if (body.status) {
      if (body.status === "active" && supplier.onboardingStatus !== "verified") {
        return res.status(400).json({
          success: false,
          message: "Supplier must be verified before activation.",
        });
      }
      supplier.status = body.status;
    }
    if (body.verificationNotes !== undefined) {
      supplier.verificationNotes = body.verificationNotes;
    }

    await supplier.save();
    await recordAuditLog({
      req,
      action: "SUPPLIER_ONBOARDING_UPDATED",
      entityType: "Supplier",
      entityId: supplier._id,
      entityIdentifier: supplier.supplierCode,
      changes: {
        onboardingStatus: supplier.onboardingStatus,
        status: supplier.status,
      },
    });

    return res.json({
      success: true,
      message: "Supplier status updated.",
      supplier: maskSupplierForRole(supplier, req.user.role),
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const uploadSupplierDocument = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || supplier.isDeleted) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    let fileUrl = req.body.fileUrl || "";
    let publicId = "";
    let fileName = req.body.fileName || "Document";
    let mimeType = "application/pdf";
    let fileSize = 0;

    if (req.file) {
      const uploaded = await uploadToCloudinary(
        req.file.buffer,
        req.file.originalname,
        "procurex-supplier-docs"
      );
      fileUrl = uploaded.secure_url;
      publicId = uploaded.public_id;
      fileName = req.file.originalname;
      mimeType = req.file.mimetype;
      fileSize = req.file.size;
    }

    if (!fileUrl) {
      return res.status(400).json({ success: false, message: "File or document URL is required." });
    }

    const doc = await SupplierDocument.create({
      supplier: supplier._id,
      documentType: req.body.documentType || "OTHER",
      fileName: sanitizeString(fileName),
      fileUrl,
      publicId,
      mimeType,
      fileSize,
      notes: sanitizeString(req.body.notes || ""),
      uploadedBy: req.user._id,
    });

    if (supplier.onboardingStatus === "pending_verification") {
      supplier.onboardingStatus = "documents_submitted";
      await supplier.save();
    }

    await recordAuditLog({
      req,
      action: "SUPPLIER_DOCUMENT_UPLOADED",
      entityType: "SupplierDocument",
      entityId: doc._id,
      entityIdentifier: `${supplier.supplierCode} - ${doc.documentType}`,
    });

    return res.status(201).json({ success: true, document: doc });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 4. PRODUCT & MATERIAL CATALOG AND STOCK MANAGEMENT
// ============================================================================

export const getProducts = async (req, res) => {
  try {
    const { search = "", category = "", lowStock = "", activeOnly = "" } = req.query;
    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { sku: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }
    if (category) filter.category = category;
    if (activeOnly === "true") filter.isActive = true;

    let products = await Product.find(filter).sort({ createdAt: -1 });
    if (lowStock === "true") {
      products = products.filter((p) => p.availableStock <= p.reorderLevel);
    }

    const categories = await ProductCategory.find({ isActive: true }).sort({ name: 1 });
    return res.json({ success: true, products, categories });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createProduct = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.sku || !body.name || !body.category) {
      return res.status(400).json({
        success: false,
        message: "SKU, product name, and category are required.",
      });
    }
    if (Number(body.estimatedUnitPrice) < 0 || Number(body.availableStock || 0) < 0) {
      return res.status(400).json({
        success: false,
        message: "Unit price and stock quantities cannot be negative.",
      });
    }

    const product = await Product.create({
      sku: body.sku,
      name: body.name,
      category: body.category,
      description: body.description || "",
      specifications: body.specifications || "",
      unitOfMeasure: body.unitOfMeasure || "Units",
      estimatedUnitPrice: roundMoney(body.estimatedUnitPrice || 0),
      defaultGstRate: Number(body.defaultGstRate ?? 18),
      minStockLevel: Number(body.minStockLevel ?? 5),
      reorderLevel: Number(body.reorderLevel ?? 10),
      availableStock: Number(body.availableStock ?? 0),
      isActive: true,
      createdBy: req.user._id,
    });

    if (product.availableStock > 0) {
      await StockMovement.create({
        product: product._id,
        movementType: "adjustment",
        quantity: product.availableStock,
        previousStock: 0,
        newStock: product.availableStock,
        referenceType: "Initial Stock",
        reason: "Opening catalog balance",
        performedBy: req.user._id,
      });
    }

    await recordAuditLog({
      req,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product._id,
      entityIdentifier: product.sku,
    });

    return res.status(201).json({ success: true, product });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    const fields = [
      "name",
      "category",
      "manufacturer",
      "preferredSupplier",
      "description",
      "specifications",
      "unitOfMeasure",
      "estimatedUnitPrice",
      "defaultGstRate",
      "minStockLevel",
      "maxStockLevel",
      "reorderLevel",
      "warehouseLocation",
      "barcode",
      "imageUrl",
      "isActive",
    ];
    for (const f of fields) {
      if (body[f] !== undefined) {
        if (f === "estimatedUnitPrice") {
          if (Number(body[f]) < 0) {
            return res.status(400).json({ success: false, message: "Unit price cannot be negative." });
          }
          const nextPrice = roundMoney(body[f]);
          if (nextPrice !== product.estimatedUnitPrice) {
            product.priceHistory = [
              ...(product.priceHistory || []),
              { price: nextPrice, changedByName: req.user.name, changedAt: new Date() },
            ];
          }
          product[f] = nextPrice;
        } else {
          product[f] = body[f];
        }
      }
    }
    await product.save();
    await recordAuditLog({
      req,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: product._id,
      entityIdentifier: product.sku,
    });
    return res.json({ success: true, product });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const recordStockMovement = async (req, res) => {
  try {
    const { movementType, quantity, reason = "" } = sanitizeObject(req.body || {});
    const qty = Number(quantity);
    if (!["received", "issued", "adjustment"].includes(movementType) || Number.isNaN(qty) || qty === 0) {
      return res.status(400).json({
        success: false,
        message: "Valid movementType and non-zero quantity are required.",
      });
    }

    const result = await runWithTransaction(async (session) => {
      const product = await Product.findById(req.params.id).session(session);
      if (!product) throw Object.assign(new Error("Product not found"), { statusCode: 404 });

      const prev = product.availableStock;
      let next = prev;
      if (movementType === "received") {
        if (qty < 0) throw Object.assign(new Error("Quantity must be positive."), { statusCode: 400 });
        next = prev + qty;
      } else if (movementType === "issued") {
        if (qty < 0) throw Object.assign(new Error("Issued quantity must be positive."), { statusCode: 400 });
        if (prev - qty < 0) {
          throw Object.assign(new Error(`Insufficient stock (${prev} available).`), { statusCode: 400 });
        }
        next = prev - qty;
      } else {
        // adjustment sets delta or absolute; treat as delta unless negative would drop below 0
        if (prev + qty < 0) {
          throw Object.assign(new Error("Adjustment would result in negative stock."), { statusCode: 400 });
        }
        next = prev + qty;
      }

      product.availableStock = next;
      await product.save({ session });

      const [movement] = await StockMovement.create(
        [
          {
            product: product._id,
            movementType,
            quantity: qty,
            previousStock: prev,
            newStock: next,
            referenceType: "Manual Stock Update",
            reason,
            performedBy: req.user._id,
          },
        ],
        { session }
      );

      return { product, movement };
    });

    if (result.product.availableStock <= result.product.reorderLevel) {
      await createNotification({
        recipientRole: "procurement_manager",
        title: `Low Stock Alert: ${result.product.name}`,
        message: `SKU ${result.product.sku} available stock is ${result.product.availableStock} ${result.product.unitOfMeasure} (Reorder level: ${result.product.reorderLevel}).`,
        category: "Inventory",
        entityType: "Product",
        entityId: result.product._id,
        severity: "warning",
      });
    }

    await recordAuditLog({
      req,
      action: "STOCK_MOVEMENT_RECORDED",
      entityType: "Product",
      entityId: result.product._id,
      entityIdentifier: result.product.sku,
      changes: { movementType, quantity: qty, newStock: result.product.availableStock },
    });

    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

export const getStockMovements = async (req, res) => {
  try {
    const movements = await StockMovement.find()
      .populate("product", "sku name unitOfMeasure")
      .populate("performedBy", "name email")
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ success: true, movements });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 5. PURCHASE REQUISITIONS
// ============================================================================

export const getRequisitions = async (req, res) => {
  try {
    const { search = "", status = "", department = "", priority = "" } = req.query;
    const filter = { isDeleted: { $ne: true } };

    // Least privilege scoping
    const role = normalizeRole(req.user.role);
    if (role === "employee") {
      filter.requester = req.user._id;
    } else if (role === "department_manager") {
      filter.$or = [{ department: req.user.department }, { requester: req.user._id }];
    }

    if (search) {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { requisitionNumber: { $regex: search, $options: "i" } },
            { title: { $regex: search, $options: "i" } },
            { justification: { $regex: search, $options: "i" } },
          ],
        },
      ];
    }
    if (status) filter.status = status;
    if (department) filter.department = department;
    if (priority) filter.priority = priority;

    const requisitions = await PurchaseRequisition.find(filter)
      .populate("requester", "name email department role")
      .populate("convertedPo", "poNumber status")
      .sort({ createdAt: -1 });

    return res.json({ success: true, requisitions });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createRequisition = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.title || !body.justification || !body.requiredDeliveryDate) {
      return res.status(400).json({
        success: false,
        message: "Title, business justification, and required delivery date are required.",
      });
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Purchase requisition must contain at least one item.",
      });
    }

    const computedItems = [];
    let estimatedTotal = 0;

    for (const item of body.items) {
      const qty = Number(item.quantity);
      const unitPrice = Number(item.estimatedUnitPrice);
      if (!item.itemName || Number.isNaN(qty) || qty <= 0 || Number.isNaN(unitPrice) || unitPrice < 0) {
        return res.status(400).json({
          success: false,
          message: "Each requisition item requires a name, positive quantity, and non-negative price.",
        });
      }
      const lineTotal = roundMoney(qty * unitPrice);
      estimatedTotal = roundMoney(estimatedTotal + lineTotal);
      computedItems.push({
        product: item.product || null,
        itemName: item.itemName,
        sku: item.sku || "",
        description: item.description || "",
        unitOfMeasure: item.unitOfMeasure || "Units",
        quantity: qty,
        estimatedUnitPrice: roundMoney(unitPrice),
        gstRate: Number(item.gstRate ?? 18),
        estimatedTotal: lineTotal,
      });
    }

    const requisitionNumber = await generateSequenceCode(
      PurchaseRequisition,
      "requisitionNumber",
      "PR"
    );
    const dept = body.department || req.user.department;
    const submitImmediately = Boolean(body.submitImmediately);

    let requiredApproverRoles = [];
    let status = "Draft";
    const approvalHistory = [];

    if (submitImmediately) {
      const rule = await resolveApprovalRoles({
        requestType: "Requisition",
        amount: estimatedTotal,
        department: dept,
        category: body.category || "ALL",
      });
      requiredApproverRoles = rule.approverRoles;
      status = "Pending Approval";
      approvalHistory.push({
        approver: req.user._id,
        approverName: req.user.name,
        role: req.user.role,
        action: "Submitted",
        comments: "Submitted upon creation",
      });
    }

    const reqDoc = await PurchaseRequisition.create({
      requisitionNumber,
      title: body.title,
      requester: req.user._id,
      department: dept,
      costCenter: body.costCenter || "CC-100",
      category: body.category || "General",
      preferredSupplier: body.preferredSupplier || null,
      requiredDeliveryDate: new Date(body.requiredDeliveryDate),
      priority: body.priority || "medium",
      justification: body.justification,
      items: computedItems,
      estimatedTotal,
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      status,
      requiredApproverRoles,
      approvalHistory,
    });

    if (submitImmediately) {
      await createNotification({
        recipientRole: requiredApproverRoles[0] || "department_manager",
        title: `Requisition Pending Approval: ${requisitionNumber}`,
        message: `${req.user.name} (${dept}) submitted ${requisitionNumber} for ₹${estimatedTotal.toLocaleString("en-IN")}.`,
        category: "Approval",
        entityType: "PurchaseRequisition",
        entityId: reqDoc._id,
        severity: "info",
      });
    }

    await recordAuditLog({
      req,
      action: submitImmediately ? "REQUISITION_SUBMITTED" : "REQUISITION_DRAFT_CREATED",
      entityType: "PurchaseRequisition",
      entityId: reqDoc._id,
      entityIdentifier: requisitionNumber,
      changes: { estimatedTotal, status },
    });

    const populated = await PurchaseRequisition.findById(reqDoc._id).populate(
      "requester",
      "name email department role"
    );
    return res.status(201).json({ success: true, requisition: populated });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateRequisition = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const reqDoc = await PurchaseRequisition.findById(req.params.id);
    if (!reqDoc || reqDoc.isDeleted) {
      return res.status(404).json({ success: false, message: "Requisition not found" });
    }
    if (reqDoc.status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only Draft requisitions can be edited.",
      });
    }
    if (
      reqDoc.requester.toString() !== req.user.id &&
      normalizeRole(req.user.role) !== "super_admin"
    ) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    if (body.items) {
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return res.status(400).json({ success: false, message: "Items cannot be empty." });
      }
      let total = 0;
      reqDoc.items = body.items.map((item) => {
        const qty = Number(item.quantity);
        const price = Number(item.estimatedUnitPrice);
        if (!item.itemName || qty <= 0 || price < 0) {
          throw new Error("Invalid requisition item quantity or price.");
        }
        const lineTotal = roundMoney(qty * price);
        total = roundMoney(total + lineTotal);
        return {
          ...item,
          quantity: qty,
          estimatedUnitPrice: roundMoney(price),
          estimatedTotal: lineTotal,
        };
      });
      reqDoc.estimatedTotal = total;
    }

    for (const f of [
      "title",
      "department",
      "costCenter",
      "category",
      "preferredSupplier",
      "requiredDeliveryDate",
      "priority",
      "justification",
      "attachments",
    ]) {
      if (body[f] !== undefined) reqDoc[f] = body[f];
    }

    await reqDoc.save();
    return res.json({ success: true, requisition: reqDoc });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const submitRequisition = async (req, res) => {
  try {
    const reqDoc = await PurchaseRequisition.findById(req.params.id);
    if (!reqDoc || reqDoc.isDeleted) {
      return res.status(404).json({ success: false, message: "Requisition not found" });
    }
    if (!["Draft", "Under Review"].includes(reqDoc.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot submit requisition in ${reqDoc.status} state.`,
      });
    }
    if (
      reqDoc.requester.toString() !== req.user.id &&
      !["super_admin", "procurement_manager"].includes(normalizeRole(req.user.role))
    ) {
      return res.status(403).json({ success: false, message: "Only the requester can submit." });
    }

    const rule = await resolveApprovalRoles({
      requestType: "Requisition",
      amount: reqDoc.estimatedTotal,
      department: reqDoc.department,
      category: reqDoc.category,
    });

    reqDoc.requiredApproverRoles = rule.approverRoles;
    reqDoc.approvalStepIndex = 0;
    reqDoc.status = "Pending Approval";
    reqDoc.approvalHistory.push({
      approver: req.user._id,
      approverName: req.user.name,
      role: req.user.role,
      action: "Submitted",
      comments: sanitizeString(req.body?.comments || "Submitted for approval"),
    });
    await reqDoc.save();

    await createNotification({
      recipientRole: rule.approverRoles[0] || "department_manager",
      title: `Requisition Submitted: ${reqDoc.requisitionNumber}`,
      message: `${reqDoc.title} (₹${reqDoc.estimatedTotal.toLocaleString("en-IN")}) awaits approval.`,
      category: "Approval",
      entityType: "PurchaseRequisition",
      entityId: reqDoc._id,
      severity: "info",
    });

    await recordAuditLog({
      req,
      action: "REQUISITION_SUBMITTED",
      entityType: "PurchaseRequisition",
      entityId: reqDoc._id,
      entityIdentifier: reqDoc.requisitionNumber,
    });

    return res.json({ success: true, requisition: reqDoc });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const decideRequisition = async (req, res) => {
  try {
    const { action, comments = "", budgetOverride = false } = sanitizeObject(req.body || {});
    if (!["Approved", "Rejected", "Under Review"].includes(action)) {
      return res.status(400).json({ success: false, message: "Invalid approval action." });
    }

    const reqDoc = await PurchaseRequisition.findById(req.params.id);
    if (!reqDoc || reqDoc.isDeleted) {
      return res.status(404).json({ success: false, message: "Requisition not found" });
    }

    if (!["Submitted", "Under Review", "Pending Approval"].includes(reqDoc.status)) {
      return res.status(400).json({
        success: false,
        message: `Requisition in '${reqDoc.status}' status cannot be decided.`,
      });
    }

    const settings = await getOrgSettings();
    const actorRole = normalizeRole(req.user.role);

    // Separation of duties: prevent users from approving their own requests
    if (!settings.allowSelfApproval && reqDoc.requester.toString() === req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Separation of duties violation: You cannot approve or decide your own requisition.",
      });
    }

    // Department manager scope check
    if (actorRole === "department_manager" && reqDoc.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: "Department Managers can only approve requisitions for their own department.",
      });
    }

    if (action === "Rejected" && !comments.trim()) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required.",
      });
    }

    if (action === "Rejected") {
      reqDoc.status = "Rejected";
      reqDoc.rejectionReason = comments;
      reqDoc.approvalHistory.push({
        approver: req.user._id,
        approverName: req.user.name,
        role: actorRole,
        action: "Rejected",
        comments,
      });
      await reqDoc.save();

      await createNotification({
        recipient: reqDoc.requester,
        title: `Requisition Rejected: ${reqDoc.requisitionNumber}`,
        message: `Reason: ${comments}`,
        category: "Requisition",
        entityType: "PurchaseRequisition",
        entityId: reqDoc._id,
        severity: "urgent",
      });

      await recordAuditLog({
        req,
        action: "REQUISITION_REJECTED",
        entityType: "PurchaseRequisition",
        entityId: reqDoc._id,
        entityIdentifier: reqDoc.requisitionNumber,
        changes: { comments },
      });

      return res.json({ success: true, requisition: reqDoc });
    }

    if (action === "Under Review") {
      reqDoc.status = "Under Review";
      reqDoc.approvalHistory.push({
        approver: req.user._id,
        approverName: req.user.name,
        role: actorRole,
        action: "Reviewed",
        comments,
      });
      await reqDoc.save();
      return res.json({ success: true, requisition: reqDoc });
    }

    // Approval flow: verify required role step or super_admin
    const requiredRoles = reqDoc.requiredApproverRoles?.length
      ? reqDoc.requiredApproverRoles
      : ["department_manager"];
    const expectedRole = requiredRoles[reqDoc.approvalStepIndex] || requiredRoles[0];

    if (actorRole !== "super_admin" && actorRole !== expectedRole && !requiredRoles.includes(actorRole)) {
      return res.status(403).json({
        success: false,
        message: `Current approval step requires role: ${expectedRole}.`,
      });
    }

    // Budget availability validation
    const budget = await Budget.findOne({
      department: reqDoc.department,
      financialPeriod: settings.defaultFinancialPeriod,
      status: "Active",
    });

    if (budget) {
      const available = roundMoney(budget.allocatedAmount - budget.committedAmount - budget.actualSpent);
      reqDoc.budgetChecked = true;
      if (available < reqDoc.estimatedTotal) {
        const canOverride =
          budgetOverride &&
          (budget.allowOverrideRoles || ["super_admin", "finance_manager"]).includes(actorRole);
        if (!canOverride) {
          return res.status(400).json({
            success: false,
            message: `Insufficient department budget for ${reqDoc.department}. Available: ₹${available.toLocaleString("en-IN")}, Required: ₹${reqDoc.estimatedTotal.toLocaleString("en-IN")}.`,
          });
        }
        reqDoc.budgetOverrideUsed = true;
      }
    }

    reqDoc.approvalHistory.push({
      approver: req.user._id,
      approverName: req.user.name,
      role: actorRole,
      action: "Approved",
      comments,
    });

    if (reqDoc.approvalStepIndex + 1 < requiredRoles.length && actorRole !== "super_admin") {
      reqDoc.approvalStepIndex += 1;
      reqDoc.status = "Pending Approval";
      const nextRole = requiredRoles[reqDoc.approvalStepIndex];
      await createNotification({
        recipientRole: nextRole,
        title: `Next Approval Step: ${reqDoc.requisitionNumber}`,
        message: `Approved by ${req.user.name}. Now awaiting ${nextRole.replace("_", " ")} approval.`,
        category: "Approval",
        entityType: "PurchaseRequisition",
        entityId: reqDoc._id,
        severity: "info",
      });
    } else {
      reqDoc.status = "Approved";
      await createNotification({
        recipient: reqDoc.requester,
        title: `Requisition Approved: ${reqDoc.requisitionNumber}`,
        message: `${reqDoc.title} is fully approved and ready for sourcing/PO.`,
        category: "Approval",
        entityType: "PurchaseRequisition",
        entityId: reqDoc._id,
        severity: "success",
      });
    }

    await reqDoc.save();
    await recordAuditLog({
      req,
      action: "REQUISITION_APPROVED",
      entityType: "PurchaseRequisition",
      entityId: reqDoc._id,
      entityIdentifier: reqDoc.requisitionNumber,
      changes: { status: reqDoc.status, step: reqDoc.approvalStepIndex },
    });

    return res.json({ success: true, requisition: reqDoc });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const cancelRequisition = async (req, res) => {
  try {
    const reqDoc = await PurchaseRequisition.findById(req.params.id);
    if (!reqDoc || reqDoc.isDeleted) {
      return res.status(404).json({ success: false, message: "Requisition not found" });
    }
    if (["Approved", "Converted to Purchase Order", "Cancelled"].includes(reqDoc.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel requisition in '${reqDoc.status}' status.`,
      });
    }
    reqDoc.status = "Cancelled";
    reqDoc.approvalHistory.push({
      approver: req.user._id,
      approverName: req.user.name,
      role: req.user.role,
      action: "Cancelled",
      comments: sanitizeString(req.body?.comments || "Cancelled by user"),
    });
    await reqDoc.save();
    await recordAuditLog({
      req,
      action: "REQUISITION_CANCELLED",
      entityType: "PurchaseRequisition",
      entityId: reqDoc._id,
      entityIdentifier: reqDoc.requisitionNumber,
    });
    return res.json({ success: true, requisition: reqDoc });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 6. RFQ & QUOTATION MANAGEMENT
// ============================================================================

export const getRfqs = async (req, res) => {
  try {
    const rfqs = await RFQ.find({ isDeleted: { $ne: true } })
      .populate("requisition", "requisitionNumber title estimatedTotal")
      .populate("invitedSuppliers.supplier", "supplierCode companyName status onboardingStatus performance")
      .populate("selectedSupplier", "supplierCode companyName")
      .populate("selectedQuotation", "quotationNumber totalAmount")
      .sort({ createdAt: -1 });
    return res.json({ success: true, rfqs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createRfq = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.title || !body.submissionDeadline || !Array.isArray(body.items) || body.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "RFQ title, submission deadline, and at least one item are required.",
      });
    }
    if (!Array.isArray(body.supplierIds) || body.supplierIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Select at least one verified active supplier for the RFQ.",
      });
    }

    const validSuppliers = await Supplier.find({
      _id: { $in: body.supplierIds },
      status: "active",
      onboardingStatus: "verified",
      isDeleted: { $ne: true },
    });

    if (validSuppliers.length !== body.supplierIds.length) {
      return res.status(400).json({
        success: false,
        message: "All invited suppliers must be active and verified.",
      });
    }

    const rfqNumber = await generateSequenceCode(RFQ, "rfqNumber", "RFQ");
    const rfq = await RFQ.create({
      rfqNumber,
      title: body.title,
      requisition: body.requisitionId || null,
      department: body.department || req.user.department,
      category: body.category || "General",
      description: body.description || "",
      submissionDeadline: new Date(body.submissionDeadline),
      items: body.items.map((it) => ({
        product: it.product || null,
        itemName: it.itemName,
        sku: it.sku || "",
        unitOfMeasure: it.unitOfMeasure || "Units",
        quantity: Number(it.quantity),
        specifications: it.specifications || "",
      })),
      invitedSuppliers: validSuppliers.map((s) => ({
        supplier: s._id,
        invitedAt: new Date(),
        responseStatus: "Invited",
      })),
      status: body.publishImmediately ? "Published" : "Draft",
      createdBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: "RFQ_CREATED",
      entityType: "RFQ",
      entityId: rfq._id,
      entityIdentifier: rfqNumber,
    });

    const populated = await RFQ.findById(rfq._id)
      .populate("requisition", "requisitionNumber title")
      .populate("invitedSuppliers.supplier", "supplierCode companyName");
    return res.status(201).json({ success: true, rfq: populated });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateRfqStatus = async (req, res) => {
  try {
    const { status } = sanitizeObject(req.body || {});
    const rfq = await RFQ.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!rfq) return res.status(404).json({ success: false, message: "RFQ not found" });
    return res.json({ success: true, rfq });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const getQuotations = async (req, res) => {
  try {
    const filter = {};
    if (req.query.rfqId) filter.rfq = req.query.rfqId;
    const quotations = await Quotation.find(filter)
      .populate("rfq", "rfqNumber title status submissionDeadline")
      .populate("supplier", "supplierCode companyName paymentTerms performance status onboardingStatus")
      .sort({ createdAt: -1 });
    return res.json({ success: true, quotations });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createQuotation = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const { rfqId, supplierId, items, deliveryDays, paymentTerms, warranty, qualityScore, notes } = body;

    if (!rfqId || !supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "RFQ, supplier, and quotation items are required.",
      });
    }

    const [rfq, supplier] = await Promise.all([
      RFQ.findById(rfqId),
      Supplier.findById(supplierId),
    ]);
    if (!rfq) return res.status(404).json({ success: false, message: "RFQ not found" });
    if (!supplier || supplier.status !== "active" || supplier.onboardingStatus !== "verified") {
      return res.status(400).json({
        success: false,
        message: "Only active and verified suppliers can submit quotations.",
      });
    }

    let subtotal = 0;
    let discountTotal = 0;
    let gstTotal = 0;
    let totalAmount = 0;

    const computedItems = items.map((item) => {
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);
      if (!item.itemName || qty <= 0 || price < 0) {
        throw new Error("Quotation items require positive quantity and non-negative unit price.");
      }
      const calc = calculateLineTotals({
        quantity: qty,
        unitPrice: price,
        discountPercent: item.discountPercent || 0,
        gstRate: item.gstRate ?? 18,
      });
      subtotal = roundMoney(subtotal + calc.baseAmount);
      discountTotal = roundMoney(discountTotal + calc.discountAmount);
      gstTotal = roundMoney(gstTotal + calc.taxAmount);
      totalAmount = roundMoney(totalAmount + calc.lineTotal);
      return {
        product: item.product || null,
        itemName: item.itemName,
        sku: item.sku || "",
        unitOfMeasure: item.unitOfMeasure || "Units",
        quantity: qty,
        unitPrice: roundMoney(price),
        discountPercent: Number(item.discountPercent || 0),
        gstRate: Number(item.gstRate ?? 18),
        taxableAmount: calc.taxableAmount,
        taxAmount: calc.taxAmount,
        lineTotal: calc.lineTotal,
        qualitySpecs: item.qualitySpecs || "",
      };
    });

    const quotationNumber = await generateSequenceCode(Quotation, "quotationNumber", "QUO");
    const quotation = await Quotation.create({
      quotationNumber,
      rfq: rfq._id,
      supplier: supplier._id,
      items: computedItems,
      subtotal,
      discountTotal,
      gstTotal,
      totalAmount,
      deliveryDays: Number(deliveryDays || 7),
      deliveryDate: new Date(Date.now() + Number(deliveryDays || 7) * 86400000),
      paymentTerms: paymentTerms || supplier.paymentTerms || "Net 30",
      warranty: warranty || "12 Months Standard",
      qualityScore: Number(qualityScore || 4),
      notes: notes || "",
      submittedBy: req.user._id,
    });

    // Mark supplier as Quoted in RFQ
    const inv = rfq.invitedSuppliers.find((i) => i.supplier.toString() === supplier._id.toString());
    if (inv) {
      inv.responseStatus = "Quoted";
    } else {
      rfq.invitedSuppliers.push({ supplier: supplier._id, responseStatus: "Quoted" });
    }
    await rfq.save();

    await createNotification({
      recipientRole: "procurement_manager",
      title: `Quotation Received: ${quotationNumber}`,
      message: `${supplier.companyName} submitted ${quotationNumber} for ${rfq.rfqNumber} (₹${totalAmount.toLocaleString("en-IN")}).`,
      category: "RFQ",
      entityType: "Quotation",
      entityId: quotation._id,
      severity: "info",
    });

    await recordAuditLog({
      req,
      action: "QUOTATION_RECORDED",
      entityType: "Quotation",
      entityId: quotation._id,
      entityIdentifier: quotationNumber,
      changes: { rfq: rfq.rfqNumber, supplier: supplier.companyName, totalAmount },
    });

    return res.status(201).json({ success: true, quotation });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const selectRfqQuotation = async (req, res) => {
  try {
    const { quotationId, justification } = sanitizeObject(req.body || {});
    if (!quotationId || !justification || !justification.trim()) {
      return res.status(400).json({
        success: false,
        message: "Selection justification is required when awarding a quotation.",
      });
    }

    const rfq = await RFQ.findById(req.params.id);
    if (!rfq) return res.status(404).json({ success: false, message: "RFQ not found" });

    const selected = await Quotation.findById(quotationId);
    if (!selected || selected.rfq.toString() !== rfq._id.toString()) {
      return res.status(404).json({ success: false, message: "Quotation not found for this RFQ." });
    }

    await Quotation.updateMany(
      { rfq: rfq._id, _id: { $ne: selected._id } },
      { status: "Rejected" }
    );
    selected.status = "Selected";
    selected.selectionJustification = justification;
    await selected.save();

    rfq.status = "Awarded";
    rfq.selectedQuotation = selected._id;
    rfq.selectedSupplier = selected.supplier;
    rfq.selectionJustification = justification;
    await rfq.save();

    await recordAuditLog({
      req,
      action: "QUOTATION_SELECTED",
      entityType: "RFQ",
      entityId: rfq._id,
      entityIdentifier: rfq.rfqNumber,
      changes: { quotationNumber: selected.quotationNumber, justification },
    });

    return res.json({ success: true, rfq, selectedQuotation: selected });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 7. PURCHASE ORDER MANAGEMENT
// ============================================================================

export const getPurchaseOrders = async (req, res) => {
  try {
    const { search = "", status = "", department = "", supplier = "" } = req.query;
    const filter = { isDeleted: { $ne: true } };
    const role = normalizeRole(req.user.role);
    if (role === "employee" || role === "department_manager") {
      filter.department = req.user.department;
    }
    if (search) {
      filter.$or = [
        { poNumber: { $regex: search, $options: "i" } },
        { department: { $regex: search, $options: "i" } },
      ];
    }
    if (status) filter.status = status;
    if (department) filter.department = department;
    if (supplier) filter.supplier = supplier;

    const purchaseOrders = await PurchaseOrder.find(filter)
      .populate("supplier", "supplierCode companyName gstin email phone paymentTerms")
      .populate("requisition", "requisitionNumber title")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    return res.json({ success: true, purchaseOrders });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getPurchaseOrderById = async (req, res) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id)
      .populate("supplier", "supplierCode companyName contactPerson email phone address gstin pan paymentTerms")
      .populate("requisition", "requisitionNumber title requester")
      .populate("rfq", "rfqNumber title")
      .populate("quotation", "quotationNumber")
      .populate("createdBy", "name email");

    if (!po || po.isDeleted) {
      return res.status(404).json({ success: false, message: "Purchase Order not found" });
    }
    return res.json({ success: true, purchaseOrder: po });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createPurchaseOrder = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const {
      supplierId,
      requisitionId,
      rfqId,
      quotationId,
      department,
      category,
      expectedDeliveryDate,
      deliveryAddress,
      billingAddress,
      currency = "INR",
      paymentTerms,
      termsAndConditions,
      taxType = "CGST_SGST",
      priceInclusiveOfTax = false,
      shippingCharges = 0,
      tdsRate = 0,
      items,
      notes,
      submitForApproval = false,
    } = body;

    if (!supplierId || !expectedDeliveryDate || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Verified supplier, expected delivery date, and at least one item are required.",
      });
    }

    const supplier = await Supplier.findById(supplierId);
    if (!supplier || supplier.isDeleted) {
      return res.status(404).json({ success: false, message: "Supplier not found." });
    }
    if (supplier.status !== "active" || supplier.onboardingStatus !== "verified") {
      return res.status(400).json({
        success: false,
        message: "Deactivated or unverified suppliers cannot receive new purchase orders.",
      });
    }

    if (requisitionId) {
      const reqDoc = await PurchaseRequisition.findById(requisitionId);
      if (!reqDoc) {
        return res.status(404).json({ success: false, message: "Referenced requisition not found." });
      }
      if (reqDoc.status !== "Approved") {
        return res.status(400).json({
          success: false,
          message: `Only Approved requisitions can be converted to PO (current: ${reqDoc.status}).`,
        });
      }
    }

    let subtotal = 0;
    let discountTotal = 0;
    let taxableTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let gstTotal = 0;

    const computedItems = items.map((item) => {
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);
      if (!item.itemName || Number.isNaN(qty) || qty <= 0 || Number.isNaN(price) || price < 0) {
        throw new Error("Each PO item must have a valid name, positive quantity, and non-negative unit price.");
      }
      const calc = calculateLineTotals({
        quantity: qty,
        unitPrice: price,
        discountPercent: item.discountPercent || 0,
        gstRate: item.gstRate ?? 18,
        taxType,
        priceInclusiveOfTax,
      });

      subtotal = roundMoney(subtotal + calc.baseAmount);
      discountTotal = roundMoney(discountTotal + calc.discountAmount);
      taxableTotal = roundMoney(taxableTotal + calc.taxableAmount);
      cgstTotal = roundMoney(cgstTotal + calc.cgstAmount);
      sgstTotal = roundMoney(sgstTotal + calc.sgstAmount);
      igstTotal = roundMoney(igstTotal + calc.igstAmount);
      gstTotal = roundMoney(gstTotal + calc.taxAmount);

      return {
        product: item.product || null,
        itemName: item.itemName,
        sku: item.sku || "",
        unitOfMeasure: item.unitOfMeasure || "Units",
        quantity: qty,
        unitPrice: roundMoney(price),
        discountPercent: Number(item.discountPercent || 0),
        gstRate: Number(item.gstRate ?? 18),
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        taxAmount: calc.taxAmount,
        lineTotal: calc.lineTotal,
      };
    });

    const shippingAmt = Math.max(roundMoney(shippingCharges), 0);
    const tdsPct = Math.max(Number(tdsRate) || 0, 0);
    const tdsAmount = roundMoney((taxableTotal * tdsPct) / 100);
    const grandTotal = roundMoney(taxableTotal + gstTotal + shippingAmt);

    const poNumber = await generateSequenceCode(PurchaseOrder, "poNumber", "PO");
    const poDept = department || req.user.department;
    let status = "Draft";
    let requiredApproverRoles = [];
    const approvalHistory = [];

    if (submitForApproval) {
      const rule = await resolveApprovalRoles({
        requestType: "PurchaseOrder",
        amount: grandTotal,
        department: poDept,
        category: category || "ALL",
      });
      requiredApproverRoles = rule.approverRoles;
      status = "Pending Approval";
      approvalHistory.push({
        approver: req.user._id,
        approverName: req.user.name,
        role: req.user.role,
        action: "Submitted",
        comments: "Submitted for PO approval",
      });
    }

    const po = await PurchaseOrder.create({
      poNumber,
      requisition: requisitionId || null,
      rfq: rfqId || null,
      quotation: quotationId || null,
      supplier: supplier._id,
      department: poDept,
      category: category || "General",
      expectedDeliveryDate: new Date(expectedDeliveryDate),
      deliveryAddress: deliveryAddress || "ProcureX Central Warehouse",
      billingAddress: billingAddress || "ProcureX Corporate HQ, Finance Block",
      currency,
      paymentTerms: paymentTerms || supplier.paymentTerms || "Net 30",
      termsAndConditions:
        termsAndConditions ||
        "Standard enterprise warranty, 100% quality inspection at GRN, net payment upon 3-way match.",
      taxType,
      priceInclusiveOfTax,
      items: computedItems,
      subtotal,
      discountTotal,
      taxableTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      gstTotal,
      shippingCharges: shippingAmt,
      tdsRate: tdsPct,
      tdsAmount,
      grandTotal,
      status,
      requiredApproverRoles,
      approvalHistory,
      changeHistory: [
        {
          changedBy: req.user._id,
          changedByName: req.user.name,
          summary: `Purchase Order ${poNumber} created`,
        },
      ],
      notes: notes || "",
      createdBy: req.user._id,
    });

    if (requisitionId) {
      await PurchaseRequisition.findByIdAndUpdate(requisitionId, {
        status: "Converted to Purchase Order",
        convertedPo: po._id,
      });
    }

    if (submitForApproval) {
      await createNotification({
        recipientRole: requiredApproverRoles[0] || "procurement_manager",
        title: `PO Pending Approval: ${poNumber}`,
        message: `PO ${poNumber} for ${supplier.companyName} (₹${grandTotal.toLocaleString("en-IN")}) awaits approval.`,
        category: "Approval",
        entityType: "PurchaseOrder",
        entityId: po._id,
        severity: "info",
      });
    }

    await recordAuditLog({
      req,
      action: "PO_CREATED",
      entityType: "PurchaseOrder",
      entityId: po._id,
      entityIdentifier: poNumber,
      changes: { supplier: supplier.companyName, grandTotal, status },
    });

    const populated = await PurchaseOrder.findById(po._id)
      .populate("supplier", "supplierCode companyName gstin")
      .populate("requisition", "requisitionNumber title");
    return res.status(201).json({ success: true, purchaseOrder: populated });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updatePurchaseOrder = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po || po.isDeleted) {
      return res.status(404).json({ success: false, message: "Purchase Order not found" });
    }
    const isAmendment = Boolean(body.isAmendment);
    if (!["Draft", "Pending Approval"].includes(po.status) && !isAmendment) {
      return res.status(400).json({
        success: false,
        message: `Approved or active Purchase Orders (${po.status}) require a formal Order Amendment.`,
      });
    }
    if (["Closed", "Cancelled", "Fully Received"].includes(po.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot amend Purchase Order in '${po.status}' status.`,
      });
    }

    if (body.expectedDeliveryDate) po.expectedDeliveryDate = new Date(body.expectedDeliveryDate);
    if (body.deliveryAddress) po.deliveryAddress = body.deliveryAddress;
    if (body.billingAddress) po.billingAddress = body.billingAddress;
    if (body.paymentTerms) po.paymentTerms = body.paymentTerms;
    if (body.termsAndConditions) po.termsAndConditions = body.termsAndConditions;
    if (body.notes !== undefined) po.notes = body.notes;

    if (Array.isArray(body.items) && body.items.length > 0) {
      let subtotal = 0;
      let discountTotal = 0;
      let taxableTotal = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;
      let gstTotal = 0;
      const taxType = body.taxType || po.taxType;
      const priceInclusiveOfTax =
        body.priceInclusiveOfTax !== undefined ? Boolean(body.priceInclusiveOfTax) : po.priceInclusiveOfTax;

      po.items = body.items.map((item) => {
        const qty = Number(item.quantity);
        const price = Number(item.unitPrice);
        if (!item.itemName || qty <= 0 || price < 0) {
          throw new Error("Invalid item quantity or unit price.");
        }
        const calc = calculateLineTotals({
          quantity: qty,
          unitPrice: price,
          discountPercent: item.discountPercent || 0,
          gstRate: item.gstRate ?? 18,
          taxType,
          priceInclusiveOfTax,
        });
        subtotal = roundMoney(subtotal + calc.baseAmount);
        discountTotal = roundMoney(discountTotal + calc.discountAmount);
        taxableTotal = roundMoney(taxableTotal + calc.taxableAmount);
        cgstTotal = roundMoney(cgstTotal + calc.cgstAmount);
        sgstTotal = roundMoney(sgstTotal + calc.sgstAmount);
        igstTotal = roundMoney(igstTotal + calc.igstAmount);
        gstTotal = roundMoney(gstTotal + calc.taxAmount);
        return {
          ...item,
          quantity: qty,
          unitPrice: roundMoney(price),
          taxableAmount: calc.taxableAmount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          igstAmount: calc.igstAmount,
          taxAmount: calc.taxAmount,
          lineTotal: calc.lineTotal,
        };
      });
      po.subtotal = subtotal;
      po.discountTotal = discountTotal;
      po.taxableTotal = taxableTotal;
      po.cgstTotal = cgstTotal;
      po.sgstTotal = sgstTotal;
      po.igstTotal = igstTotal;
      po.gstTotal = gstTotal;
      po.shippingCharges = Math.max(roundMoney(body.shippingCharges ?? po.shippingCharges), 0);
      po.grandTotal = roundMoney(taxableTotal + gstTotal + po.shippingCharges);
    }

    if (isAmendment) {
      po.versionNumber = (po.versionNumber || 1) + 1;
    }

    po.changeHistory.push({
      changedBy: req.user._id,
      changedByName: req.user.name,
      version: po.versionNumber || 1,
      summary: sanitizeString(
        body.changeSummary || (isAmendment ? `Order Amendment v${po.versionNumber}` : "Updated PO draft")
      ),
    });

    await po.save();
    await recordAuditLog({
      req,
      action: isAmendment ? "PO_AMENDED" : "PO_UPDATED",
      entityType: "PurchaseOrder",
      entityId: po._id,
      entityIdentifier: po.poNumber,
      changes: { versionNumber: po.versionNumber, grandTotal: po.grandTotal },
    });
    return res.json({ success: true, purchaseOrder: po });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const submitPurchaseOrder = async (req, res) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po || po.isDeleted) {
      return res.status(404).json({ success: false, message: "Purchase Order not found" });
    }
    if (po.status !== "Draft") {
      return res.status(400).json({ success: false, message: "Only Draft POs can be submitted." });
    }

    const rule = await resolveApprovalRoles({
      requestType: "PurchaseOrder",
      amount: po.grandTotal,
      department: po.department,
      category: po.category,
    });

    po.requiredApproverRoles = rule.approverRoles;
    po.approvalStepIndex = 0;
    po.status = "Pending Approval";
    po.approvalHistory.push({
      approver: req.user._id,
      approverName: req.user.name,
      role: req.user.role,
      action: "Submitted",
      comments: "Submitted for PO approval",
    });
    await po.save();

    await createNotification({
      recipientRole: rule.approverRoles[0] || "finance_manager",
      title: `PO Approval Needed: ${po.poNumber}`,
      message: `${po.poNumber} for ₹${po.grandTotal.toLocaleString("en-IN")} requires approval.`,
      category: "Approval",
      entityType: "PurchaseOrder",
      entityId: po._id,
      severity: "info",
    });

    return res.json({ success: true, purchaseOrder: po });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const decidePurchaseOrder = async (req, res) => {
  try {
    const { action, comments = "" } = sanitizeObject(req.body || {});
    if (!["Approved", "Rejected"].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be Approved or Rejected." });
    }

    const settings = await getOrgSettings();
    const actorRole = normalizeRole(req.user.role);

    const updatedPo = await runWithTransaction(async (session) => {
      const po = await PurchaseOrder.findById(req.params.id).session(session);
      if (!po || po.isDeleted) throw Object.assign(new Error("PO not found"), { statusCode: 404 });
      if (po.status !== "Pending Approval") {
        throw Object.assign(new Error(`PO in '${po.status}' cannot be decided.`), { statusCode: 400 });
      }
      if (!settings.allowSelfApproval && po.createdBy?.toString() === req.user.id) {
        throw Object.assign(
          new Error("Separation of duties violation: Creator cannot approve their own Purchase Order."),
          { statusCode: 403 }
        );
      }

      if (action === "Rejected") {
        if (!comments.trim()) {
          throw Object.assign(new Error("Rejection reason is required."), { statusCode: 400 });
        }
        po.status = "Cancelled";
        po.approvalHistory.push({
          approver: req.user._id,
          approverName: req.user.name,
          role: actorRole,
          action: "Rejected",
          comments,
        });
        po.changeHistory.push({
          changedBy: req.user._id,
          changedByName: req.user.name,
          summary: `Rejected & Cancelled: ${comments}`,
        });
        await po.save({ session });
        return po;
      }

      const requiredRoles = po.requiredApproverRoles?.length
        ? po.requiredApproverRoles
        : ["procurement_manager"];
      const expectedRole = requiredRoles[po.approvalStepIndex] || requiredRoles[0];

      if (actorRole !== "super_admin" && actorRole !== expectedRole && !requiredRoles.includes(actorRole)) {
        throw Object.assign(new Error(`Current step requires role: ${expectedRole}`), {
          statusCode: 403,
        });
      }

      po.approvalHistory.push({
        approver: req.user._id,
        approverName: req.user.name,
        role: actorRole,
        action: "Approved",
        comments,
      });

      if (po.approvalStepIndex + 1 < requiredRoles.length && actorRole !== "super_admin") {
        po.approvalStepIndex += 1;
      } else {
        po.status = "Approved";
        // Commit department budget when PO is fully approved
        const budget = await Budget.findOne({
          department: po.department,
          financialPeriod: settings.defaultFinancialPeriod,
          status: "Active",
        }).session(session);

        if (budget && !po.budgetCommitted) {
          budget.committedAmount = roundMoney(budget.committedAmount + po.grandTotal);
          await budget.save({ session });
          po.budgetCommitted = true;

          const utilPct = ((budget.committedAmount + budget.actualSpent) / Math.max(budget.allocatedAmount, 1)) * 100;
          if (utilPct >= budget.warningThresholdPercent) {
            await createNotification({
              recipientRole: "finance_manager",
              title: `Budget Threshold Warning: ${budget.department}`,
              message: `${budget.department} budget utilization reached ${roundMoney(utilPct)}% (${budget.financialPeriod}).`,
              category: "Budget",
              entityType: "Budget",
              entityId: budget._id,
              severity: "warning",
            });
          }
        }
      }

      await po.save({ session });
      return po;
    });

    await recordAuditLog({
      req,
      action: action === "Approved" ? "PO_APPROVED" : "PO_REJECTED",
      entityType: "PurchaseOrder",
      entityId: updatedPo._id,
      entityIdentifier: updatedPo.poNumber,
      changes: { status: updatedPo.status, comments },
    });

    return res.json({ success: true, purchaseOrder: updatedPo });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

export const updatePurchaseOrderStatus = async (req, res) => {
  try {
    const { status, reason = "" } = sanitizeObject(req.body || {});
    const allowedTransitions = {
      Draft: ["Cancelled"],
      "Pending Approval": ["Cancelled"],
      Approved: ["Sent to Supplier", "Cancelled"],
      "Sent to Supplier": ["Acknowledged", "Cancelled"],
      Acknowledged: ["Cancelled"],
      "Fully Received": ["Closed"],
    };

    const settings = await getOrgSettings();

    const updated = await runWithTransaction(async (session) => {
      const po = await PurchaseOrder.findById(req.params.id).session(session);
      if (!po || po.isDeleted) throw Object.assign(new Error("PO not found"), { statusCode: 404 });

      const nextAllowed = allowedTransitions[po.status] || [];
      if (!nextAllowed.includes(status)) {
        throw Object.assign(
          new Error(`Invalid PO status transition from '${po.status}' to '${status}'.`),
          { statusCode: 400 }
        );
      }

      if (status === "Cancelled" && po.budgetCommitted) {
        const budget = await Budget.findOne({
          department: po.department,
          financialPeriod: settings.defaultFinancialPeriod,
          status: "Active",
        }).session(session);
        if (budget) {
          budget.committedAmount = Math.max(0, roundMoney(budget.committedAmount - po.grandTotal));
          await budget.save({ session });
        }
        po.budgetCommitted = false;
      }

      const prevStatus = po.status;
      po.status = status;
      po.changeHistory.push({
        changedBy: req.user._id,
        changedByName: req.user.name,
        summary: `Status changed ${prevStatus} -> ${status}${reason ? `: ${reason}` : ""}`,
      });
      await po.save({ session });
      return po;
    });

    await recordAuditLog({
      req,
      action: status === "Cancelled" ? "PO_CANCELLED" : "PO_STATUS_UPDATED",
      entityType: "PurchaseOrder",
      entityId: updated._id,
      entityIdentifier: updated.poNumber,
      changes: { status, reason },
    });

    return res.json({ success: true, purchaseOrder: updated });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 8. GOODS RECEIPT NOTES (GRN) & INVENTORY SYNC
// ============================================================================

export const getGoodsReceipts = async (req, res) => {
  try {
    const grns = await GoodsReceipt.find()
      .populate("purchaseOrder", "poNumber department expectedDeliveryDate grandTotal status")
      .populate("supplier", "supplierCode companyName")
      .populate("inspectedBy", "name email")
      .sort({ createdAt: -1 });
    return res.json({ success: true, goodsReceipts: grns });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createGoodsReceipt = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const { purchaseOrderId, receivedDate, deliveryNoteNumber = "", inspectionNotes = "", items } = body;

    if (!purchaseOrderId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Purchase Order and at least one received item are required.",
      });
    }

    const grnNumber = await generateSequenceCode(GoodsReceipt, "grnNumber", "GRN");

    const result = await runWithTransaction(async (session) => {
      const po = await PurchaseOrder.findById(purchaseOrderId).session(session);
      if (!po || po.isDeleted) throw Object.assign(new Error("Purchase Order not found."), { statusCode: 404 });

      if (!["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(po.status)) {
        throw Object.assign(
          new Error(`Cannot record GRN for PO in '${po.status}' status.`),
          { statusCode: 400 }
        );
      }

      const grnItems = [];
      let totalInspected = 0;
      let totalRejected = 0;

      for (const recItem of items) {
        const poItem = po.items.id(recItem.poItemId);
        if (!poItem) {
          throw Object.assign(new Error("Referenced PO line item does not exist."), { statusCode: 400 });
        }

        const receivedQty = Number(recItem.receivedQuantity || 0);
        const acceptedQty = Number(recItem.acceptedQuantity || 0);
        const rejectedQty = Number(recItem.rejectedQuantity || 0);
        const damagedQty = Number(recItem.damagedQuantity || 0);

        if (receivedQty < 0 || acceptedQty < 0 || rejectedQty < 0 || damagedQty < 0) {
          throw Object.assign(new Error("GRN quantities cannot be negative."), { statusCode: 400 });
        }
        if (acceptedQty + rejectedQty > receivedQty) {
          throw Object.assign(
            new Error(`Accepted + Rejected cannot exceed Received quantity for ${poItem.itemName}.`),
            { statusCode: 400 }
          );
        }

        const outstanding = poItem.quantity - (poItem.acceptedQuantity + poItem.rejectedQuantity);
        if (acceptedQty + rejectedQty > outstanding) {
          throw Object.assign(
            new Error(
              `Cumulative accepted & rejected (${acceptedQty + rejectedQty}) exceeds outstanding order quantity (${outstanding}) for ${poItem.itemName}.`
            ),
            { statusCode: 400 }
          );
        }

        const prevReceived = poItem.receivedQuantity;
        poItem.receivedQuantity += receivedQty;
        poItem.acceptedQuantity += acceptedQty;
        poItem.rejectedQuantity += rejectedQty;

        totalInspected += acceptedQty + rejectedQty;
        totalRejected += rejectedQty;

        // Update inventory ONLY by accepted goods
        if (acceptedQty > 0 && poItem.product) {
          const product = await Product.findById(poItem.product).session(session);
          if (product) {
            const prevStock = product.availableStock;
            product.availableStock = prevStock + acceptedQty;
            await product.save({ session });

            await StockMovement.create(
              [
                {
                  product: product._id,
                  movementType: "received",
                  quantity: acceptedQty,
                  previousStock: prevStock,
                  newStock: product.availableStock,
                  referenceType: "GoodsReceipt",
                  referenceNumber: grnNumber,
                  reason: `Received via ${grnNumber} against ${po.poNumber}`,
                  performedBy: req.user._id,
                },
              ],
              { session }
            );
          }
        }

        grnItems.push({
          poItemId: poItem._id,
          product: poItem.product || null,
          itemName: poItem.itemName,
          orderedQuantity: poItem.quantity,
          previouslyReceivedQuantity: prevReceived,
          receivedQuantity: receivedQty,
          acceptedQuantity: acceptedQty,
          rejectedQuantity: rejectedQty,
          damagedQuantity: damagedQty,
          remarks: recItem.remarks || "",
        });
      }

      if (totalInspected === 0) {
        throw Object.assign(new Error("At least one item must have received/accepted quantity > 0."), {
          statusCode: 400,
        });
      }

      const allFulfilled = po.items.every(
        (it) => it.acceptedQuantity + it.rejectedQuantity >= it.quantity
      );
      po.status = allFulfilled ? "Fully Received" : "Partially Received";
      po.changeHistory.push({
        changedBy: req.user._id,
        changedByName: req.user.name,
        summary: `Recorded ${grnNumber} (${po.status})`,
      });
      await po.save({ session });

      const inspectionStatus =
        totalRejected === 0 ? "Passed" : totalRejected < totalInspected ? "Partial" : "Failed";

      const [grn] = await GoodsReceipt.create(
        [
          {
            grnNumber,
            purchaseOrder: po._id,
            supplier: po.supplier,
            receivedDate: receivedDate ? new Date(receivedDate) : new Date(),
            deliveryNoteNumber,
            inspectedBy: req.user._id,
            inspectionNotes,
            inspectionStatus,
            items: grnItems,
            createdBy: req.user._id,
          },
        ],
        { session }
      );

      // Update Supplier Performance metrics dynamically
      const supplier = await Supplier.findById(po.supplier).session(session);
      if (supplier) {
        const recDt = receivedDate ? new Date(receivedDate) : new Date();
        const isOnTime = recDt <= new Date(po.expectedDeliveryDate);
        const deliveryDays = Math.max(
          1,
          Math.round((recDt - new Date(po.orderDate)) / 86400000)
        );
        const perf = supplier.performance;
        const prevTotalDel = perf.totalDeliveries || 0;
        const newTotalDel = prevTotalDel + 1;
        const newOnTimeDel = (perf.onTimeDeliveries || 0) + (isOnTime ? 1 : 0);
        const newInspectedUnits = (perf.totalInspectedUnits || 0) + totalInspected;
        const newRejectedUnits = (perf.totalRejectedUnits || 0) + totalRejected;

        perf.totalDeliveries = newTotalDel;
        perf.onTimeDeliveries = newOnTimeDel;
        perf.totalInspectedUnits = newInspectedUnits;
        perf.totalRejectedUnits = newRejectedUnits;
        perf.onTimeDeliveryRate = roundMoney((newOnTimeDel / newTotalDel) * 100);
        perf.rejectionRate = newInspectedUnits
          ? roundMoney((newRejectedUnits / newInspectedUnits) * 100)
          : 0;
        perf.avgDeliveryDays = roundMoney(
          ((perf.avgDeliveryDays || 5) * prevTotalDel + deliveryDays) / newTotalDel
        );
        perf.qualityScore = roundMoney(Math.max(1, 5 - (perf.rejectionRate / 100) * 4));
        perf.overallRating = roundMoney(
          (perf.onTimeDeliveryRate / 20) * 0.4 + perf.qualityScore * 0.4 + perf.priceCompetitiveness * 0.2
        );
        await supplier.save({ session });
      }

      return { grn, po };
    });

    await recordAuditLog({
      req,
      action: "GRN_CREATED",
      entityType: "GoodsReceipt",
      entityId: result.grn._id,
      entityIdentifier: grnNumber,
      changes: { poNumber: result.po.poNumber, poStatus: result.po.status },
    });

    return res.status(201).json({ success: true, goodsReceipt: result.grn, purchaseOrder: result.po });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 9. SUPPLIER INVOICES & THREE-WAY MATCHING
// ============================================================================

export const getInvoices = async (req, res) => {
  try {
    const { status = "", search = "" } = req.query;
    const filter = { isDeleted: { $ne: true } };
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { invoiceNumber: { $regex: search, $options: "i" } },
        { internalRef: { $regex: search, $options: "i" } },
      ];
    }

    const invoices = await SupplierInvoice.find(filter)
      .populate("supplier", "supplierCode companyName gstin")
      .populate("purchaseOrder", "poNumber department grandTotal status")
      .populate("goodsReceipt", "grnNumber inspectionStatus")
      .sort({ createdAt: -1 });

    // Dynamically flag overdue invoices in response
    const now = new Date();
    const enriched = invoices.map((inv) => {
      const doc = inv.toObject();
      if (
        ["Approved", "Partially Paid", "Pending", "Under Verification"].includes(doc.status) &&
        doc.outstandingAmount > 0 &&
        new Date(doc.dueDate) < now
      ) {
        doc.isOverdue = true;
      }
      return doc;
    });

    return res.json({ success: true, invoices: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createInvoice = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const {
      invoiceNumber,
      supplierId,
      purchaseOrderId,
      goodsReceiptId,
      invoiceDate,
      dueDate,
      taxType = "CGST_SGST",
      tdsRate = 0,
      items,
    } = body;

    if (!invoiceNumber || !supplierId || !purchaseOrderId || !dueDate || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invoice number, supplier, Purchase Order, due date, and line items are required.",
      });
    }

    const dup = await SupplierInvoice.findOne({
      supplier: supplierId,
      invoiceNumber: String(invoiceNumber).toUpperCase().trim(),
    });
    if (dup) {
      return res.status(409).json({
        success: false,
        message: `Duplicate invoice detected: ${invoiceNumber} already exists for this supplier.`,
      });
    }

    const [supplier, po] = await Promise.all([
      Supplier.findById(supplierId),
      PurchaseOrder.findById(purchaseOrderId),
    ]);
    if (!supplier) return res.status(404).json({ success: false, message: "Supplier not found." });
    if (!po) return res.status(404).json({ success: false, message: "Purchase Order not found." });
    if (po.supplier.toString() !== supplier._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "Invoice supplier does not match the Purchase Order supplier.",
      });
    }

    let subtotal = 0;
    let discountTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let gstTotal = 0;
    let taxableTotal = 0;

    const computedItems = items.map((item) => {
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);
      if (!item.itemName || qty <= 0 || price < 0) {
        throw new Error("Invoice items require positive quantity and non-negative unit price.");
      }
      const calc = calculateLineTotals({
        quantity: qty,
        unitPrice: price,
        discountPercent: item.discountPercent || 0,
        gstRate: item.gstRate ?? 18,
        taxType,
      });
      subtotal = roundMoney(subtotal + calc.baseAmount);
      discountTotal = roundMoney(discountTotal + calc.discountAmount);
      taxableTotal = roundMoney(taxableTotal + calc.taxableAmount);
      cgstTotal = roundMoney(cgstTotal + calc.cgstAmount);
      sgstTotal = roundMoney(sgstTotal + calc.sgstAmount);
      igstTotal = roundMoney(igstTotal + calc.igstAmount);
      gstTotal = roundMoney(gstTotal + calc.taxAmount);

      return {
        itemName: item.itemName,
        quantity: qty,
        unitPrice: roundMoney(price),
        discountPercent: Number(item.discountPercent || 0),
        gstRate: Number(item.gstRate ?? 18),
        taxableAmount: calc.taxableAmount,
        taxAmount: calc.taxAmount,
        lineTotal: calc.lineTotal,
      };
    });

    const tdsPct = Math.max(Number(tdsRate) || 0, 0);
    const tdsAmount = roundMoney((taxableTotal * tdsPct) / 100);
    const totalAmount = roundMoney(taxableTotal + gstTotal);

    const internalRef = await generateSequenceCode(SupplierInvoice, "internalRef", "INV");

    const invoice = await SupplierInvoice.create({
      internalRef,
      invoiceNumber: String(invoiceNumber).toUpperCase().trim(),
      supplier: supplier._id,
      purchaseOrder: po._id,
      goodsReceipt: goodsReceiptId || null,
      invoiceDate: invoiceDate ? new Date(invoiceDate) : new Date(),
      dueDate: new Date(dueDate),
      taxType,
      items: computedItems,
      subtotal,
      discountTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      gstTotal,
      tdsRate: tdsPct,
      tdsAmount,
      totalAmount,
      paidAmount: 0,
      outstandingAmount: totalAmount,
      status: "Pending",
      createdBy: req.user._id,
    });

    await createNotification({
      recipientRole: "finance_manager",
      title: `New Supplier Invoice: ${invoice.invoiceNumber}`,
      message: `${supplier.companyName} submitted ${invoice.invoiceNumber} (₹${totalAmount.toLocaleString("en-IN")}) for 3-way matching.`,
      category: "Invoice",
      entityType: "SupplierInvoice",
      entityId: invoice._id,
      severity: "info",
    });

    await recordAuditLog({
      req,
      action: "INVOICE_CREATED",
      entityType: "SupplierInvoice",
      entityId: invoice._id,
      entityIdentifier: invoice.invoiceNumber,
      changes: { totalAmount, poNumber: po.poNumber },
    });

    return res.status(201).json({ success: true, invoice });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const runThreeWayMatch = async (req, res) => {
  try {
    const invoice = await SupplierInvoice.findById(req.params.id);
    if (!invoice || invoice.isDeleted) {
      return res.status(404).json({ success: false, message: "Invoice not found." });
    }

    const [po, grns, settings] = await Promise.all([
      PurchaseOrder.findById(invoice.purchaseOrder),
      GoodsReceipt.find({ purchaseOrder: invoice.purchaseOrder }),
      getOrgSettings(),
    ]);

    if (!po) {
      return res.status(404).json({ success: false, message: "Linked Purchase Order not found." });
    }

    const tolerancePct = Number(settings.threeWayMatchTolerancePercent ?? 2);
    const totalPoOrderedQty = po.items.reduce((s, i) => s + i.quantity, 0);
    const totalGrnAcceptedQty = po.items.reduce((s, i) => s + (i.acceptedQuantity || 0), 0);
    const totalInvoicedQty = invoice.items.reduce((s, i) => s + i.quantity, 0);

    // Value of accepted goods based on PO line prices
    const grnAcceptedValue = roundMoney(
      po.items.reduce((s, it) => {
        const ratio = it.quantity > 0 ? (it.acceptedQuantity || 0) / it.quantity : 0;
        return s + it.lineTotal * ratio;
      }, 0)
    );

    const quantityDiscrepancy = totalInvoicedQty - totalGrnAcceptedQty;
    const priceDiscrepancy = roundMoney(invoice.totalAmount - po.grandTotal);
    const taxDiscrepancy = roundMoney(invoice.gstTotal - po.gstTotal);

    const maxAllowedDiff = roundMoney((po.grandTotal * tolerancePct) / 100);
    const absPriceDiff = Math.abs(priceDiscrepancy);
    const absGrnDiff = Math.abs(roundMoney(invoice.totalAmount - grnAcceptedValue));

    let matchStatus = "Matched";
    const notes = [];

    if (grns.length === 0) {
      matchStatus = "Mismatch";
      notes.push("No Goods Receipt Note (GRN) found for this Purchase Order.");
    }
    if (totalInvoicedQty > totalGrnAcceptedQty) {
      matchStatus = "Mismatch";
      notes.push(
        `Invoiced qty (${totalInvoicedQty}) exceeds accepted GRN qty (${totalGrnAcceptedQty}).`
      );
    }
    if (totalInvoicedQty > totalPoOrderedQty) {
      matchStatus = "Mismatch";
      notes.push(`Invoiced qty (${totalInvoicedQty}) exceeds PO ordered qty (${totalPoOrderedQty}).`);
    }
    if (absPriceDiff > maxAllowedDiff || absGrnDiff > maxAllowedDiff) {
      matchStatus = "Mismatch";
      notes.push(
        `Amount variance exceeds ${tolerancePct}% tolerance (Invoice: ₹${invoice.totalAmount}, PO: ₹${po.grandTotal}, Accepted GRN Value: ₹${grnAcceptedValue}).`
      );
    } else if (absPriceDiff > 0 || absGrnDiff > 0) {
      if (matchStatus !== "Mismatch") {
        matchStatus = "Tolerance Warning";
        notes.push(
          `Minor variance of ₹${Math.max(absPriceDiff, absGrnDiff)} is within ${tolerancePct}% tolerance.`
        );
      }
    }

    if (notes.length === 0) {
      notes.push("PO, GRN accepted quantities, unit prices, and GST match 100%.");
    }

    invoice.threeWayMatch = {
      status: matchStatus,
      poTotal: po.grandTotal,
      grnAcceptedValue,
      invoiceTotal: invoice.totalAmount,
      quantityDiscrepancy,
      priceDiscrepancy,
      taxDiscrepancy,
      notes: notes.join(" "),
      matchedAt: new Date(),
      matchedBy: req.user._id,
    };
    invoice.status = "Under Verification";
    await invoice.save();

    await recordAuditLog({
      req,
      action: "THREE_WAY_MATCH_EXECUTED",
      entityType: "SupplierInvoice",
      entityId: invoice._id,
      entityIdentifier: invoice.invoiceNumber,
      changes: { matchStatus, priceDiscrepancy, quantityDiscrepancy },
    });

    return res.json({ success: true, invoice });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const verifyInvoice = async (req, res) => {
  try {
    const { action, rejectionReason = "" } = sanitizeObject(req.body || {});
    if (!["Approved", "Rejected"].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be Approved or Rejected." });
    }

    const settings = await getOrgSettings();

    const updatedInvoice = await runWithTransaction(async (session) => {
      const invoice = await SupplierInvoice.findById(req.params.id).session(session);
      if (!invoice || invoice.isDeleted) {
        throw Object.assign(new Error("Invoice not found."), { statusCode: 404 });
      }
      if (["Paid", "Rejected"].includes(invoice.status)) {
        throw Object.assign(new Error(`Invoice already ${invoice.status}.`), { statusCode: 400 });
      }

      if (action === "Rejected") {
        if (!rejectionReason.trim()) {
          throw Object.assign(new Error("Rejection reason is required."), { statusCode: 400 });
        }
        invoice.status = "Rejected";
        invoice.rejectionReason = rejectionReason;
        invoice.verifiedBy = req.user._id;
        invoice.verifiedAt = new Date();
        await invoice.save({ session });
        return invoice;
      }

      // Never allow approval if three-way match was not run or resulted in Mismatch
      if (!invoice.threeWayMatch || invoice.threeWayMatch.status === "Not Run") {
        throw Object.assign(
          new Error("Three-way matching must be executed before approving an invoice."),
          { statusCode: 400 }
        );
      }
      if (invoice.threeWayMatch.status === "Mismatch") {
        throw Object.assign(
          new Error(
            "Cannot approve mismatched invoice: PO, GRN, and Invoice discrepancies exceed tolerances."
          ),
          { statusCode: 400 }
        );
      }

      invoice.status = "Approved";
      invoice.verifiedBy = req.user._id;
      invoice.verifiedAt = new Date();

      // Convert committed PO budget into actual expenditure
      if (!invoice.budgetRecorded) {
        const po = await PurchaseOrder.findById(invoice.purchaseOrder).session(session);
        if (po) {
          const budget = await Budget.findOne({
            department: po.department,
            financialPeriod: settings.defaultFinancialPeriod,
            status: "Active",
          }).session(session);
          if (budget) {
            const releaseAmt = Math.min(budget.committedAmount, invoice.totalAmount);
            budget.committedAmount = Math.max(0, roundMoney(budget.committedAmount - releaseAmt));
            budget.actualSpent = roundMoney(budget.actualSpent + invoice.totalAmount);
            await budget.save({ session });
          }
        }
        invoice.budgetRecorded = true;
      }

      await invoice.save({ session });
      return invoice;
    });

    await recordAuditLog({
      req,
      action: action === "Approved" ? "INVOICE_APPROVED" : "INVOICE_REJECTED",
      entityType: "SupplierInvoice",
      entityId: updatedInvoice._id,
      entityIdentifier: updatedInvoice.invoiceNumber,
      changes: { status: updatedInvoice.status, rejectionReason },
    });

    return res.json({ success: true, invoice: updatedInvoice });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 10. PAYMENT MANAGEMENT
// ============================================================================

export const getPayments = async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate("invoice", "internalRef invoiceNumber totalAmount paidAmount outstandingAmount status")
      .populate("supplier", "supplierCode companyName")
      .populate("purchaseOrder", "poNumber")
      .populate("recordedBy", "name email")
      .sort({ createdAt: -1 });
    return res.json({ success: true, payments });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordPayment = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const { invoiceId, amount, paymentDate, paymentMethod = "NEFT", referenceNumber, notes = "" } = body;
    const payAmount = roundMoney(amount);

    if (!invoiceId || !referenceNumber || Number.isNaN(payAmount) || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invoice, positive payment amount, and transaction reference number are required.",
      });
    }

    const paymentNumber = await generateSequenceCode(Payment, "paymentNumber", "PAY");

    const result = await runWithTransaction(async (session) => {
      const invoice = await SupplierInvoice.findById(invoiceId).session(session);
      if (!invoice || invoice.isDeleted) {
        throw Object.assign(new Error("Invoice not found."), { statusCode: 404 });
      }
      if (!["Approved", "Partially Paid", "Overdue"].includes(invoice.status)) {
        throw Object.assign(
          new Error(`Payments can only be recorded for Approved or Partially Paid invoices (current: ${invoice.status}).`),
          { statusCode: 400 }
        );
      }
      if (payAmount > invoice.outstandingAmount) {
        throw Object.assign(
          new Error(`Payment amount (₹${payAmount}) exceeds outstanding balance (₹${invoice.outstandingAmount}).`),
          { statusCode: 400 }
        );
      }

      invoice.paidAmount = roundMoney(invoice.paidAmount + payAmount);
      invoice.outstandingAmount = roundMoney(invoice.totalAmount - invoice.paidAmount);
      invoice.status = invoice.outstandingAmount <= 0 ? "Paid" : "Partially Paid";
      await invoice.save({ session });

      const [payment] = await Payment.create(
        [
          {
            paymentNumber,
            invoice: invoice._id,
            supplier: invoice.supplier,
            purchaseOrder: invoice.purchaseOrder,
            amount: payAmount,
            paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
            paymentMethod,
            referenceNumber,
            notes,
            status: "Recorded",
            recordedBy: req.user._id,
          },
        ],
        { session }
      );

      return { payment, invoice };
    });

    await recordAuditLog({
      req,
      action: "PAYMENT_RECORDED",
      entityType: "Payment",
      entityId: result.payment._id,
      entityIdentifier: paymentNumber,
      changes: {
        invoiceNumber: result.invoice.invoiceNumber,
        amount: payAmount,
        remainingBalance: result.invoice.outstandingAmount,
      },
    });

    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 11. BUDGET MANAGEMENT
// ============================================================================

export const getBudgets = async (req, res) => {
  try {
    const filter = {};
    const role = normalizeRole(req.user.role);
    if (role === "department_manager" || role === "employee") {
      filter.department = req.user.department;
    }
    if (req.query.financialPeriod) filter.financialPeriod = req.query.financialPeriod;

    const budgets = await Budget.find(filter).sort({ department: 1 });
    return res.json({ success: true, budgets });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createBudget = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.department || !body.financialPeriod || Number(body.allocatedAmount) < 0) {
      return res.status(400).json({
        success: false,
        message: "Department, financial period, and non-negative allocated amount are required.",
      });
    }

    const budget = await Budget.create({
      budgetCode: body.budgetCode || (await generateSequenceCode(Budget, "budgetCode", "BUD")),
      budgetName: body.budgetName || `${body.department} Operating Budget`,
      department: body.department,
      costCenter: body.costCenter || "CC-100",
      financialPeriod: body.financialPeriod,
      allocatedAmount: roundMoney(body.allocatedAmount),
      warningThresholdPercent: Number(body.warningThresholdPercent ?? 80),
      allowOverrideRoles: body.allowOverrideRoles || ["super_admin", "finance_manager"],
      approvalStatus: "Approved",
      budgetOwner: body.budgetOwner || req.user._id,
      modificationHistory: [
        {
          modifiedBy: req.user._id,
          modifiedByName: req.user.name,
          previousAmount: 0,
          newAmount: roundMoney(body.allocatedAmount),
          reason: "Initial budget allocation",
        },
      ],
      createdBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: "BUDGET_CREATED",
      entityType: "Budget",
      entityId: budget._id,
      entityIdentifier: `${budget.department} (${budget.financialPeriod})`,
      changes: { allocatedAmount: budget.allocatedAmount },
    });

    return res.status(201).json({ success: true, budget });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateBudget = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const budget = await Budget.findById(req.params.id);
    if (!budget) return res.status(404).json({ success: false, message: "Budget not found." });

    const prevAmount = budget.allocatedAmount;
    if (body.allocatedAmount !== undefined) {
      const nextAmt = roundMoney(body.allocatedAmount);
      if (nextAmt < roundMoney(budget.committedAmount + budget.actualSpent)) {
        return res.status(400).json({
          success: false,
          message: "Allocated budget cannot be reduced below committed + actual spending.",
        });
      }
      budget.allocatedAmount = nextAmt;
      budget.modificationHistory.push({
        modifiedBy: req.user._id,
        modifiedByName: req.user.name,
        previousAmount: prevAmount,
        newAmount: nextAmt,
        reason: body.reason || "Budget revision",
      });
    }
    if (body.warningThresholdPercent !== undefined) {
      budget.warningThresholdPercent = Number(body.warningThresholdPercent);
    }
    if (body.status) budget.status = body.status;

    await budget.save();
    await recordAuditLog({
      req,
      action: "BUDGET_MODIFIED",
      entityType: "Budget",
      entityId: budget._id,
      entityIdentifier: `${budget.department} (${budget.financialPeriod})`,
      changes: { previousAmount: prevAmount, newAmount: budget.allocatedAmount, reason: body.reason },
    });

    return res.json({ success: true, budget });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 12. CONTRACT MANAGEMENT
// ============================================================================

export const getContracts = async (req, res) => {
  try {
    const contracts = await Contract.find()
      .populate("supplier", "supplierCode companyName email")
      .sort({ expiryDate: 1 });

    const now = new Date();
    const soonThreshold = new Date(Date.now() + 30 * 86400000);

    const enriched = contracts.map((c) => {
      const obj = c.toObject();
      if (obj.status === "Active") {
        if (new Date(obj.expiryDate) < now) obj.status = "Expired";
        else if (new Date(obj.expiryDate) <= soonThreshold) obj.status = "Expiring Soon";
      }
      return obj;
    });

    return res.json({ success: true, contracts: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createContract = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.title || !body.supplierId || !body.startDate || !body.expiryDate || Number(body.contractValue) < 0) {
      return res.status(400).json({
        success: false,
        message: "Title, supplier, start/expiry dates, and non-negative value are required.",
      });
    }

    const contractNumber = await generateSequenceCode(Contract, "contractNumber", "CON");
    const contract = await Contract.create({
      contractNumber,
      title: body.title,
      supplier: body.supplierId,
      department: body.department || "All Departments",
      startDate: new Date(body.startDate),
      expiryDate: new Date(body.expiryDate),
      renewalDate: body.renewalDate ? new Date(body.renewalDate) : new Date(body.expiryDate),
      contractValue: roundMoney(body.contractValue),
      paymentTerms: body.paymentTerms || "Net 30",
      agreedPricingSummary: body.agreedPricingSummary || "",
      autoRenew: Boolean(body.autoRenew),
      status: "Active",
      documentUrl: body.documentUrl || "",
      notes: body.notes || "",
      createdBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: "CONTRACT_CREATED",
      entityType: "Contract",
      entityId: contract._id,
      entityIdentifier: contractNumber,
    });

    return res.status(201).json({ success: true, contract });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateContract = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const contract = await Contract.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    });
    if (!contract) return res.status(404).json({ success: false, message: "Contract not found." });
    return res.json({ success: true, contract });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 13. APPROVAL MATRIX, NOTIFICATIONS, AUDIT LOGS, SETTINGS & CALENDAR
// ============================================================================

export const getApprovalRules = async (req, res) => {
  try {
    const rules = await ApprovalRule.find().sort({ requestType: 1, minAmount: 1 });
    return res.json({ success: true, rules });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const saveApprovalRule = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (body._id) {
      const updated = await ApprovalRule.findByIdAndUpdate(body._id, body, {
        new: true,
        runValidators: true,
      });
      return res.json({ success: true, rule: updated });
    }
    const created = await ApprovalRule.create(body);
    await recordAuditLog({
      req,
      action: "APPROVAL_RULE_CREATED",
      entityType: "ApprovalRule",
      entityId: created._id,
      entityIdentifier: created.name,
    });
    return res.status(201).json({ success: true, rule: created });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const deleteApprovalRule = async (req, res) => {
  try {
    await ApprovalRule.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: "Approval rule removed." });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const getPendingApprovals = async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);
    const reqFilter = {
      status: { $in: ["Submitted", "Under Review", "Pending Approval"] },
      isDeleted: { $ne: true },
    };
    const poFilter = {
      status: "Pending Approval",
      isDeleted: { $ne: true },
    };

    if (role === "department_manager") {
      reqFilter.department = req.user.department;
      poFilter.department = req.user.department;
    } else if (role === "employee") {
      reqFilter.requester = req.user._id;
      poFilter.createdBy = req.user._id;
    }

    const [requisitions, purchaseOrders] = await Promise.all([
      PurchaseRequisition.find(reqFilter)
        .populate("requester", "name email department")
        .sort({ createdAt: -1 }),
      PurchaseOrder.find(poFilter)
        .populate("supplier", "companyName supplierCode")
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 }),
    ]);

    return res.json({ success: true, requisitions, purchaseOrders });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getNotifications = async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);
    const filter = {
      $or: [{ recipient: req.user._id }, { recipientRole: role }, { recipientRole: "ALL" }],
    };
    const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(50);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    if (req.params.id === "all") {
      const role = normalizeRole(req.user.role);
      await Notification.updateMany(
        { $or: [{ recipient: req.user._id }, { recipientRole: role }] },
        { isRead: true, readAt: new Date() }
      );
      return res.json({ success: true });
    }
    const notif = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true, readAt: new Date() },
      { new: true }
    );
    return res.json({ success: true, notification: notif });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const getAuditLogs = async (req, res) => {
  try {
    const { entityType = "", action = "", result = "", limit = 100 } = req.query;
    const filter = {};
    if (entityType) filter.entityType = entityType;
    if (action) filter.action = { $regex: action, $options: "i" };
    if (result) filter.result = result;

    const logs = await AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .limit(Math.min(Number(limit), 250));
    return res.json({ success: true, logs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getOrganizationSettings = async (req, res) => {
  try {
    const settings = await getOrgSettings();
    return res.json({ success: true, settings });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateOrganizationSettings = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    let settings = await getOrgSettings();
    Object.assign(settings, body, { updatedBy: req.user._id });
    await settings.save();

    await recordAuditLog({
      req,
      action: "ORG_SETTINGS_UPDATED",
      entityType: "OrganizationSettings",
      entityId: settings._id,
      changes: body,
    });
    return res.json({ success: true, settings });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const getProcurementCalendar = async (req, res) => {
  try {
    const [pos, rfqs, contracts, invoices, requisitions, customEvents] = await Promise.all([
      PurchaseOrder.find({
        status: { $nin: ["Cancelled", "Closed"] },
        isDeleted: { $ne: true },
      })
        .populate("supplier", "companyName")
        .select("poNumber expectedDeliveryDate status grandTotal supplier"),
      RFQ.find({ status: { $in: ["Draft", "Published"] }, isDeleted: { $ne: true } }).select(
        "rfqNumber title submissionDeadline status"
      ),
      Contract.find({ status: { $ne: "Terminated" } })
        .populate("supplier", "companyName")
        .select("contractNumber title expiryDate renewalDate status supplier"),
      SupplierInvoice.find({
        status: { $nin: ["Paid", "Rejected"] },
        isDeleted: { $ne: true },
      })
        .populate("supplier", "companyName")
        .select("invoiceNumber dueDate outstandingAmount status supplier"),
      PurchaseRequisition.find({
        status: { $in: ["Submitted", "Under Review", "Pending Approval", "Approved"] },
        isDeleted: { $ne: true },
      }).select("requisitionNumber title requiredDeliveryDate status"),
      CalendarEvent.find().sort({ date: 1 }),
    ]);

    const events = [
      ...customEvents.map((ce) => ({
        id: ce._id.toString(),
        _id: ce._id,
        isCustom: true,
        date: ce.date,
        endDate: ce.endDate,
        type: ce.eventType,
        title: ce.title,
        subtitle: ce.description || ce.eventType,
        recurrence: ce.recurrence || "none",
        status: ce.status || "Scheduled",
      })),
      ...pos.map((p) => ({
        id: `po-${p._id}`,
        entityId: p._id,
        date: p.expectedDeliveryDate,
        type: "Delivery",
        title: `Expected Delivery: ${p.poNumber}`,
        subtitle: `${p.supplier?.companyName || "Supplier"} • ₹${p.grandTotal.toLocaleString("en-IN")}`,
        status: p.status,
      })),
      ...rfqs.map((r) => ({
        id: `rfq-${r._id}`,
        entityId: r._id,
        date: r.submissionDeadline,
        type: "RFQ Deadline",
        title: `RFQ Closing: ${r.rfqNumber}`,
        subtitle: r.title,
        status: r.status,
      })),
      ...contracts.map((c) => ({
        id: `con-${c._id}`,
        entityId: c._id,
        date: c.expiryDate,
        type: "Contract Expiry",
        title: `Contract Expiry: ${c.contractNumber}`,
        subtitle: `${c.title} (${c.supplier?.companyName || ""})`,
        status: c.status,
      })),
      ...invoices.map((i) => ({
        id: `inv-${i._id}`,
        entityId: i._id,
        date: i.dueDate,
        type: "Invoice Due",
        title: `Invoice Due: ${i.invoiceNumber}`,
        subtitle: `${i.supplier?.companyName || ""} • Balance ₹${i.outstandingAmount.toLocaleString("en-IN")}`,
        status: i.status,
      })),
      ...requisitions.map((reqItem) => ({
        id: `req-${reqItem._id}`,
        entityId: reqItem._id,
        date: reqItem.requiredDeliveryDate,
        type: "Requisition Deadline",
        title: `Target Date: ${reqItem.requisitionNumber}`,
        subtitle: reqItem.title,
        status: reqItem.status,
      })),
    ].sort((a, b) => new Date(a.date) - new Date(b.date));

    return res.json({ success: true, events });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 14. DASHBOARD, ANALYTICS & REPORTS (100% REAL DATABASE AGGREGATIONS)
// ============================================================================

export const getDashboardSummary = async (req, res) => {
  try {
    const role = normalizeRole(req.user.role);
    const reqFilter = { isDeleted: { $ne: true } };
    const poFilter = { isDeleted: { $ne: true } };
    const budgetFilter = { status: "Active" };

    if (role === "employee") {
      reqFilter.requester = req.user._id;
      poFilter.department = req.user.department;
      budgetFilter.department = req.user.department;
    } else if (role === "department_manager") {
      reqFilter.department = req.user.department;
      poFilter.department = req.user.department;
      budgetFilter.department = req.user.department;
    }

    const [
      requisitions,
      purchaseOrders,
      suppliers,
      invoices,
      budgets,
      goodsReceipts,
      products,
      auditLogs,
    ] = await Promise.all([
      PurchaseRequisition.find(reqFilter)
        .populate("requester", "name department")
        .sort({ createdAt: -1 }),
      PurchaseOrder.find(poFilter)
        .populate("supplier", "companyName supplierCode")
        .sort({ createdAt: -1 }),
      Supplier.find({ isDeleted: { $ne: true } }),
      SupplierInvoice.find({ isDeleted: { $ne: true } })
        .populate("supplier", "companyName")
        .sort({ createdAt: -1 }),
      Budget.find(budgetFilter),
      GoodsReceipt.find()
        .populate("purchaseOrder", "poNumber")
        .populate("supplier", "companyName")
        .sort({ receivedDate: -1 })
        .limit(8),
      Product.find({ isActive: true }),
      AuditLog.find().sort({ timestamp: -1 }).limit(10),
    ]);

    const activeSuppliers = suppliers.filter((s) => s.status === "active").length;
    const validPos = purchaseOrders.filter((p) => p.status !== "Cancelled");
    const totalProcurementSpending = roundMoney(validPos.reduce((s, p) => s + p.grandTotal, 0));
    const avgPoValue = validPos.length ? roundMoney(totalProcurementSpending / validPos.length) : 0;

    const pendingRequisitions = requisitions.filter((r) =>
      ["Submitted", "Under Review", "Pending Approval"].includes(r.status)
    ).length;
    const approvedRequisitions = requisitions.filter((r) =>
      ["Approved", "Converted to Purchase Order"].includes(r.status)
    ).length;
    const pendingPos = purchaseOrders.filter((p) => p.status === "Pending Approval").length;

    const pendingDeliveriesList = purchaseOrders.filter((p) =>
      ["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(p.status)
    );
    const now = new Date();
    const overdueDeliveries = pendingDeliveriesList.filter(
      (p) => new Date(p.expectedDeliveryDate) < now
    );

    const outstandingInvoicesList = invoices.filter(
      (i) => !["Paid", "Rejected"].includes(i.status) && i.outstandingAmount > 0
    );
    const outstandingInvoiceTotal = roundMoney(
      outstandingInvoicesList.reduce((s, i) => s + i.outstandingAmount, 0)
    );

    const totalBudget = roundMoney(budgets.reduce((s, b) => s + b.allocatedAmount, 0));
    const committedBudget = roundMoney(budgets.reduce((s, b) => s + b.committedAmount, 0));
    const actualSpent = roundMoney(budgets.reduce((s, b) => s + b.actualSpent, 0));
    const availableBudget = roundMoney(totalBudget - committedBudget - actualSpent);
    const budgetUtilization =
      totalBudget > 0 ? roundMoney(((committedBudget + actualSpent) / totalBudget) * 100) : 0;

    // Monthly Spend Series
    const monthMap = {};
    for (const po of validPos) {
      const dt = new Date(po.orderDate || po.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      if (!monthMap[key]) monthMap[key] = { month: key, spend: 0, poCount: 0 };
      monthMap[key].spend = roundMoney(monthMap[key].spend + po.grandTotal);
      monthMap[key].poCount += 1;
    }

    // Department Spending
    const deptMap = {};
    for (const po of validPos) {
      const d = po.department || "General";
      deptMap[d] = roundMoney((deptMap[d] || 0) + po.grandTotal);
    }

    // Supplier Spending
    const supMap = {};
    for (const po of validPos) {
      const sName = po.supplier?.companyName || "Unknown";
      supMap[sName] = roundMoney((supMap[sName] || 0) + po.grandTotal);
    }

    // Status Distribution
    const statusMap = {};
    for (const po of purchaseOrders) {
      statusMap[po.status] = (statusMap[po.status] || 0) + 1;
    }

    const lowStockProducts = products.filter((p) => p.availableStock <= p.reorderLevel);

    return res.json({
      success: true,
      role,
      kpis: {
        totalPurchaseOrders: purchaseOrders.length,
        pendingPurchaseRequisitions: pendingRequisitions,
        approvedRequisitions,
        totalProcurementSpending,
        activeSuppliers,
        pendingApprovals: pendingRequisitions + pendingPos,
        pendingDeliveries: pendingDeliveriesList.length,
        overdueDeliveriesCount: overdueDeliveries.length,
        outstandingInvoicesCount: outstandingInvoicesList.length,
        outstandingInvoiceTotal,
        totalBudget,
        committedBudget,
        actualSpent,
        availableBudget,
        budgetUtilization,
        averagePoValue: avgPoValue,
        lowStockCount: lowStockProducts.length,
      },
      analytics: {
        monthlySpending: Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month)),
        departmentSpending: Object.entries(deptMap).map(([department, amount]) => ({
          department,
          amount,
        })),
        supplierSpending: Object.entries(supMap)
          .map(([supplier, amount]) => ({ supplier, amount }))
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 8),
        poStatusDistribution: Object.entries(statusMap).map(([status, count]) => ({
          status,
          count,
        })),
        supplierPerformance: suppliers
          .filter((s) => s.status === "active")
          .slice(0, 8)
          .map((s) => ({
            companyName: s.companyName,
            onTimeDeliveryRate: s.performance?.onTimeDeliveryRate ?? 100,
            overallRating: s.performance?.overallRating ?? 4.5,
            rejectionRate: s.performance?.rejectionRate ?? 0,
          })),
      },
      operational: {
        recentPurchaseOrders: purchaseOrders.slice(0, 6),
        recentRequisitions: requisitions.slice(0, 6),
        pendingApprovalsList: [
          ...requisitions
            .filter((r) => ["Submitted", "Under Review", "Pending Approval"].includes(r.status))
            .slice(0, 4)
            .map((r) => ({
              type: "Requisition",
              id: r._id,
              number: r.requisitionNumber,
              title: r.title,
              department: r.department,
              amount: r.estimatedTotal,
              status: r.status,
            })),
          ...purchaseOrders
            .filter((p) => p.status === "Pending Approval")
            .slice(0, 4)
            .map((p) => ({
              type: "PurchaseOrder",
              id: p._id,
              number: p.poNumber,
              title: p.supplier?.companyName || "Supplier Order",
              department: p.department,
              amount: p.grandTotal,
              status: p.status,
            })),
        ],
        upcomingDeliveries: pendingDeliveriesList
          .filter((p) => new Date(p.expectedDeliveryDate) >= now)
          .slice(0, 5),
        overdueDeliveries: overdueDeliveries.slice(0, 5),
        recentlyReceivedGoods: goodsReceipts,
        pendingInvoiceVerification: invoices
          .filter((i) => ["Pending", "Under Verification"].includes(i.status))
          .slice(0, 5),
        recentActivities: auditLogs,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getProcurementReports = async (req, res) => {
  try {
    const { startDate, endDate, department, supplierId } = req.query;
    const poFilter = { isDeleted: { $ne: true } };
    const reqFilter = { isDeleted: { $ne: true } };
    const invFilter = { isDeleted: { $ne: true } };

    if (startDate || endDate) {
      const range = {};
      if (startDate) range.$gte = new Date(startDate);
      if (endDate) range.$lte = new Date(endDate);
      poFilter.orderDate = range;
      reqFilter.createdAt = range;
      invFilter.invoiceDate = range;
    }
    if (department) {
      poFilter.department = department;
      reqFilter.department = department;
    }
    if (supplierId) {
      poFilter.supplier = supplierId;
      invFilter.supplier = supplierId;
    }

    const [pos, reqs, invoices, budgets, suppliers, payments] = await Promise.all([
      PurchaseOrder.find(poFilter).populate("supplier", "companyName supplierCode performance"),
      PurchaseRequisition.find(reqFilter),
      SupplierInvoice.find(invFilter).populate("supplier", "companyName"),
      Budget.find(department ? { department } : {}),
      Supplier.find({ isDeleted: { $ne: true } }),
      Payment.find().populate("supplier", "companyName"),
    ]);

    const monthlyExpenditure = {};
    const deptSpending = {};
    const supplierSpending = {};
    let completedPoCount = 0;

    for (const po of pos) {
      if (po.status === "Cancelled") continue;
      if (["Fully Received", "Closed"].includes(po.status)) completedPoCount += 1;
      const month = new Date(po.orderDate || po.createdAt).toISOString().slice(0, 7);
      monthlyExpenditure[month] = roundMoney((monthlyExpenditure[month] || 0) + po.grandTotal);
      deptSpending[po.department] = roundMoney((deptSpending[po.department] || 0) + po.grandTotal);
      const sName = po.supplier?.companyName || "Unknown";
      supplierSpending[sName] = roundMoney((supplierSpending[sName] || 0) + po.grandTotal);
    }

    const now = new Date();
    const outstandingInvoices = invoices.filter((i) => i.outstandingAmount > 0 && i.status !== "Rejected");
    const overduePayments = outstandingInvoices.filter((i) => new Date(i.dueDate) < now);

    return res.json({
      success: true,
      summary: {
        totalOrders: pos.length,
        completedOrders: completedPoCount,
        completionRate: pos.length ? roundMoney((completedPoCount / pos.length) * 100) : 0,
        totalRequisitions: reqs.length,
        approvedRequisitions: reqs.filter((r) =>
          ["Approved", "Converted to Purchase Order"].includes(r.status)
        ).length,
        totalSpend: roundMoney(Object.values(monthlyExpenditure).reduce((a, b) => a + b, 0)),
        totalPaid: roundMoney(payments.reduce((s, p) => s + p.amount, 0)),
        outstandingBalance: roundMoney(
          outstandingInvoices.reduce((s, i) => s + i.outstandingAmount, 0)
        ),
        overdueBalance: roundMoney(overduePayments.reduce((s, i) => s + i.outstandingAmount, 0)),
      },
      monthlyExpenditure: Object.entries(monthlyExpenditure)
        .map(([month, total]) => ({ month, total }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      departmentSpending: Object.entries(deptSpending).map(([d, total]) => ({
        department: d,
        total,
      })),
      supplierSpending: Object.entries(supplierSpending).map(([supplier, total]) => ({
        supplier,
        total,
      })),
      supplierPerformance: suppliers.map((s) => ({
        supplierCode: s.supplierCode,
        companyName: s.companyName,
        status: s.status,
        onTimeDeliveryRate: s.performance?.onTimeDeliveryRate ?? 100,
        rejectionRate: s.performance?.rejectionRate ?? 0,
        avgDeliveryDays: s.performance?.avgDeliveryDays ?? 5,
        overallRating: s.performance?.overallRating ?? 4.3,
      })),
      outstandingInvoices,
      overduePayments,
      budgets,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const uploadProcurementFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded." });
    }
    const result = await uploadToCloudinary(
      req.file.buffer,
      req.file.originalname,
      "procurex-attachments"
    );
    return res.status(201).json({
      success: true,
      file: {
        fileName: req.file.originalname,
        fileUrl: result.secure_url,
        publicId: result.public_id,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
      },
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// Controlled idempotent demo data seeder (never touches/removes existing users)
export const seedDemoProcurementData = async (req, res) => {
  try {
    const existingSuppliers = await Supplier.countDocuments();
    if (existingSuppliers > 0) {
      return res.json({
        success: true,
        message: "Procurement data already exists in database. Skipped duplicate seed.",
      });
    }

    await getOrgSettings();

    const depts = [
      { name: "Operations", code: "OPS", costCenter: "CC-101" },
      { name: "IT & Infrastructure", code: "IT", costCenter: "CC-102" },
      { name: "Finance", code: "FIN", costCenter: "CC-103" },
      { name: "Procurement", code: "PROC", costCenter: "CC-104" },
      { name: "Facilities", code: "FAC", costCenter: "CC-105" },
    ];
    for (const d of depts) {
      await Department.updateOne({ code: d.code }, { $setOnInsert: d }, { upsert: true });
    }

    const rules = [
      {
        name: "Small Purchases (<= ₹25,000)",
        requestType: "Requisition",
        minAmount: 0,
        maxAmount: 25000,
        approverRoles: ["department_manager"],
        priorityOrder: 1,
      },
      {
        name: "Medium Purchases (₹25,001 - ₹1,50,000)",
        requestType: "Requisition",
        minAmount: 25001,
        maxAmount: 150000,
        approverRoles: ["department_manager", "procurement_manager"],
        priorityOrder: 2,
      },
      {
        name: "Executive High-Value (> ₹1,50,000)",
        requestType: "Requisition",
        minAmount: 150001,
        maxAmount: 999999999,
        approverRoles: ["department_manager", "procurement_manager", "finance_manager"],
        priorityOrder: 3,
      },
      {
        name: "Standard PO Approval",
        requestType: "PurchaseOrder",
        minAmount: 0,
        maxAmount: 150000,
        approverRoles: ["procurement_manager"],
        priorityOrder: 1,
      },
      {
        name: "High-Value PO Finance Sign-Off",
        requestType: "PurchaseOrder",
        minAmount: 150001,
        maxAmount: 999999999,
        approverRoles: ["procurement_manager", "finance_manager"],
        priorityOrder: 2,
      },
    ];
    await ApprovalRule.insertMany(rules);

    const sup1 = await Supplier.create({
      supplierCode: "SUP-2026-0001",
      companyName: "Apex Industrial & IT Supplies Pvt Ltd",
      contactPerson: "Rohan Deshmukh",
      email: "sales@apexindustrial.in",
      phone: "+91 98201 44510",
      address: "Plot 42, Electronic City Phase 1",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560100",
      gstin: "29AABCA1234E1Z5",
      pan: "AABCA1234E",
      category: "IT Hardware",
      paymentTerms: "Net 30",
      bankDetails: {
        accountHolderName: "Apex Industrial & IT Supplies Pvt Ltd",
        accountNumber: "50200044118890",
        ifscCode: "HDFC0000123",
        bankName: "HDFC Bank",
        verified: true,
      },
      onboardingStatus: "verified",
      status: "active",
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
      createdBy: req.user._id,
    });

    const sup2 = await Supplier.create({
      supplierCode: "SUP-2026-0002",
      companyName: "Bharat Precision Office & Logistics LLP",
      contactPerson: "Meera Kulkarni",
      email: "orders@bharatprecision.in",
      phone: "+91 98112 77890",
      address: "18B MIDC Industrial Estate",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411019",
      gstin: "27AADFB5678M1Z2",
      pan: "AADFB5678M",
      category: "Office & Facilities",
      paymentTerms: "Net 45",
      bankDetails: {
        accountHolderName: "Bharat Precision Office & Logistics LLP",
        accountNumber: "91802005541234",
        ifscCode: "UTIB0000456",
        bankName: "Axis Bank",
        verified: true,
      },
      onboardingStatus: "verified",
      status: "active",
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
      createdBy: req.user._id,
    });

    const prod1 = await Product.create({
      sku: "IT-LAP-001",
      name: "Enterprise Workstation Laptop 16GB/512GB",
      category: "IT Hardware",
      unitOfMeasure: "Units",
      estimatedUnitPrice: 68000,
      defaultGstRate: 18,
      minStockLevel: 5,
      reorderLevel: 8,
      availableStock: 14,
      createdBy: req.user._id,
    });

    const prod2 = await Product.create({
      sku: "FAC-ERG-012",
      name: "Ergonomic Mesh Task Chair",
      category: "Office & Facilities",
      unitOfMeasure: "Units",
      estimatedUnitPrice: 9500,
      defaultGstRate: 18,
      minStockLevel: 4,
      reorderLevel: 10,
      availableStock: 6,
      createdBy: req.user._id,
    });

    await Budget.insertMany([
      {
        department: "IT & Infrastructure",
        financialPeriod: "FY2026-27",
        allocatedAmount: 1500000,
        committedAmount: 240720,
        actualSpent: 160480,
        createdBy: req.user._id,
      },
      {
        department: "Operations",
        financialPeriod: "FY2026-27",
        allocatedAmount: 1200000,
        committedAmount: 112100,
        actualSpent: 95000,
        createdBy: req.user._id,
      },
      {
        department: "Finance",
        financialPeriod: "FY2026-27",
        allocatedAmount: 600000,
        committedAmount: 0,
        actualSpent: 45000,
        createdBy: req.user._id,
      },
    ]);

    const pr1 = await PurchaseRequisition.create({
      requisitionNumber: "PR-2026-0001",
      title: "Q4 Engineering Developer Workstations",
      requester: req.user._id,
      department: "IT & Infrastructure",
      category: "IT Hardware",
      requiredDeliveryDate: new Date(Date.now() + 14 * 86400000),
      priority: "high",
      justification: "Onboarding 5 new cloud engineers in Q4 sprint.",
      items: [
        {
          product: prod1._id,
          itemName: prod1.name,
          sku: prod1.sku,
          unitOfMeasure: "Units",
          quantity: 5,
          estimatedUnitPrice: 68000,
          gstRate: 18,
          estimatedTotal: 340000,
        },
      ],
      estimatedTotal: 340000,
      status: "Converted to Purchase Order",
      budgetChecked: true,
    });

    const po1 = await PurchaseOrder.create({
      poNumber: "PO-2026-0001",
      requisition: pr1._id,
      supplier: sup1._id,
      department: "IT & Infrastructure",
      category: "IT Hardware",
      expectedDeliveryDate: new Date(Date.now() + 7 * 86400000),
      paymentTerms: "Net 30",
      taxType: "CGST_SGST",
      items: [
        {
          product: prod1._id,
          itemName: prod1.name,
          sku: prod1.sku,
          unitOfMeasure: "Units",
          quantity: 5,
          receivedQuantity: 5,
          acceptedQuantity: 5,
          rejectedQuantity: 0,
          unitPrice: 68000,
          discountPercent: 0,
          gstRate: 18,
          taxableAmount: 340000,
          cgstAmount: 30600,
          sgstAmount: 30600,
          igstAmount: 0,
          taxAmount: 61200,
          lineTotal: 401200,
        },
      ],
      subtotal: 340000,
      discountTotal: 0,
      taxableTotal: 340000,
      cgstTotal: 30600,
      sgstTotal: 30600,
      igstTotal: 0,
      gstTotal: 61200,
      grandTotal: 401200,
      status: "Fully Received",
      budgetCommitted: true,
      createdBy: req.user._id,
    });
    pr1.convertedPo = po1._id;
    await pr1.save();

    const grn1 = await GoodsReceipt.create({
      grnNumber: "GRN-2026-0001",
      purchaseOrder: po1._id,
      supplier: sup1._id,
      deliveryNoteNumber: "DN-APX-9921",
      inspectedBy: req.user._id,
      inspectionNotes: "All 5 workstations verified in sealed OEM packaging.",
      inspectionStatus: "Passed",
      items: [
        {
          poItemId: po1.items[0]._id,
          product: prod1._id,
          itemName: prod1.name,
          orderedQuantity: 5,
          previouslyReceivedQuantity: 0,
          receivedQuantity: 5,
          acceptedQuantity: 5,
          rejectedQuantity: 0,
          damagedQuantity: 0,
        },
      ],
      createdBy: req.user._id,
    });

    await SupplierInvoice.create({
      internalRef: "INV-2026-0001",
      invoiceNumber: "APX/26-27/0412",
      supplier: sup1._id,
      purchaseOrder: po1._id,
      goodsReceipt: grn1._id,
      invoiceDate: new Date(),
      dueDate: new Date(Date.now() + 25 * 86400000),
      items: [
        {
          itemName: prod1.name,
          quantity: 5,
          unitPrice: 68000,
          discountPercent: 0,
          gstRate: 18,
          taxableAmount: 340000,
          taxAmount: 61200,
          lineTotal: 401200,
        },
      ],
      subtotal: 340000,
      cgstTotal: 30600,
      sgstTotal: 30600,
      gstTotal: 61200,
      totalAmount: 401200,
      paidAmount: 0,
      outstandingAmount: 401200,
      threeWayMatch: {
        status: "Matched",
        poTotal: 401200,
        grnAcceptedValue: 401200,
        invoiceTotal: 401200,
        quantityDiscrepancy: 0,
        priceDiscrepancy: 0,
        taxDiscrepancy: 0,
        notes: "PO, GRN accepted quantities, and Invoice match 100%.",
        matchedAt: new Date(),
        matchedBy: req.user._id,
      },
      status: "Approved",
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
      createdBy: req.user._id,
    });

    await Contract.create({
      contractNumber: "CON-2026-0001",
      title: "Annual IT Hardware Master Supply Agreement",
      supplier: sup1._id,
      department: "IT & Infrastructure",
      startDate: new Date(Date.now() - 60 * 86400000),
      expiryDate: new Date(Date.now() + 20 * 86400000),
      contractValue: 2500000,
      paymentTerms: "Net 30",
      agreedPricingSummary: "Fixed 8% volume discount on enterprise laptops & monitors.",
      status: "Active",
      createdBy: req.user._id,
    });

    await Contract.create({
      contractNumber: "CON-2026-0002",
      title: "Facilities Ergonomic Seating Rate Contract",
      supplier: sup2._id,
      department: "Operations",
      startDate: new Date(Date.now() - 30 * 86400000),
      expiryDate: new Date(Date.now() + 335 * 86400000),
      contractValue: 850000,
      paymentTerms: "Net 45",
      agreedPricingSummary: "Guaranteed 7-day pan-India delivery SLA.",
      status: "Active",
      createdBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: "DEMO_DATA_SEEDED",
      entityType: "System",
      entityIdentifier: "ProcureX Seed",
    });

    return res.status(201).json({
      success: true,
      message: "ProcureX sample enterprise dataset initialized safely.",
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================================
// 15. ENTERPRISE ENHANCEMENTS: GLOBAL SEARCH, BULK OPS, TRANSFERS, CALENDAR, NOTIFS
// ============================================================================

export const globalSearch = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q || q.length < 2) {
      return res.json({ success: true, results: [] });
    }
    const regex = { $regex: q, $options: "i" };
    const role = normalizeRole(req.user.role);

    const reqFilter = {
      isDeleted: { $ne: true },
      $or: [{ requisitionNumber: regex }, { title: regex }, { department: regex }],
    };
    const poFilter = {
      isDeleted: { $ne: true },
      $or: [{ poNumber: regex }, { department: regex }],
    };
    const budgetFilter = {
      $or: [{ department: regex }, { budgetName: regex }, { costCenter: regex }],
    };
    if (role === "employee") {
      reqFilter.requester = req.user._id;
      poFilter.department = req.user.department;
      budgetFilter.department = req.user.department;
    } else if (role === "department_manager") {
      reqFilter.department = req.user.department;
      poFilter.department = req.user.department;
      budgetFilter.department = req.user.department;
    }

    const [reqs, pos, sups, prods, budgets, notifs] = await Promise.all([
      PurchaseRequisition.find(reqFilter).select("requisitionNumber title status estimatedTotal").limit(5),
      PurchaseOrder.find(poFilter).select("poNumber department status grandTotal").limit(5),
      Supplier.find({
        isDeleted: { $ne: true },
        $or: [{ companyName: regex }, { supplierCode: regex }, { gstin: regex }],
      })
        .select("supplierCode companyName category status")
        .limit(5),
      Product.find({ $or: [{ name: regex }, { sku: regex }, { category: regex }] })
        .select("sku name availableStock unitOfMeasure")
        .limit(5),
      Budget.find(budgetFilter).select("department financialPeriod allocatedAmount").limit(5),
      Notification.find({
        $or: [{ recipient: req.user._id }, { recipientRole: role }],
        $and: [{ $or: [{ title: regex }, { message: regex }] }],
      })
        .select("title category severity")
        .limit(4),
    ]);

    const results = [
      ...reqs.map((r) => ({
        id: r._id,
        category: "Requisitions",
        title: `${r.requisitionNumber} — ${r.title}`,
        subtitle: `Status: ${r.status} • ₹${Number(r.estimatedTotal || 0).toLocaleString("en-IN")}`,
        path: "/requisitions",
      })),
      ...pos.map((p) => ({
        id: p._id,
        category: "Purchase Orders",
        title: `${p.poNumber} (${p.department})`,
        subtitle: `Status: ${p.status} • ₹${Number(p.grandTotal || 0).toLocaleString("en-IN")}`,
        path: "/purchase-orders",
      })),
      ...sups.map((s) => ({
        id: s._id,
        category: "Suppliers",
        title: `${s.companyName} (${s.supplierCode})`,
        subtitle: `${s.category} • ${s.status}`,
        path: "/suppliers",
      })),
      ...prods.map((pr) => ({
        id: pr._id,
        category: "Products",
        title: `${pr.sku} — ${pr.name}`,
        subtitle: `Stock: ${pr.availableStock} ${pr.unitOfMeasure}`,
        path: "/products",
      })),
      ...budgets.map((b) => ({
        id: b._id,
        category: "Budgets",
        title: `${b.department} (${b.financialPeriod})`,
        subtitle: `Allocated: ₹${Number(b.allocatedAmount || 0).toLocaleString("en-IN")}`,
        path: "/budgets",
      })),
      ...notifs.map((n) => ({
        id: n._id,
        category: "Notifications",
        title: n.title,
        subtitle: n.category,
        path: "/notifications",
      })),
    ];

    return res.json({ success: true, results });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteDraftRequisition = async (req, res) => {
  try {
    const reqDoc = await PurchaseRequisition.findById(req.params.id);
    if (!reqDoc || reqDoc.isDeleted) {
      return res.status(404).json({ success: false, message: "Requisition not found." });
    }
    if (reqDoc.status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only Draft requisitions can be deleted. Cancel submitted ones instead.",
      });
    }
    if (
      reqDoc.requester.toString() !== req.user.id &&
      normalizeRole(req.user.role) !== "super_admin"
    ) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }
    reqDoc.isDeleted = true;
    await reqDoc.save();
    await recordAuditLog({
      req,
      action: "REQUISITION_DRAFT_DELETED",
      entityType: "PurchaseRequisition",
      entityId: reqDoc._id,
      entityIdentifier: reqDoc.requisitionNumber,
    });
    return res.json({ success: true, message: "Draft requisition deleted." });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const bulkRequisitionAction = async (req, res) => {
  try {
    const { ids = [], action, comments = "" } = sanitizeObject(req.body || {});
    if (!Array.isArray(ids) || ids.length === 0 || !["submit", "cancel"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Select at least one requisition and a valid bulk action (submit/cancel).",
      });
    }
    let updatedCount = 0;
    for (const id of ids) {
      const doc = await PurchaseRequisition.findById(id);
      if (!doc || doc.isDeleted) continue;
      if (action === "submit" && doc.status === "Draft") {
        const rule = await resolveApprovalRoles({
          requestType: "Requisition",
          amount: doc.estimatedTotal,
          department: doc.department,
          category: doc.category,
        });
        doc.requiredApproverRoles = rule.approverRoles;
        doc.status = "Pending Approval";
        doc.approvalHistory.push({
          approver: req.user._id,
          approverName: req.user.name,
          role: req.user.role,
          action: "Submitted",
          comments: comments || "Bulk submitted",
        });
        await doc.save();
        updatedCount += 1;
      } else if (action === "cancel" && ["Draft", "Pending Approval", "Under Review"].includes(doc.status)) {
        doc.status = "Cancelled";
        doc.approvalHistory.push({
          approver: req.user._id,
          approverName: req.user.name,
          role: req.user.role,
          action: "Cancelled",
          comments: comments || "Bulk cancelled",
        });
        await doc.save();
        updatedCount += 1;
      }
    }
    return res.json({ success: true, updatedCount, message: `${updatedCount} requisition(s) updated.` });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const verifySupplierDocument = async (req, res) => {
  try {
    const { verificationStatus, notes = "" } = sanitizeObject(req.body || {});
    if (!["verified", "rejected", "pending"].includes(verificationStatus)) {
      return res.status(400).json({ success: false, message: "Invalid document verification status." });
    }
    const doc = await SupplierDocument.findOneAndUpdate(
      { _id: req.params.docId, supplier: req.params.id },
      { verificationStatus, notes },
      { new: true }
    );
    if (!doc) return res.status(404).json({ success: false, message: "Document not found." });
    await recordAuditLog({
      req,
      action: "SUPPLIER_DOCUMENT_VERIFIED",
      entityType: "SupplierDocument",
      entityId: doc._id,
      entityIdentifier: `${doc.documentType} -> ${verificationStatus}`,
    });
    return res.json({ success: true, document: doc });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const addSupplierCommunication = async (req, res) => {
  try {
    const { channel = "Email", summary } = sanitizeObject(req.body || {});
    if (!summary || !summary.trim()) {
      return res.status(400).json({ success: false, message: "Communication summary is required." });
    }
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || supplier.isDeleted) {
      return res.status(404).json({ success: false, message: "Supplier not found." });
    }
    supplier.communicationHistory.unshift({
      date: new Date(),
      channel,
      summary,
      loggedByName: req.user.name,
    });
    await supplier.save();
    return res.status(201).json({ success: true, supplier: maskSupplierForRole(supplier, req.user.role) });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });
    await recordAuditLog({
      req,
      action: "PRODUCT_DEACTIVATED",
      entityType: "Product",
      entityId: product._id,
      entityIdentifier: product.sku,
    });
    return res.json({ success: true, message: "Product deactivated safely.", product });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const bulkImportProducts = async (req, res) => {
  try {
    const { products = [] } = sanitizeObject(req.body || {});
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({ success: false, message: "Provide an array of products to import." });
    }
    let imported = 0;
    for (const item of products) {
      if (!item.sku || !item.name || !item.category) continue;
      await Product.updateOne(
        { sku: String(item.sku).toUpperCase().trim() },
        {
          $setOnInsert: {
            sku: String(item.sku).toUpperCase().trim(),
            name: item.name,
            category: item.category,
            manufacturer: item.manufacturer || "",
            unitOfMeasure: item.unitOfMeasure || "Units",
            estimatedUnitPrice: roundMoney(item.estimatedUnitPrice || 0),
            defaultGstRate: Number(item.defaultGstRate ?? 18),
            minStockLevel: Number(item.minStockLevel ?? 5),
            reorderLevel: Number(item.reorderLevel ?? 10),
            availableStock: Math.max(Number(item.availableStock ?? 0), 0),
            warehouseLocation: item.warehouseLocation || "Main Warehouse",
            isActive: true,
            createdBy: req.user._id,
          },
        },
        { upsert: true }
      );
      imported += 1;
    }
    return res.status(201).json({ success: true, imported, message: `${imported} product(s) processed.` });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const transferBudget = async (req, res) => {
  try {
    const { fromBudgetId, toBudgetId, amount, reason = "Departmental budget reallocation" } = sanitizeObject(
      req.body || {}
    );
    const transferAmt = roundMoney(amount);
    if (!fromBudgetId || !toBudgetId || fromBudgetId === toBudgetId || transferAmt <= 0) {
      return res.status(400).json({
        success: false,
        message: "Select two distinct budgets and a positive transfer amount.",
      });
    }

    const result = await runWithTransaction(async (session) => {
      const [fromB, toB] = await Promise.all([
        Budget.findById(fromBudgetId).session(session),
        Budget.findById(toBudgetId).session(session),
      ]);
      if (!fromB || !toB) throw Object.assign(new Error("Budget record not found."), { statusCode: 404 });

      const fromAvailable = roundMoney(fromB.allocatedAmount - fromB.committedAmount - fromB.actualSpent);
      if (transferAmt > fromAvailable) {
        throw Object.assign(
          new Error(`Insufficient available balance in ${fromB.department} (₹${fromAvailable}).`),
          { statusCode: 400 }
        );
      }

      const prevFrom = fromB.allocatedAmount;
      const prevTo = toB.allocatedAmount;
      fromB.allocatedAmount = roundMoney(fromB.allocatedAmount - transferAmt);
      toB.allocatedAmount = roundMoney(toB.allocatedAmount + transferAmt);

      fromB.modificationHistory.push({
        modifiedBy: req.user._id,
        modifiedByName: req.user.name,
        previousAmount: prevFrom,
        newAmount: fromB.allocatedAmount,
        reason: `Transfer out to ${toB.department}: ${reason}`,
      });
      toB.modificationHistory.push({
        modifiedBy: req.user._id,
        modifiedByName: req.user.name,
        previousAmount: prevTo,
        newAmount: toB.allocatedAmount,
        reason: `Transfer in from ${fromB.department}: ${reason}`,
      });

      await fromB.save({ session });
      await toB.save({ session });
      return { fromBudget: fromB, toBudget: toB };
    });

    await recordAuditLog({
      req,
      action: "BUDGET_TRANSFERRED",
      entityType: "Budget",
      entityIdentifier: `${result.fromBudget.department} -> ${result.toBudget.department}`,
      changes: { amount: transferAmt, reason },
    });

    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  }
};

export const createCalendarEvent = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    if (!body.title || !body.date) {
      return res.status(400).json({ success: false, message: "Event title and date are required." });
    }
    const ev = await CalendarEvent.create({
      title: body.title,
      eventType: body.eventType || "Reminder",
      date: new Date(body.date),
      endDate: body.endDate ? new Date(body.endDate) : new Date(body.date),
      recurrence: body.recurrence || "none",
      description: body.description || "",
      status: body.status || "Scheduled",
      createdBy: req.user._id,
    });
    return res.status(201).json({ success: true, event: ev });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const updateCalendarEvent = async (req, res) => {
  try {
    const body = sanitizeObject(req.body || {});
    const ev = await CalendarEvent.findByIdAndUpdate(
      req.params.id,
      {
        ...(body.title ? { title: body.title } : {}),
        ...(body.date ? { date: new Date(body.date) } : {}),
        ...(body.eventType ? { eventType: body.eventType } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
      },
      { new: true }
    );
    if (!ev) return res.status(404).json({ success: false, message: "Calendar event not found." });
    return res.json({ success: true, event: ev });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const deleteCalendarEvent = async (req, res) => {
  try {
    await CalendarEvent.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: "Calendar event deleted." });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const markNotificationUnread = async (req, res) => {
  try {
    const notif = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: false, readAt: null },
      { new: true }
    );
    return res.json({ success: true, notification: notif });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: "Notification removed." });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

