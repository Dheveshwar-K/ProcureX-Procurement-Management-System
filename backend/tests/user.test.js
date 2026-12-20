import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

import request from "supertest";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import app from "../app.js";
import connectDB from "../config/db.js";
import User, {
  Supplier,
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
  AuditLog,
  Notification,
  CalendarEvent,
} from "../model/user.js";

const runTag = `pxtest_${Date.now()}`;
const createdIds = {
  users: [],
  suppliers: [],
  products: [],
  requisitions: [],
  rfqs: [],
  quotations: [],
  pos: [],
  grns: [],
  invoices: [],
  payments: [],
  budgets: [],
  calendarEvents: [],
};

const empAgent = request.agent(app);
const adminAgent = request.agent(app);

beforeAll(async () => {
  await connectDB();

  // Create isolated test Super Admin (never modifying existing users)
  const adminPasswordHash = await bcrypt.hash("AdminPass@123", 10);
  const adminUser = await User.create({
    name: "Test Super Admin",
    email: `${runTag}_admin@procurex.test`,
    department: "Procurement",
    age: 34,
    password: adminPasswordHash,
    role: "super_admin",
    isActive: true,
  });
  createdIds.users.push(adminUser._id);

  const loginRes = await adminAgent.post("/api/users/login").send({
    email: adminUser.email,
    password: "AdminPass@123",
  });
  console.log("ADMIN LOGIN STATUS:", loginRes.statusCode);
console.log("ADMIN LOGIN RESPONSE:", loginRes.body);

expect(loginRes.statusCode).toBe(200);
}, 30000);

afterAll(async () => {
  // Non-destructive cleanup of ONLY records created during this test run
  await Payment.deleteMany({ _id: { $in: createdIds.payments } });
  await SupplierInvoice.deleteMany({ _id: { $in: createdIds.invoices } });
  await GoodsReceipt.deleteMany({ _id: { $in: createdIds.grns } });
  await PurchaseOrder.deleteMany({ _id: { $in: createdIds.pos } });
  await Quotation.deleteMany({ _id: { $in: createdIds.quotations } });
  await RFQ.deleteMany({ _id: { $in: createdIds.rfqs } });
  await PurchaseRequisition.deleteMany({ _id: { $in: createdIds.requisitions } });
  await StockMovement.deleteMany({ product: { $in: createdIds.products } });
  await Product.deleteMany({ _id: { $in: createdIds.products } });
  await Budget.deleteMany({ _id: { $in: createdIds.budgets } });
  await CalendarEvent.deleteMany({ _id: { $in: createdIds.calendarEvents } });
  await Supplier.deleteMany({ _id: { $in: createdIds.suppliers } });
  await AuditLog.deleteMany({ user: { $in: createdIds.users } });
  await Notification.deleteMany({ recipient: { $in: createdIds.users } });
  await User.deleteMany({ _id: { $in: createdIds.users } });

  await mongoose.disconnect();
}, 30000);

describe("ProcureX Enterprise Procurement API Suite", () => {
  let empUserId;
  let supplierId;
  let productId;
  let prId;
  let rfqId;
  let quotationId;
  let poId;
  let poItemId;
  let invoiceId;
  let invoiceTotal;

  test("1. Health check & unauthenticated access protection", async () => {
    const health = await request(app).get("/health");
    expect(health.statusCode).toBe(200);
    expect(health.body.status).toBe("ok");

    const unauthDash = await request(app).get("/api/procurement/dashboard");
    expect(unauthDash.statusCode).toBe(401);

    const unauthUsers = await request(app).get("/api/users");
    expect(unauthUsers.statusCode).toBe(401);
  });

  test("2. Public registration enforces least-privilege employee role & RBAC blocks restricted endpoints", async () => {
    const regRes = await empAgent.post("/api/users/register").send({
      name: "Test Employee",
      email: `${runTag}_emp@procurex.test`,
      department: "Operations",
      age: 26,
      password: "EmpPass@123",
      role: "super_admin", // Attempted privilege escalation must be ignored
    });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.body.user.role).toBe("employee");
    empUserId = regRes.body.user._id;
    createdIds.users.push(empUserId);

    const empLogin = await empAgent.post("/api/users/login").send({
      email: `${runTag}_emp@procurex.test`,
      password: "EmpPass@123",
    });
    expect(empLogin.statusCode).toBe(200);

    // Employee blocked from creating suppliers or viewing audit logs
    const forbiddenSup = await empAgent.post("/api/procurement/suppliers").send({
      companyName: "Blocked Vendor",
      contactPerson: "X",
      email: "x@y.com",
      phone: "9999999999",
      address: "Addr",
      category: "IT Hardware",
    });
    expect(forbiddenSup.statusCode).toBe(403);

    const forbiddenAudit = await empAgent.get("/api/procurement/audit-logs");
    expect(forbiddenAudit.statusCode).toBe(403);
  }, 20000);

  test("3. Supplier onboarding blocks unverified POs until verified & activated", async () => {
    const supRes = await adminAgent.post("/api/procurement/suppliers").send({
      companyName: `${runTag} Tech Systems`,
      contactPerson: "Kiran Rao",
      email: `${runTag}_vendor@tech.in`,
      phone: "9845011223",
      address: "100 Outer Ring Rd, Bengaluru",
      gstin: "29AABCT1234F1Z2",
      category: "IT Hardware",
      paymentTerms: "Net 30",
    });
    expect(supRes.statusCode).toBe(201);
    supplierId = supRes.body.supplier._id;
    createdIds.suppliers.push(supplierId);
    expect(supRes.body.supplier.status).toBe("inactive");

    // Attempt PO with unverified/inactive supplier -> must fail
    const blockedPo = await adminAgent.post("/api/procurement/purchase-orders").send({
      supplierId,
      department: "Operations",
      expectedDeliveryDate: new Date(Date.now() + 7 * 86400000),
      items: [{ itemName: "Server", quantity: 1, unitPrice: 10000, gstRate: 18 }],
    });
    expect(blockedPo.statusCode).toBe(400);

    // Verify & activate supplier
    const verifyRes = await adminAgent
      .patch(`/api/procurement/suppliers/${supplierId}/onboarding`)
      .send({
        onboardingStatus: "verified",
        status: "active",
        bankVerified: true,
      });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.supplier.status).toBe("active");
  }, 20000);

  test("4. Product creation & departmental budget allocation", async () => {
    const prodRes = await adminAgent.post("/api/procurement/products").send({
      sku: `${runTag.toUpperCase()}-SKU-1`,
      name: "Enterprise Rack Switch",
      category: "IT Hardware",
      unitOfMeasure: "Units",
      estimatedUnitPrice: 20000,
      defaultGstRate: 18,
      availableStock: 10,
      reorderLevel: 5,
    });
    expect(prodRes.statusCode).toBe(201);
    productId = prodRes.body.product._id;
    createdIds.products.push(productId);

    const budgetDept = `${runTag}_Dept`;
    const budRes = await adminAgent.post("/api/procurement/budgets").send({
      department: budgetDept,
      financialPeriod: "FY2026-27",
      allocatedAmount: 500000,
      warningThresholdPercent: 80,
    });
    expect(budRes.statusCode).toBe(201);
    createdIds.budgets.push(budRes.body.budget._id);
  }, 20000);

  test("5. Requisition lifecycle, separation of duties, RFQ & Quotation selection", async () => {
    // Employee creates and submits PR
    const prRes = await empAgent.post("/api/procurement/requisitions").send({
      title: `${runTag} Network Upgrade`,
      department: `${runTag}_Dept`,
      requiredDeliveryDate: new Date(Date.now() + 10 * 86400000),
      priority: "high",
      justification: "Core switch expansion",
      items: [
        {
          product: productId,
          itemName: "Enterprise Rack Switch",
          quantity: 2,
          estimatedUnitPrice: 20000,
          gstRate: 18,
        },
      ],
      submitImmediately: true,
    });
    expect(prRes.statusCode).toBe(201);
    prId = prRes.body.requisition._id;
    createdIds.requisitions.push(prId);
    expect(prRes.body.requisition.estimatedTotal).toBe(40000);

    // Employee cannot self-approve own PR (separation of duties)
    const selfPrApp = await empAgent.post(`/api/procurement/requisitions/${prId}/decision`).send({
      action: "Approved",
      comments: "Self approval attempt",
    });
    expect(selfPrApp.statusCode).toBe(403);

    // Super Admin approves PR (employee cannot self-approve)
    const appRes = await adminAgent.post(`/api/procurement/requisitions/${prId}/decision`).send({
      action: "Approved",
      comments: "Approved for sourcing",
    });
    expect(appRes.statusCode).toBe(200);
    expect(appRes.body.requisition.status).toBe("Approved");

    // RFQ & Quotation
    const rfqRes = await adminAgent.post("/api/procurement/rfqs").send({
      title: `${runTag} Switch RFQ`,
      requisitionId: prId,
      department: `${runTag}_Dept`,
      submissionDeadline: new Date(Date.now() + 5 * 86400000),
      supplierIds: [supplierId],
      items: [{ product: productId, itemName: "Enterprise Rack Switch", quantity: 2 }],
      publishImmediately: true,
    });
    expect(rfqRes.statusCode).toBe(201);
    rfqId = rfqRes.body.rfq._id;
    createdIds.rfqs.push(rfqId);

    const qRes = await adminAgent.post("/api/procurement/quotations").send({
      rfqId,
      supplierId,
      deliveryDays: 5,
      items: [
        {
          product: productId,
          itemName: "Enterprise Rack Switch",
          quantity: 2,
          unitPrice: 20000,
          discountPercent: 10,
          gstRate: 18,
        },
      ],
    });
    expect(qRes.statusCode).toBe(201);
    quotationId = qRes.body.quotation._id;
    createdIds.quotations.push(quotationId);

    // Awarding without justification fails
    const noJust = await adminAgent
      .post(`/api/procurement/rfqs/${rfqId}/select-quotation`)
      .send({ quotationId, justification: "" });
    expect(noJust.statusCode).toBe(400);

    const awardRes = await adminAgent
      .post(`/api/procurement/rfqs/${rfqId}/select-quotation`)
      .send({ quotationId, justification: "Best SLA and 10% volume discount" });
    expect(awardRes.statusCode).toBe(200);
  }, 20000);

  test("6. PO conversion, GST precision, GRN stock update, 3-Way Match, Invoice & Partial Payment", async () => {
    const poRes = await adminAgent.post("/api/procurement/purchase-orders").send({
      supplierId,
      requisitionId: prId,
      rfqId,
      quotationId,
      department: `${runTag}_Dept`,
      expectedDeliveryDate: new Date(Date.now() + 7 * 86400000),
      taxType: "CGST_SGST",
      submitForApproval: true,
      items: [
        {
          product: productId,
          itemName: "Enterprise Rack Switch",
          quantity: 2,
          unitPrice: 20000,
          discountPercent: 10,
          gstRate: 18,
        },
      ],
    });
    expect(poRes.statusCode).toBe(201);
    poId = poRes.body.purchaseOrder._id;
    poItemId = poRes.body.purchaseOrder.items[0]._id;
    createdIds.pos.push(poId);
    // 2 * 20000 = 40000; 10% disc = 36000; 18% GST = 6480; Grand total = 42480
    expect(poRes.body.purchaseOrder.grandTotal).toBe(42480);

    // Self-approval block on PO created by adminAgent -> creator cannot approve own PO
    const selfApprove = await adminAgent
      .post(`/api/procurement/purchase-orders/${poId}/decision`)
      .send({ action: "Approved" });
    expect(selfApprove.statusCode).toBe(403);

    // Create Department Manager, Procurement Manager, and Finance Manager to verify multi-tier RBAC & separation of duties
    const rolePassHash = await bcrypt.hash("RolePass@123", 10);
    const [deptUser, procUser, finUser] = await User.insertMany([
      {
        name: "Test Dept Manager",
        email: `${runTag}_dept@procurex.test`,
        department: `${runTag}_Dept`,
        age: 33,
        password: rolePassHash,
        role: "department_manager",
        isActive: true,
      },
      {
        name: "Test Procurement Manager",
        email: `${runTag}_proc@procurex.test`,
        department: "Procurement",
        age: 34,
        password: rolePassHash,
        role: "procurement_manager",
        isActive: true,
      },
      {
        name: "Test Finance Manager",
        email: `${runTag}_fin@procurex.test`,
        department: "Finance",
        age: 35,
        password: rolePassHash,
        role: "finance_manager",
        isActive: true,
      },
    ]);
    createdIds.users.push(deptUser._id, procUser._id, finUser._id);

    const deptAgent = request.agent(app);
    const procAgent = request.agent(app);
    const finAgent = request.agent(app);

    await Promise.all([
      deptAgent.post("/api/users/login").send({ email: deptUser.email, password: "RolePass@123" }),
      procAgent.post("/api/users/login").send({ email: procUser.email, password: "RolePass@123" }),
      finAgent.post("/api/users/login").send({ email: finUser.email, password: "RolePass@123" }),
    ]);

    // Step 1 PO Approval by Department Manager -> stays Pending Approval for Step 2
    const poAppStep1 = await deptAgent
      .post(`/api/procurement/purchase-orders/${poId}/decision`)
      .send({ action: "Approved", comments: "Dept budget confirmed" });
    expect(poAppStep1.statusCode).toBe(200);
    expect(poAppStep1.body.purchaseOrder.status).toBe("Pending Approval");

    // Step 2 PO Approval by Procurement Manager -> Approved & commits budget
    const poApp = await procAgent
      .post(`/api/procurement/purchase-orders/${poId}/decision`)
      .send({ action: "Approved", comments: "Procurement verified" });
    expect(poApp.statusCode).toBe(200);
    expect(poApp.body.purchaseOrder.status).toBe("Approved");

    // Issue PO to supplier
    const sendRes = await adminAgent
      .patch(`/api/procurement/purchase-orders/${poId}/status`)
      .send({ status: "Sent to Supplier" });
    expect(sendRes.statusCode).toBe(200);

    // Over-receipt GRN blocked (ordered 2, trying 3)
    const overGrn = await adminAgent.post("/api/procurement/goods-receipts").send({
      purchaseOrderId: poId,
      items: [{ poItemId, receivedQuantity: 3, acceptedQuantity: 3, rejectedQuantity: 0 }],
    });
    expect(overGrn.statusCode).toBe(400);

    // Valid GRN (2 accepted -> stock goes 10 -> 12)
    const grnRes = await adminAgent.post("/api/procurement/goods-receipts").send({
      purchaseOrderId: poId,
      deliveryNoteNumber: "DN-101",
      items: [{ poItemId, receivedQuantity: 2, acceptedQuantity: 2, rejectedQuantity: 0 }],
    });
    expect(grnRes.statusCode).toBe(201);
    createdIds.grns.push(grnRes.body.goodsReceipt._id);
    expect(grnRes.body.purchaseOrder.status).toBe("Fully Received");

    const updatedProd = await Product.findById(productId);
    expect(updatedProd.availableStock).toBe(12);

    // Invoice & duplicate prevention
    const invPayload = {
      invoiceNumber: `${runTag}-INV-1`,
      supplierId,
      purchaseOrderId: poId,
      goodsReceiptId: grnRes.body.goodsReceipt._id,
      dueDate: new Date(Date.now() + 15 * 86400000),
      items: [
        {
          itemName: "Enterprise Rack Switch",
          quantity: 2,
          unitPrice: 20000,
          discountPercent: 10,
          gstRate: 18,
        },
      ],
    };
    const invRes = await finAgent.post("/api/procurement/invoices").send(invPayload);
    expect(invRes.statusCode).toBe(201);
    invoiceId = invRes.body.invoice._id;
    invoiceTotal = invRes.body.invoice.totalAmount;
    createdIds.invoices.push(invoiceId);
    expect(invoiceTotal).toBe(42480);

    const dupInv = await finAgent.post("/api/procurement/invoices").send(invPayload);
    expect(dupInv.statusCode).toBe(409);

    // Three-way match & approval
    const matchRes = await finAgent.post(`/api/procurement/invoices/${invoiceId}/three-way-match`);
    expect(matchRes.statusCode).toBe(200);
    expect(matchRes.body.invoice.threeWayMatch.status).toBe("Matched");

    const verRes = await finAgent
      .post(`/api/procurement/invoices/${invoiceId}/verify`)
      .send({ action: "Approved" });
    expect(verRes.statusCode).toBe(200);
    expect(verRes.body.invoice.status).toBe("Approved");

    // Overpayment blocked
    const overPay = await finAgent.post("/api/procurement/payments").send({
      invoiceId,
      amount: 50000,
      paymentMethod: "NEFT",
      referenceNumber: "UTR-OVER",
    });
    expect(overPay.statusCode).toBe(400);

    // Partial payment then final payment
    const pay1 = await finAgent.post("/api/procurement/payments").send({
      invoiceId,
      amount: 20000,
      paymentMethod: "NEFT",
      referenceNumber: "UTR-001",
    });
    expect(pay1.statusCode).toBe(201);
    createdIds.payments.push(pay1.body.payment._id);
    expect(pay1.body.invoice.status).toBe("Partially Paid");
    expect(pay1.body.invoice.outstandingAmount).toBe(22480);

    const pay2 = await finAgent.post("/api/procurement/payments").send({
      invoiceId,
      amount: 22480,
      paymentMethod: "RTGS",
      referenceNumber: "UTR-002",
    });
    expect(pay2.statusCode).toBe(201);
    createdIds.payments.push(pay2.body.payment._id);
    expect(pay2.body.invoice.status).toBe("Paid");
    expect(pay2.body.invoice.outstandingAmount).toBe(0);
  }, 30000);

  test("7. Live Dashboard & Reports return real backend aggregations", async () => {
    const dash = await adminAgent.get("/api/procurement/dashboard");
    expect(dash.statusCode).toBe(200);
    expect(dash.body.kpis.totalPurchaseOrders).toBeGreaterThanOrEqual(1);

    const rep = await adminAgent.get("/api/procurement/reports");
    expect(rep.statusCode).toBe(200);
    expect(rep.body.summary.totalOrders).toBeGreaterThanOrEqual(1);
  }, 20000);

  test("8. Global search, draft PR deletion, PO amendment, budget transfer & calendar CRUD", async () => {
    // Global Search
    const searchRes = await adminAgent.get("/api/procurement/search?q=Enterprise");
    expect(searchRes.statusCode).toBe(200);
    expect(Array.isArray(searchRes.body.results)).toBe(true);
    expect(searchRes.body.results.length).toBeGreaterThanOrEqual(1);

    // Draft Requisition create & soft delete
    const draftPr = await empAgent.post("/api/procurement/requisitions").send({
      title: `${runTag} Draft Office Chairs`,
      department: `${runTag}_Dept`,
      costCenter: "CC-OPS-01",
      requiredDeliveryDate: new Date(Date.now() + 7 * 86400000),
      priority: "medium",
      justification: "Workstation ergonomics",
      items: [{ itemName: "Ergonomic Chair", quantity: 3, estimatedUnitPrice: 8000, gstRate: 18 }],
      submitImmediately: false,
    });
    expect(draftPr.statusCode).toBe(201);
    const draftPrId = draftPr.body.requisition._id;
    createdIds.requisitions.push(draftPrId);

    const delDraft = await empAgent.delete(`/api/procurement/requisitions/${draftPrId}`);
    expect(delDraft.statusCode).toBe(200);
    expect(delDraft.body.success).toBe(true);

    // Purchase Order creation & formal Order Amendment (version bump)
    const po2Res = await adminAgent.post("/api/procurement/purchase-orders").send({
      supplierId,
      department: `${runTag}_Dept`,
      expectedDeliveryDate: new Date(Date.now() + 14 * 86400000),
      paymentTerms: "Net 30",
      currency: "INR",
      shippingCharges: 500,
      items: [
        {
          product: productId,
          itemName: "Enterprise Rack Switch",
          quantity: 1,
          unitPrice: 20000,
          discountPercent: 0,
          gstRate: 18,
        },
      ],
    });
    expect(po2Res.statusCode).toBe(201);
    const po2Id = po2Res.body.purchaseOrder._id;
    createdIds.pos.push(po2Id);

    const amendRes = await adminAgent.put(`/api/procurement/purchase-orders/${po2Id}`).send({
      isAmendment: true,
      changeSummary: "Added shipping fee & extra unit",
      shippingCharges: 750,
      items: [
        {
          product: productId,
          itemName: "Enterprise Rack Switch",
          quantity: 2,
          unitPrice: 20000,
          discountPercent: 0,
          gstRate: 18,
        },
      ],
    });
    expect(amendRes.statusCode).toBe(200);
    expect(amendRes.body.purchaseOrder.versionNumber).toBe(2);
    expect(amendRes.body.purchaseOrder.grandTotal).toBe(47950);

    // Budget Transfer
    const bud2Res = await adminAgent.post("/api/procurement/budgets").send({
      department: `${runTag}_Dept2`,
      budgetCode: `BUD-${runTag}`,
      budgetName: "Secondary IT Reserve",
      costCenter: "CC-IT-02",
      financialPeriod: "FY2026-27",
      allocatedAmount: 100000,
    });
    expect(bud2Res.statusCode).toBe(201);
    const bud2Id = bud2Res.body.budget._id;
    createdIds.budgets.push(bud2Id);

    const xferRes = await adminAgent.post("/api/procurement/budgets/transfer").send({
      fromBudgetId: createdIds.budgets[0],
      toBudgetId: bud2Id,
      amount: 10000,
      reason: "Q2 reallocation",
    });

    console.log("BUDGET TRANSFER STATUS:", xferRes.statusCode);
    console.log("BUDGET TRANSFER RESPONSE:", xferRes.body);

    expect(xferRes.statusCode).toBe(200);
    expect(xferRes.body.fromBudget.allocatedAmount).toBe(490000);
    expect(xferRes.body.toBudget.allocatedAmount).toBe(110000);

    // Calendar Event CRUD
    const calCreate = await adminAgent.post("/api/procurement/calendar").send({
      title: `${runTag} Supplier QBR`,
      eventType: "Supplier Meeting",
      date: new Date(Date.now() + 3 * 86400000).toISOString(),
      description: "Quarterly supplier review",
    });
    expect(calCreate.statusCode).toBe(201);
    const evId = calCreate.body.event._id;
    createdIds.calendarEvents.push(evId);

    const calPatch = await adminAgent.patch(`/api/procurement/calendar/${evId}`).send({
      title: `${runTag} Supplier QBR Updated`,
    });
    expect(calPatch.statusCode).toBe(200);
    expect(calPatch.body.event.title).toContain("Updated");

    const calDel = await adminAgent.delete(`/api/procurement/calendar/${evId}`);
    expect(calDel.statusCode).toBe(200);
  }, 30000);
});
