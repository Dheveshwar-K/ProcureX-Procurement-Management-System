import mongoose from "mongoose";

// Precision helper to eliminate IEEE-754 floating-point drift on monetary values
export const roundMoney = (val) => {
  const num = Number(val || 0);
  if (Number.isNaN(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export const calculateLineTotals = ({
  quantity = 0,
  unitPrice = 0,
  discountPercent = 0,
  gstRate = 18,
  taxType = "CGST_SGST",
  priceInclusiveOfTax = false,
}) => {
  const qty = Number(quantity) || 0;
  const price = Number(unitPrice) || 0;
  const discPct = Math.min(Math.max(Number(discountPercent) || 0, 0), 100);
  const gst = Math.max(Number(gstRate) || 0, 0);

  const gross = roundMoney(qty * price);
  const discountAmount = roundMoney((gross * discPct) / 100);
  const afterDiscount = roundMoney(gross - discountAmount);

  let taxableAmount = afterDiscount;
  let taxAmount = 0;

  if (priceInclusiveOfTax && gst > 0) {
    taxableAmount = roundMoney(afterDiscount / (1 + gst / 100));
    taxAmount = roundMoney(afterDiscount - taxableAmount);
  } else {
    taxAmount = roundMoney((taxableAmount * gst) / 100);
  }

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (taxType === "IGST") {
    igstAmount = taxAmount;
  } else {
    cgstAmount = roundMoney(taxAmount / 2);
    sgstAmount = roundMoney(taxAmount - cgstAmount);
  }

  const lineTotal = roundMoney(taxableAmount + taxAmount);

  return {
    baseAmount: gross,
    discountAmount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    taxAmount,
    lineTotal,
  };
};

// Role normalization supporting existing FixFlow DB roles + enterprise aliases non-destructively
export const normalizeRole = (role) => {
  if (role === "admin") return "super_admin";
  if (role === "user") return "employee";
  if (role === "department_head") return "department_manager";
  if (role === "procurement_officer") return "procurement_manager";
  if (role === "inventory_manager") return "procurement_manager";
  if (role === "approver") return "department_manager";
  if (role === "viewer") return "employee";
  return role || "employee";
};

// 1. User Schema (preserves existing users collection non-destructively)
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    employeeId: { type: String, default: "", trim: true },
    department: { type: String, required: true, trim: true },
    age: { type: Number, min: 18, max: 100, default: 25 },
    phone: { type: String, default: "", trim: true },
    designation: { type: String, default: "Staff", trim: true },
    reportingManager: { type: String, default: "", trim: true },
    imageUrl: { type: String, default: "" },
    imagePublicId: { type: String, default: "" },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: [
        "super_admin",
        "procurement_manager",
        "procurement_officer",
        "department_manager",
        "department_head",
        "inventory_manager",
        "approver",
        "viewer",
        "employee",
        "finance_manager",
        "admin",
        "user",
      ],
      default: "employee",
    },
    isActive: { type: Boolean, default: true },
    language: { type: String, default: "en-IN" },
    theme: { type: String, enum: ["light", "dark", "system"], default: "light" },
    twoFactorEnabled: { type: Boolean, default: false },
    notificationPreferences: {
      emailAlerts: { type: Boolean, default: true },
      approvalAlerts: { type: Boolean, default: true },
      inventoryAlerts: { type: Boolean, default: true },
      budgetAlerts: { type: Boolean, default: true },
      contractAlerts: { type: Boolean, default: true },
    },
    lastLoginAt: { type: Date },
    loginHistory: [
      {
        timestamp: { type: Date, default: Date.now },
        ipAddress: { type: String, default: "" },
        userAgent: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);

// 2. Department Schema
const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    costCenter: { type: String, default: "", trim: true },
    head: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    description: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// 3. Supplier Schema
const supplierSchema = new mongoose.Schema(
  {
    supplierCode: { type: String, required: true, unique: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    website: { type: String, default: "", trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    country: { type: String, default: "India", trim: true },
    pincode: { type: String, default: "", trim: true },
    gstin: { type: String, default: "", uppercase: true, trim: true },
    pan: { type: String, default: "", uppercase: true, trim: true },
    businessRegNumber: { type: String, default: "", trim: true },
    category: { type: String, required: true, trim: true },
    paymentTerms: { type: String, default: "Net 30", trim: true },
    isPreferred: { type: Boolean, default: false },
    riskLevel: { type: String, enum: ["low", "medium", "high"], default: "low" },
    riskNotes: { type: String, default: "" },
    contacts: [
      {
        name: String,
        role: String,
        email: String,
        phone: String,
        isPrimary: { type: Boolean, default: false },
      },
    ],
    communicationHistory: [
      {
        date: { type: Date, default: Date.now },
        channel: { type: String, default: "Email" },
        summary: String,
        loggedByName: String,
      },
    ],
    bankDetails: {
      accountHolderName: { type: String, default: "", trim: true },
      accountNumber: { type: String, default: "", trim: true },
      ifscCode: { type: String, default: "", uppercase: true, trim: true },
      bankName: { type: String, default: "", trim: true },
      verified: { type: Boolean, default: false },
    },
    registrationDate: { type: Date, default: Date.now },
    onboardingStatus: {
      type: String,
      enum: ["pending_verification", "documents_submitted", "verified", "rejected"],
      default: "pending_verification",
    },
    status: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "inactive",
    },
    performance: {
      onTimeDeliveryRate: { type: Number, default: 100, min: 0, max: 100 },
      qualityScore: { type: Number, default: 4.5, min: 0, max: 5 },
      rejectionRate: { type: Number, default: 0, min: 0, max: 100 },
      avgDeliveryDays: { type: Number, default: 5, min: 0 },
      priceCompetitiveness: { type: Number, default: 4.0, min: 0, max: 5 },
      overallRating: { type: Number, default: 4.3, min: 0, max: 5 },
      totalDeliveries: { type: Number, default: 0 },
      onTimeDeliveries: { type: Number, default: 0 },
      totalInspectedUnits: { type: Number, default: 0 },
      totalRejectedUnits: { type: Number, default: 0 },
    },
    verificationNotes: { type: String, default: "" },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// 4. SupplierDocument Schema
const supplierDocumentSchema = new mongoose.Schema(
  {
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    documentType: {
      type: String,
      enum: [
        "GST_CERTIFICATE",
        "PAN_CARD",
        "CANCELLED_CHEQUE",
        "INCORPORATION_CERT",
        "MSME_CERT",
        "ISO_CERT",
        "CONTRACT_DOC",
        "COMPLIANCE_DECLARATION",
        "OTHER",
      ],
      required: true,
    },
    fileName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    publicId: { type: String, default: "" },
    mimeType: { type: String, default: "" },
    fileSize: { type: Number, default: 0 },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    notes: { type: String, default: "" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 5. ProductCategory Schema
const productCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: "", trim: true },
    defaultGstRate: { type: Number, default: 18, min: 0, max: 28 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// 6. Product Schema
const productSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    categoryRef: { type: mongoose.Schema.Types.ObjectId, ref: "ProductCategory", default: null },
    manufacturer: { type: String, default: "", trim: true },
    preferredSupplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
    description: { type: String, default: "", trim: true },
    specifications: { type: String, default: "", trim: true },
    unitOfMeasure: { type: String, required: true, default: "Units", trim: true },
    estimatedUnitPrice: { type: Number, required: true, min: 0 },
    defaultGstRate: { type: Number, default: 18, min: 0, max: 28 },
    minStockLevel: { type: Number, default: 5, min: 0 },
    maxStockLevel: { type: Number, default: 500, min: 0 },
    reorderLevel: { type: Number, default: 10, min: 0 },
    availableStock: { type: Number, default: 0, min: 0 },
    warehouseLocation: { type: String, default: "Main Warehouse - Bay A", trim: true },
    barcode: { type: String, default: "", trim: true },
    imageUrl: { type: String, default: "" },
    priceHistory: [
      {
        price: Number,
        changedByName: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 7. StockMovement Schema
const stockMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    movementType: {
      type: String,
      enum: ["received", "issued", "adjustment"],
      required: true,
    },
    quantity: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    referenceType: { type: String, default: "Manual" },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    referenceNumber: { type: String, default: "" },
    reason: { type: String, default: "" },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 8. PurchaseRequisition & PurchaseRequisitionItem Schema
export const purchaseRequisitionItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    itemName: { type: String, required: true, trim: true },
    sku: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    unitOfMeasure: { type: String, default: "Units", trim: true },
    quantity: { type: Number, required: true, min: 1 },
    estimatedUnitPrice: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, default: 18, min: 0, max: 28 },
    estimatedTotal: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const purchaseRequisitionSchema = new mongoose.Schema(
  {
    requisitionNumber: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    department: { type: String, required: true, trim: true },
    costCenter: { type: String, default: "CC-100", trim: true },
    category: { type: String, default: "General", trim: true },
    preferredSupplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
    requiredDeliveryDate: { type: Date, required: true },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    justification: { type: String, required: true, trim: true },
    items: {
      type: [purchaseRequisitionItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Requisition must contain at least one item",
      },
    },
    estimatedTotal: { type: Number, required: true, min: 0 },
    attachments: [
      {
        fileName: String,
        fileUrl: String,
        publicId: String,
        mimeType: String,
        fileSize: Number,
      },
    ],
    status: {
      type: String,
      enum: [
        "Draft",
        "Submitted",
        "Under Review",
        "Pending Approval",
        "Approved",
        "Rejected",
        "Cancelled",
        "Converted to Purchase Order",
      ],
      default: "Draft",
    },
    approvalStepIndex: { type: Number, default: 0 },
    requiredApproverRoles: [{ type: String }],
    approvalHistory: [
      {
        approver: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        approverName: String,
        role: String,
        action: { type: String, enum: ["Submitted", "Reviewed", "Approved", "Rejected", "Cancelled"] },
        comments: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    rejectionReason: { type: String, default: "" },
    budgetChecked: { type: Boolean, default: false },
    budgetOverrideUsed: { type: Boolean, default: false },
    convertedPo: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseOrder", default: null },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// 9. RFQ Schema
const rfqSchema = new mongoose.Schema(
  {
    rfqNumber: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    requisition: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseRequisition", default: null },
    department: { type: String, required: true, trim: true },
    category: { type: String, default: "General", trim: true },
    description: { type: String, default: "" },
    submissionDeadline: { type: Date, required: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
        itemName: { type: String, required: true },
        sku: { type: String, default: "" },
        unitOfMeasure: { type: String, default: "Units" },
        quantity: { type: Number, required: true, min: 1 },
        specifications: { type: String, default: "" },
      },
    ],
    invitedSuppliers: [
      {
        supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
        invitedAt: { type: Date, default: Date.now },
        responseStatus: {
          type: String,
          enum: ["Invited", "Quoted", "Declined"],
          default: "Invited",
        },
      },
    ],
    status: {
      type: String,
      enum: ["Draft", "Published", "Closed", "Awarded", "Cancelled"],
      default: "Draft",
    },
    selectedQuotation: { type: mongoose.Schema.Types.ObjectId, ref: "Quotation", default: null },
    selectedSupplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
    selectionJustification: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// 10. Quotation Schema
const quotationSchema = new mongoose.Schema(
  {
    quotationNumber: { type: String, required: true, unique: true, trim: true },
    rfq: { type: mongoose.Schema.Types.ObjectId, ref: "RFQ", required: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
        itemName: { type: String, required: true },
        sku: { type: String, default: "" },
        unitOfMeasure: { type: String, default: "Units" },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        discountPercent: { type: Number, default: 0, min: 0, max: 100 },
        gstRate: { type: Number, default: 18, min: 0, max: 28 },
        taxableAmount: { type: Number, default: 0 },
        taxAmount: { type: Number, default: 0 },
        lineTotal: { type: Number, required: true, min: 0 },
        qualitySpecs: { type: String, default: "" },
      },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    gstTotal: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    deliveryDays: { type: Number, required: true, min: 1 },
    deliveryDate: { type: Date },
    paymentTerms: { type: String, default: "Net 30" },
    warranty: { type: String, default: "12 Months Standard" },
    qualityScore: { type: Number, default: 4, min: 1, max: 5 },
    notes: { type: String, default: "" },
    attachmentUrl: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Submitted", "Shortlisted", "Selected", "Rejected"],
      default: "Submitted",
    },
    selectionJustification: { type: String, default: "" },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 11. PurchaseOrder & PurchaseOrderItem Schema
export const purchaseOrderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    itemName: { type: String, required: true, trim: true },
    sku: { type: String, default: "", trim: true },
    unitOfMeasure: { type: String, default: "Units", trim: true },
    quantity: { type: Number, required: true, min: 1 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    acceptedQuantity: { type: Number, default: 0, min: 0 },
    rejectedQuantity: { type: Number, default: 0, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    gstRate: { type: Number, default: 18, min: 0, max: 28 },
    taxableAmount: { type: Number, default: 0 },
    cgstAmount: { type: Number, default: 0 },
    sgstAmount: { type: Number, default: 0 },
    igstAmount: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, unique: true, trim: true },
    requisition: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseRequisition", default: null },
    rfq: { type: mongoose.Schema.Types.ObjectId, ref: "RFQ", default: null },
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: "Quotation", default: null },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    department: { type: String, required: true, trim: true },
    category: { type: String, default: "General", trim: true },
    orderDate: { type: Date, default: Date.now },
    expectedDeliveryDate: { type: Date, required: true },
    deliveryAddress: { type: String, default: "ProcureX Central Warehouse" },
    billingAddress: { type: String, default: "ProcureX Corporate HQ, Finance Block" },
    currency: { type: String, default: "INR" },
    paymentTerms: { type: String, default: "Net 30" },
    termsAndConditions: {
      type: String,
      default: "Standard enterprise warranty, 100% quality inspection at GRN, net payment upon 3-way match.",
    },
    taxType: { type: String, enum: ["CGST_SGST", "IGST"], default: "CGST_SGST" },
    priceInclusiveOfTax: { type: Boolean, default: false },
    items: {
      type: [purchaseOrderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Purchase order must contain at least one item",
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxableTotal: { type: Number, default: 0, min: 0 },
    cgstTotal: { type: Number, default: 0, min: 0 },
    sgstTotal: { type: Number, default: 0, min: 0 },
    igstTotal: { type: Number, default: 0, min: 0 },
    gstTotal: { type: Number, default: 0, min: 0 },
    shippingCharges: { type: Number, default: 0, min: 0 },
    tdsRate: { type: Number, default: 0, min: 0, max: 30 },
    tdsAmount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    versionNumber: { type: Number, default: 1 },
    emailDispatchedAt: { type: Date },
    status: {
      type: String,
      enum: [
        "Draft",
        "Pending Approval",
        "Approved",
        "Sent to Supplier",
        "Acknowledged",
        "Partially Received",
        "Fully Received",
        "Closed",
        "Cancelled",
      ],
      default: "Draft",
    },
    approvalStepIndex: { type: Number, default: 0 },
    requiredApproverRoles: [{ type: String }],
    approvalHistory: [
      {
        approver: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        approverName: String,
        role: String,
        action: String,
        comments: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    changeHistory: [
      {
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        changedByName: String,
        summary: String,
        version: Number,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    budgetCommitted: { type: Boolean, default: false },
    notes: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// 12. GoodsReceipt & GoodsReceiptItem Schema
export const goodsReceiptItemSchema = new mongoose.Schema(
  {
    poItemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    itemName: { type: String, required: true },
    orderedQuantity: { type: Number, required: true, min: 1 },
    previouslyReceivedQuantity: { type: Number, default: 0, min: 0 },
    receivedQuantity: { type: Number, required: true, min: 0 },
    acceptedQuantity: { type: Number, required: true, min: 0 },
    rejectedQuantity: { type: Number, default: 0, min: 0 },
    damagedQuantity: { type: Number, default: 0, min: 0 },
    remarks: { type: String, default: "" },
  },
  { _id: true }
);

const goodsReceiptSchema = new mongoose.Schema(
  {
    grnNumber: { type: String, required: true, unique: true, trim: true },
    purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseOrder", required: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    receivedDate: { type: Date, default: Date.now },
    deliveryNoteNumber: { type: String, default: "", trim: true },
    inspectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    inspectionNotes: { type: String, default: "" },
    inspectionStatus: {
      type: String,
      enum: ["Passed", "Partial", "Failed"],
      default: "Passed",
    },
    items: {
      type: [goodsReceiptItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "GRN must contain at least one item",
      },
    },
    attachmentUrl: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 13. SupplierInvoice Schema
const supplierInvoiceSchema = new mongoose.Schema(
  {
    internalRef: { type: String, required: true, unique: true, trim: true },
    invoiceNumber: { type: String, required: true, uppercase: true, trim: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseOrder", required: true },
    goodsReceipt: { type: mongoose.Schema.Types.ObjectId, ref: "GoodsReceipt", default: null },
    invoiceDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    taxType: { type: String, enum: ["CGST_SGST", "IGST"], default: "CGST_SGST" },
    items: [
      {
        itemName: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        discountPercent: { type: Number, default: 0 },
        gstRate: { type: Number, default: 18 },
        taxableAmount: { type: Number, default: 0 },
        taxAmount: { type: Number, default: 0 },
        lineTotal: { type: Number, required: true, min: 0 },
      },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    cgstTotal: { type: Number, default: 0, min: 0 },
    sgstTotal: { type: Number, default: 0, min: 0 },
    igstTotal: { type: Number, default: 0, min: 0 },
    gstTotal: { type: Number, default: 0, min: 0 },
    tdsRate: { type: Number, default: 0, min: 0 },
    tdsAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    outstandingAmount: { type: Number, required: true, min: 0 },
    threeWayMatch: {
      status: {
        type: String,
        enum: ["Not Run", "Matched", "Tolerance Warning", "Mismatch"],
        default: "Not Run",
      },
      poTotal: { type: Number, default: 0 },
      grnAcceptedValue: { type: Number, default: 0 },
      invoiceTotal: { type: Number, default: 0 },
      quantityDiscrepancy: { type: Number, default: 0 },
      priceDiscrepancy: { type: Number, default: 0 },
      taxDiscrepancy: { type: Number, default: 0 },
      notes: { type: String, default: "" },
      matchedAt: { type: Date },
      matchedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    status: {
      type: String,
      enum: [
        "Pending",
        "Under Verification",
        "Approved",
        "Partially Paid",
        "Paid",
        "Rejected",
        "Overdue",
      ],
      default: "Pending",
    },
    rejectionReason: { type: String, default: "" },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date },
    attachmentUrl: { type: String, default: "" },
    budgetRecorded: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);
supplierInvoiceSchema.index({ supplier: 1, invoiceNumber: 1 }, { unique: true });

// 14. Payment Schema
const paymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true, trim: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: "SupplierInvoice", required: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseOrder", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    paymentDate: { type: Date, default: Date.now },
    paymentMethod: {
      type: String,
      enum: ["NEFT", "RTGS", "IMPS", "Cheque", "Wire Transfer", "UPI Corporate"],
      default: "NEFT",
    },
    referenceNumber: { type: String, required: true, trim: true },
    notes: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Recorded", "Cleared", "Voided"],
      default: "Recorded",
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

// 15. Budget Schema
const budgetSchema = new mongoose.Schema(
  {
    budgetCode: { type: String, default: "", trim: true },
    budgetName: { type: String, default: "", trim: true },
    department: { type: String, required: true, trim: true },
    costCenter: { type: String, default: "CC-100", trim: true },
    financialPeriod: { type: String, required: true, default: "FY2026-27", trim: true },
    allocatedAmount: { type: Number, required: true, min: 0 },
    committedAmount: { type: Number, default: 0, min: 0 },
    actualSpent: { type: Number, default: 0, min: 0 },
    warningThresholdPercent: { type: Number, default: 80, min: 1, max: 100 },
    allowOverrideRoles: {
      type: [String],
      default: ["super_admin", "finance_manager"],
    },
    approvalStatus: {
      type: String,
      enum: ["Pending", "Approved", "Frozen"],
      default: "Approved",
    },
    budgetOwner: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    status: {
      type: String,
      enum: ["Active", "Frozen", "Closed"],
      default: "Active",
    },
    modificationHistory: [
      {
        modifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        modifiedByName: String,
        previousAmount: Number,
        newAmount: Number,
        reason: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
budgetSchema.index({ department: 1, financialPeriod: 1 }, { unique: true });
budgetSchema.virtual("availableAmount").get(function () {
  return roundMoney(this.allocatedAmount - this.committedAmount - this.actualSpent);
});
budgetSchema.virtual("utilizationPercent").get(function () {
  if (!this.allocatedAmount || this.allocatedAmount <= 0) return 0;
  return roundMoney(((this.committedAmount + this.actualSpent) / this.allocatedAmount) * 100);
});

// 16. Contract Schema
const contractSchema = new mongoose.Schema(
  {
    contractNumber: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    department: { type: String, default: "All Departments", trim: true },
    startDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true },
    renewalDate: { type: Date },
    contractValue: { type: Number, required: true, min: 0 },
    paymentTerms: { type: String, default: "Net 30" },
    agreedPricingSummary: { type: String, default: "" },
    autoRenew: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["Draft", "Active", "Expiring Soon", "Expired", "Renewed", "Terminated"],
      default: "Active",
    },
    documentUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 17. ApprovalRule Schema
const approvalRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    requestType: {
      type: String,
      enum: ["Requisition", "PurchaseOrder"],
      required: true,
    },
    department: { type: String, default: "ALL", trim: true },
    category: { type: String, default: "ALL", trim: true },
    minAmount: { type: Number, default: 0, min: 0 },
    maxAmount: { type: Number, default: 999999999, min: 0 },
    approverRoles: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one approver role is required",
      },
    },
    preventSelfApproval: { type: Boolean, default: true },
    priorityOrder: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// 18. Notification Schema
const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    recipientRole: { type: String, default: "" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: [
        "Requisition",
        "Approval",
        "PurchaseOrder",
        "RFQ",
        "Supplier",
        "Delivery",
        "Inventory",
        "Invoice",
        "Budget",
        "Contract",
        "AI",
        "System",
      ],
      default: "System",
    },
    entityType: { type: String, default: "" },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    linkPath: { type: String, default: "/" },
    severity: {
      type: String,
      enum: ["info", "warning", "urgent", "success"],
      default: "info",
    },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true }
);

// 19. AuditLog Schema
const auditLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    userName: { type: String, default: "System" },
    userEmail: { type: String, default: "" },
    userRole: { type: String, default: "" },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: "" },
    entityIdentifier: { type: String, default: "" },
    changes: { type: mongoose.Schema.Types.Mixed, default: {} },
    result: { type: String, enum: ["SUCCESS", "FAILURE", "DENIED"], default: "SUCCESS" },
    ipAddress: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// 20. OrganizationSettings Schema
const organizationSettingsSchema = new mongoose.Schema(
  {
    organizationName: { type: String, default: "ProcureX Enterprise" },
    tagline: { type: String, default: "Intelligent Procurement. Complete Control." },
    gstin: { type: String, default: "29AAACB1234F1Z5" },
    pan: { type: String, default: "AAACB1234F" },
    address: { type: String, default: "Enterprise Tech Park, Bengaluru, Karnataka 560001" },
    currency: { type: String, default: "INR" },
    defaultGstRate: { type: Number, default: 18 },
    gstSlabs: { type: [Number], default: [0, 5, 12, 18, 28] },
    defaultTdsRate: { type: Number, default: 0 },
    threeWayMatchTolerancePercent: { type: Number, default: 2 },
    budgetWarningPercent: { type: Number, default: 80 },
    defaultFinancialPeriod: { type: String, default: "FY2026-27" },
    allowSelfApproval: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// 21. CalendarEvent Schema (Scheduled deliveries, supplier meetings, reminders)
const calendarEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    eventType: {
      type: String,
      enum: [
        "Delivery",
        "Requisition Deadline",
        "Approval Deadline",
        "Supplier Meeting",
        "Contract Expiry",
        "Invoice Due",
        "Reminder",
      ],
      default: "Reminder",
    },
    date: { type: Date, required: true },
    endDate: { type: Date },
    recurrence: {
      type: String,
      enum: ["none", "weekly", "monthly", "quarterly"],
      default: "none",
    },
    description: { type: String, default: "" },
    linkedEntityType: { type: String, default: "" },
    linkedEntityId: { type: String, default: "" },
    status: { type: String, default: "Scheduled" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);
export const Department =
  mongoose.models.Department || mongoose.model("Department", departmentSchema);
export const Supplier =
  mongoose.models.Supplier || mongoose.model("Supplier", supplierSchema);
export const SupplierDocument =
  mongoose.models.SupplierDocument ||
  mongoose.model("SupplierDocument", supplierDocumentSchema);
export const ProductCategory =
  mongoose.models.ProductCategory ||
  mongoose.model("ProductCategory", productCategorySchema);
export const Product =
  mongoose.models.Product || mongoose.model("Product", productSchema);
export const StockMovement =
  mongoose.models.StockMovement || mongoose.model("StockMovement", stockMovementSchema);
export const PurchaseRequisition =
  mongoose.models.PurchaseRequisition ||
  mongoose.model("PurchaseRequisition", purchaseRequisitionSchema);
export const RFQ = mongoose.models.RFQ || mongoose.model("RFQ", rfqSchema);
export const Quotation =
  mongoose.models.Quotation || mongoose.model("Quotation", quotationSchema);
export const PurchaseOrder =
  mongoose.models.PurchaseOrder || mongoose.model("PurchaseOrder", purchaseOrderSchema);
export const GoodsReceipt =
  mongoose.models.GoodsReceipt || mongoose.model("GoodsReceipt", goodsReceiptSchema);
export const SupplierInvoice =
  mongoose.models.SupplierInvoice ||
  mongoose.model("SupplierInvoice", supplierInvoiceSchema);
export const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
export const Budget =
  mongoose.models.Budget || mongoose.model("Budget", budgetSchema);
export const Contract =
  mongoose.models.Contract || mongoose.model("Contract", contractSchema);
export const ApprovalRule =
  mongoose.models.ApprovalRule || mongoose.model("ApprovalRule", approvalRuleSchema);
export const Notification =
  mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
export const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
export const OrganizationSettings =
  mongoose.models.OrganizationSettings ||
  mongoose.model("OrganizationSettings", organizationSettingsSchema);
export const CalendarEvent =
  mongoose.models.CalendarEvent || mongoose.model("CalendarEvent", calendarEventSchema);

export default User;
