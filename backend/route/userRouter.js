import express from "express";
import {
  getUsers,
  addUser,
  getUser,
  updateUser,
  deleteUser,
  registerUser,
  loginUser,
  logoutUser,
  getProfile,
  updateProfile,
  getDepartments,
  createDepartment,
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  updateSupplierOnboarding,
  uploadSupplierDocument,
  getProducts,
  createProduct,
  updateProduct,
  recordStockMovement,
  getStockMovements,
  getRequisitions,
  createRequisition,
  updateRequisition,
  submitRequisition,
  decideRequisition,
  cancelRequisition,
  getRfqs,
  createRfq,
  updateRfqStatus,
  getQuotations,
  createQuotation,
  selectRfqQuotation,
  getPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  submitPurchaseOrder,
  decidePurchaseOrder,
  updatePurchaseOrderStatus,
  getGoodsReceipts,
  createGoodsReceipt,
  getInvoices,
  createInvoice,
  runThreeWayMatch,
  verifyInvoice,
  getPayments,
  recordPayment,
  getBudgets,
  createBudget,
  updateBudget,
  getContracts,
  createContract,
  updateContract,
  getApprovalRules,
  saveApprovalRule,
  deleteApprovalRule,
  getPendingApprovals,
  getNotifications,
  markNotificationRead,
  getAuditLogs,
  getOrganizationSettings,
  updateOrganizationSettings,
  getProcurementCalendar,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  getDashboardSummary,
  getProcurementReports,
  uploadProcurementFile,
  seedDemoProcurementData,
  globalSearch,
  deleteDraftRequisition,
  bulkRequisitionAction,
  verifySupplierDocument,
  addSupplierCommunication,
  deleteProduct,
  bulkImportProducts,
  transferBudget,
  markNotificationUnread,
  deleteNotification,
} from "../controller/userController.js";
import validateSchema from "../middleware/validateSchema.js";
import upload from "../middleware/upload.js";
import authMiddleWare from "../middleware/authMiddleWare.js";
import roleMiddleWare from "../middleware/roleMiddleWare.js";

const router = express.Router();

// Public Auth Routes
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/logout", logoutUser);

// Authenticated Profile Routes
router.get("/profile", authMiddleWare, getProfile);
router.put("/profile", authMiddleWare, updateProfile);

// Admin & Manager User Management Routes (strictly RBAC protected)
router.get(
  "/",
  authMiddleWare,
  roleMiddleWare("super_admin", "procurement_manager", "department_manager", "finance_manager"),
  getUsers
);
router.post(
  "/",
  authMiddleWare,
  roleMiddleWare("super_admin"),
  upload.single("file"),
  validateSchema,
  addUser
);
router.get("/:id", authMiddleWare, roleMiddleWare("super_admin"), getUser);
router.put("/:id", authMiddleWare, roleMiddleWare("super_admin"), updateUser);
router.delete("/:id", authMiddleWare, roleMiddleWare("super_admin"), deleteUser);

// Dedicated Procurement, Inventory, Finance & Governance Router
export const procurementRouter = express.Router();
procurementRouter.use(authMiddleWare);

// Dashboard, Global Search, Reports, Calendar, Notifications, Settings & Seed
procurementRouter.get("/search", globalSearch);
procurementRouter.get("/dashboard", getDashboardSummary);
procurementRouter.get(
  "/reports",
  roleMiddleWare("super_admin", "procurement_manager", "department_manager", "finance_manager"),
  getProcurementReports
);
procurementRouter.get("/calendar", getProcurementCalendar);
procurementRouter.post("/calendar", createCalendarEvent);
procurementRouter.patch("/calendar/:id", updateCalendarEvent);
procurementRouter.delete("/calendar/:id", deleteCalendarEvent);
procurementRouter.get("/notifications", getNotifications);
procurementRouter.patch("/notifications/:id/read", markNotificationRead);
procurementRouter.patch("/notifications/:id/unread", markNotificationUnread);
procurementRouter.delete("/notifications/:id", deleteNotification);
procurementRouter.post("/upload", upload.single("file"), uploadProcurementFile);
procurementRouter.post("/seed-demo", roleMiddleWare("super_admin"), seedDemoProcurementData);

// Departments & Organization Settings
procurementRouter.get("/departments", getDepartments);
procurementRouter.post("/departments", roleMiddleWare("super_admin"), createDepartment);
procurementRouter.get("/settings", getOrganizationSettings);
procurementRouter.put(
  "/settings",
  roleMiddleWare("super_admin", "finance_manager"),
  updateOrganizationSettings
);

// Audit Logs (immutable read-only for Super Admin & Finance Manager)
procurementRouter.get(
  "/audit-logs",
  roleMiddleWare("super_admin", "finance_manager"),
  getAuditLogs
);

// Approval Matrix & Pending Approvals
procurementRouter.get("/approval-rules", getApprovalRules);
procurementRouter.post("/approval-rules", roleMiddleWare("super_admin"), saveApprovalRule);
procurementRouter.delete("/approval-rules/:id", roleMiddleWare("super_admin"), deleteApprovalRule);
procurementRouter.get("/approvals/pending", getPendingApprovals);

// Suppliers & Onboarding
procurementRouter.get("/suppliers", getSuppliers);
procurementRouter.get("/suppliers/:id", getSupplierById);
procurementRouter.post(
  "/suppliers",
  roleMiddleWare("super_admin", "procurement_manager"),
  createSupplier
);
procurementRouter.put(
  "/suppliers/:id",
  roleMiddleWare("super_admin", "procurement_manager"),
  updateSupplier
);
procurementRouter.patch(
  "/suppliers/:id/onboarding",
  roleMiddleWare("super_admin", "procurement_manager", "finance_manager"),
  updateSupplierOnboarding
);
procurementRouter.post(
  "/suppliers/:id/documents",
  roleMiddleWare("super_admin", "procurement_manager"),
  upload.single("file"),
  uploadSupplierDocument
);
procurementRouter.patch(
  "/suppliers/:id/documents/:docId",
  roleMiddleWare("super_admin", "procurement_manager", "finance_manager"),
  verifySupplierDocument
);
procurementRouter.post(
  "/suppliers/:id/communications",
  roleMiddleWare("super_admin", "procurement_manager", "finance_manager"),
  addSupplierCommunication
);

// Products & Stock
procurementRouter.get("/products", getProducts);
procurementRouter.post(
  "/products",
  roleMiddleWare("super_admin", "procurement_manager"),
  createProduct
);
procurementRouter.post(
  "/products/bulk-import",
  roleMiddleWare("super_admin", "procurement_manager"),
  bulkImportProducts
);
procurementRouter.put(
  "/products/:id",
  roleMiddleWare("super_admin", "procurement_manager"),
  updateProduct
);
procurementRouter.delete(
  "/products/:id",
  roleMiddleWare("super_admin", "procurement_manager"),
  deleteProduct
);
procurementRouter.post(
  "/products/:id/stock-movement",
  roleMiddleWare("super_admin", "procurement_manager"),
  recordStockMovement
);
procurementRouter.get("/stock-movements", getStockMovements);

// Purchase Requisitions
procurementRouter.get("/requisitions", getRequisitions);
procurementRouter.post("/requisitions", createRequisition);
procurementRouter.post("/requisitions/bulk", bulkRequisitionAction);
procurementRouter.put("/requisitions/:id", updateRequisition);
procurementRouter.delete("/requisitions/:id", deleteDraftRequisition);
procurementRouter.post("/requisitions/:id/submit", submitRequisition);
procurementRouter.post(
  "/requisitions/:id/decision",
  roleMiddleWare("super_admin", "department_manager", "procurement_manager", "finance_manager"),
  decideRequisition
);
procurementRouter.post("/requisitions/:id/cancel", cancelRequisition);

// RFQs & Quotations
procurementRouter.get("/rfqs", getRfqs);
procurementRouter.post(
  "/rfqs",
  roleMiddleWare("super_admin", "procurement_manager"),
  createRfq
);
procurementRouter.patch(
  "/rfqs/:id/status",
  roleMiddleWare("super_admin", "procurement_manager"),
  updateRfqStatus
);
procurementRouter.post(
  "/rfqs/:id/select-quotation",
  roleMiddleWare("super_admin", "procurement_manager"),
  selectRfqQuotation
);
procurementRouter.get("/quotations", getQuotations);
procurementRouter.post(
  "/quotations",
  roleMiddleWare("super_admin", "procurement_manager"),
  createQuotation
);

// Purchase Orders
procurementRouter.get("/purchase-orders", getPurchaseOrders);
procurementRouter.get("/purchase-orders/:id", getPurchaseOrderById);
procurementRouter.post(
  "/purchase-orders",
  roleMiddleWare("super_admin", "procurement_manager"),
  createPurchaseOrder
);
procurementRouter.put(
  "/purchase-orders/:id",
  roleMiddleWare("super_admin", "procurement_manager"),
  updatePurchaseOrder
);
procurementRouter.post(
  "/purchase-orders/:id/submit",
  roleMiddleWare("super_admin", "procurement_manager"),
  submitPurchaseOrder
);
procurementRouter.post(
  "/purchase-orders/:id/decision",
  roleMiddleWare("super_admin", "department_manager", "procurement_manager", "finance_manager"),
  decidePurchaseOrder
);
procurementRouter.patch(
  "/purchase-orders/:id/status",
  roleMiddleWare("super_admin", "procurement_manager"),
  updatePurchaseOrderStatus
);

// Goods Receipts
procurementRouter.get("/goods-receipts", getGoodsReceipts);
procurementRouter.post(
  "/goods-receipts",
  roleMiddleWare("super_admin", "procurement_manager"),
  createGoodsReceipt
);

// Invoices & Three-Way Matching
procurementRouter.get(
  "/invoices",
  roleMiddleWare("super_admin", "finance_manager", "procurement_manager", "department_manager"),
  getInvoices
);
procurementRouter.post(
  "/invoices",
  roleMiddleWare("super_admin", "finance_manager", "procurement_manager"),
  createInvoice
);
procurementRouter.post(
  "/invoices/:id/three-way-match",
  roleMiddleWare("super_admin", "finance_manager"),
  runThreeWayMatch
);
procurementRouter.post(
  "/invoices/:id/verify",
  roleMiddleWare("super_admin", "finance_manager"),
  verifyInvoice
);

// Payments
procurementRouter.get(
  "/payments",
  roleMiddleWare("super_admin", "finance_manager", "procurement_manager"),
  getPayments
);
procurementRouter.post(
  "/payments",
  roleMiddleWare("super_admin", "finance_manager"),
  recordPayment
);

// Budgets
procurementRouter.get("/budgets", getBudgets);
procurementRouter.post(
  "/budgets",
  roleMiddleWare("super_admin", "finance_manager"),
  createBudget
);
procurementRouter.post(
  "/budgets/transfer",
  roleMiddleWare("super_admin", "finance_manager"),
  transferBudget
);
procurementRouter.put(
  "/budgets/:id",
  roleMiddleWare("super_admin", "finance_manager"),
  updateBudget
);

// Contracts
procurementRouter.get("/contracts", getContracts);
procurementRouter.post(
  "/contracts",
  roleMiddleWare("super_admin", "procurement_manager", "finance_manager"),
  createContract
);
procurementRouter.put(
  "/contracts/:id",
  roleMiddleWare("super_admin", "procurement_manager", "finance_manager"),
  updateContract
);

export default router;
