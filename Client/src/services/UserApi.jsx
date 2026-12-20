import axios from "axios";
import API_BASE_URL from "./apiBaseUrl";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

const USERS_URL = "/api/users";
const PROC_URL = "/api/procurement";

// --- Auth & Profile ---
export const registerUser = async (payload) => {
  const { data } = await api.post(`${USERS_URL}/register`, payload);
  return data;
};

export const loginUser = async (payload) => {
  const { data } = await api.post(`${USERS_URL}/login`, payload);
  return data;
};

export const logoutUser = async () => {
  const { data } = await api.post(`${USERS_URL}/logout`);
  return data;
};

export const getProfile = async () => {
  const { data } = await api.get(`${USERS_URL}/profile`);
  return data;
};

export const updateProfile = async (payload) => {
  const { data } = await api.put(`${USERS_URL}/profile`, payload);
  return data;
};

// --- Users & Departments ---
export const getUsers = async (params = {}) => {
  const { data } = await api.get(USERS_URL, { params });
  return data;
};

export const addUser = async (payload) => {
  const { data } = await api.post(USERS_URL, payload);
  return data;
};

export const updateUser = async (id, payload) => {
  const { data } = await api.put(`${USERS_URL}/${id}`, payload);
  return data;
};

export const deleteUser = async (id) => {
  const { data } = await api.delete(`${USERS_URL}/${id}`);
  return data;
};

export const getDepartments = async () => {
  const { data } = await api.get(`${PROC_URL}/departments`);
  return data;
};

export const createDepartment = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/departments`, payload);
  return data;
};

// --- Dashboard, Reports, Calendar, Notifications, Settings & Seed ---
export const globalSearch = async (q) => {
  const { data } = await api.get(`${PROC_URL}/search`, { params: { q } });
  return data;
};

export const getDashboardSummary = async () => {
  const { data } = await api.get(`${PROC_URL}/dashboard`);
  return data;
};

export const getProcurementReports = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/reports`, { params });
  return data;
};

export const getProcurementCalendar = async () => {
  const { data } = await api.get(`${PROC_URL}/calendar`);
  return data;
};

export const createCalendarEvent = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/calendar`, payload);
  return data;
};

export const updateCalendarEvent = async (id, payload) => {
  const { data } = await api.patch(`${PROC_URL}/calendar/${id}`, payload);
  return data;
};

export const deleteCalendarEvent = async (id) => {
  const { data } = await api.delete(`${PROC_URL}/calendar/${id}`);
  return data;
};

export const getNotifications = async () => {
  const { data } = await api.get(`${PROC_URL}/notifications`);
  return data;
};

export const markNotificationRead = async (id = "all") => {
  const { data } = await api.patch(`${PROC_URL}/notifications/${id}/read`);
  return data;
};

export const markNotificationUnread = async (id) => {
  const { data } = await api.patch(`${PROC_URL}/notifications/${id}/unread`);
  return data;
};

export const deleteNotification = async (id) => {
  const { data } = await api.delete(`${PROC_URL}/notifications/${id}`);
  return data;
};

export const getAuditLogs = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/audit-logs`, { params });
  return data;
};

export const getOrganizationSettings = async () => {
  const { data } = await api.get(`${PROC_URL}/settings`);
  return data;
};

export const updateOrganizationSettings = async (payload) => {
  const { data } = await api.put(`${PROC_URL}/settings`, payload);
  return data;
};

export const uploadProcurementFile = async (file) => {
  const fd = new FormData();
  fd.append("file", file);
  const { data } = await api.post(`${PROC_URL}/upload`, fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const seedDemoProcurementData = async () => {
  const { data } = await api.post(`${PROC_URL}/seed-demo`);
  return data;
};

// --- Approval Matrix & Pending Approvals ---
export const getApprovalRules = async () => {
  const { data } = await api.get(`${PROC_URL}/approval-rules`);
  return data;
};

export const saveApprovalRule = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/approval-rules`, payload);
  return data;
};

export const deleteApprovalRule = async (id) => {
  const { data } = await api.delete(`${PROC_URL}/approval-rules/${id}`);
  return data;
};

export const getPendingApprovals = async () => {
  const { data } = await api.get(`${PROC_URL}/approvals/pending`);
  return data;
};

// --- Suppliers & Onboarding ---
export const getSuppliers = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/suppliers`, { params });
  return data;
};

export const getSupplierById = async (id) => {
  const { data } = await api.get(`${PROC_URL}/suppliers/${id}`);
  return data;
};

export const createSupplier = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/suppliers`, payload);
  return data;
};

export const updateSupplier = async (id, payload) => {
  const { data } = await api.put(`${PROC_URL}/suppliers/${id}`, payload);
  return data;
};

export const updateSupplierOnboarding = async (id, payload) => {
  const { data } = await api.patch(`${PROC_URL}/suppliers/${id}/onboarding`, payload);
  return data;
};

export const uploadSupplierDocument = async (id, formData) => {
  const { data } = await api.post(`${PROC_URL}/suppliers/${id}/documents`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const verifySupplierDocument = async (id, docId, payload) => {
  const { data } = await api.patch(`${PROC_URL}/suppliers/${id}/documents/${docId}`, payload);
  return data;
};

export const addSupplierCommunication = async (id, payload) => {
  const { data } = await api.post(`${PROC_URL}/suppliers/${id}/communications`, payload);
  return data;
};

// --- Products & Stock ---
export const getProducts = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/products`, { params });
  return data;
};

export const createProduct = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/products`, payload);
  return data;
};

export const bulkImportProducts = async (products) => {
  const { data } = await api.post(`${PROC_URL}/products/bulk-import`, { products });
  return data;
};

export const updateProduct = async (id, payload) => {
  const { data } = await api.put(`${PROC_URL}/products/${id}`, payload);
  return data;
};

export const deleteProduct = async (id) => {
  const { data } = await api.delete(`${PROC_URL}/products/${id}`);
  return data;
};

export const recordStockMovement = async (id, payload) => {
  const { data } = await api.post(`${PROC_URL}/products/${id}/stock-movement`, payload);
  return data;
};

export const getStockMovements = async () => {
  const { data } = await api.get(`${PROC_URL}/stock-movements`);
  return data;
};

// --- Purchase Requisitions ---
export const getRequisitions = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/requisitions`, { params });
  return data;
};

export const createRequisition = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/requisitions`, payload);
  return data;
};

export const bulkRequisitionAction = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/requisitions/bulk`, payload);
  return data;
};

export const updateRequisition = async (id, payload) => {
  const { data } = await api.put(`${PROC_URL}/requisitions/${id}`, payload);
  return data;
};

export const deleteDraftRequisition = async (id) => {
  const { data } = await api.delete(`${PROC_URL}/requisitions/${id}`);
  return data;
};

export const submitRequisition = async (id, payload = {}) => {
  const { data } = await api.post(`${PROC_URL}/requisitions/${id}/submit`, payload);
  return data;
};

export const decideRequisition = async (id, payload) => {
  const { data } = await api.post(`${PROC_URL}/requisitions/${id}/decision`, payload);
  return data;
};

export const cancelRequisition = async (id, payload = {}) => {
  const { data } = await api.post(`${PROC_URL}/requisitions/${id}/cancel`, payload);
  return data;
};

// --- RFQs & Quotations ---
export const getRfqs = async () => {
  const { data } = await api.get(`${PROC_URL}/rfqs`);
  return data;
};

export const createRfq = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/rfqs`, payload);
  return data;
};

export const updateRfqStatus = async (id, status) => {
  const { data } = await api.patch(`${PROC_URL}/rfqs/${id}/status`, { status });
  return data;
};

export const selectRfqQuotation = async (id, payload) => {
  const { data } = await api.post(`${PROC_URL}/rfqs/${id}/select-quotation`, payload);
  return data;
};

export const getQuotations = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/quotations`, { params });
  return data;
};

export const createQuotation = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/quotations`, payload);
  return data;
};

// --- Purchase Orders ---
export const getPurchaseOrders = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/purchase-orders`, { params });
  return data;
};

export const getPurchaseOrderById = async (id) => {
  const { data } = await api.get(`${PROC_URL}/purchase-orders/${id}`);
  return data;
};

export const createPurchaseOrder = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/purchase-orders`, payload);
  return data;
};

export const updatePurchaseOrder = async (id, payload) => {
  const { data } = await api.put(`${PROC_URL}/purchase-orders/${id}`, payload);
  return data;
};

export const submitPurchaseOrder = async (id) => {
  const { data } = await api.post(`${PROC_URL}/purchase-orders/${id}/submit`);
  return data;
};

export const decidePurchaseOrder = async (id, payload) => {
  const { data } = await api.post(`${PROC_URL}/purchase-orders/${id}/decision`, payload);
  return data;
};

export const updatePurchaseOrderStatus = async (id, payload) => {
  const { data } = await api.patch(`${PROC_URL}/purchase-orders/${id}/status`, payload);
  return data;
};

// --- Goods Receipts ---
export const getGoodsReceipts = async () => {
  const { data } = await api.get(`${PROC_URL}/goods-receipts`);
  return data;
};

export const createGoodsReceipt = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/goods-receipts`, payload);
  return data;
};

// --- Invoices & 3-Way Match ---
export const getInvoices = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/invoices`, { params });
  return data;
};

export const createInvoice = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/invoices`, payload);
  return data;
};

export const runThreeWayMatch = async (id) => {
  const { data } = await api.post(`${PROC_URL}/invoices/${id}/three-way-match`);
  return data;
};

export const verifyInvoice = async (id, payload) => {
  const { data } = await api.post(`${PROC_URL}/invoices/${id}/verify`, payload);
  return data;
};

// --- Payments ---
export const getPayments = async () => {
  const { data } = await api.get(`${PROC_URL}/payments`);
  return data;
};

export const recordPayment = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/payments`, payload);
  return data;
};

// --- Budgets ---
export const getBudgets = async (params = {}) => {
  const { data } = await api.get(`${PROC_URL}/budgets`, { params });
  return data;
};

export const createBudget = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/budgets`, payload);
  return data;
};

export const updateBudget = async (id, payload) => {
  const { data } = await api.put(`${PROC_URL}/budgets/${id}`, payload);
  return data;
};

export const transferBudget = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/budgets/transfer`, payload);
  return data;
};

// --- Contracts ---
export const getContracts = async () => {
  const { data } = await api.get(`${PROC_URL}/contracts`);
  return data;
};

export const createContract = async (payload) => {
  const { data } = await api.post(`${PROC_URL}/contracts`, payload);
  return data;
};

export const updateContract = async (id, payload) => {
  const { data } = await api.put(`${PROC_URL}/contracts/${id}`, payload);
  return data;
};

// --- Procurement AI ---
export const askProcurementAI = async (question, history = []) => {
  const { data } = await api.post("/api/ai/ask", { question, history });
  return data;
};
