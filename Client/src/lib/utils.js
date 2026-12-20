export { cn } from "cn";

export const roundMoney = (val) => {
  const num = Number(val || 0);
  if (Number.isNaN(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const offsetIsoDate = (days = 0) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

export const ROLE_LABELS = {
  super_admin: "Super Admin",
  procurement_manager: "Procurement Manager",
  procurement_officer: "Procurement Officer",
  department_manager: "Department Manager",
  department_head: "Department Head",
  inventory_manager: "Inventory Manager",
  approver: "Approver",
  viewer: "Viewer",
  employee: "Employee / Requester",
  finance_manager: "Finance Manager",
  admin: "Super Admin",
  user: "Employee / Requester",
};

export const normalizeRoleClient = (role) => {
  if (role === "admin") return "super_admin";
  if (role === "user") return "employee";
  if (role === "department_head" || role === "approver") return "department_manager";
  if (role === "procurement_officer" || role === "inventory_manager") return "procurement_manager";
  if (role === "viewer") return "employee";
  return role || "employee";
};

export const STATUS_STYLES = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Submitted: "bg-sky-50 text-sky-700 border-sky-200",
  "Under Review": "bg-amber-50 text-amber-700 border-amber-200",
  "Pending Approval": "bg-amber-50 text-amber-700 border-amber-200",
  "Under Verification": "bg-amber-50 text-amber-700 border-amber-200",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Converted to Purchase Order": "bg-teal-50 text-teal-700 border-teal-200",
  "Sent to Supplier": "bg-indigo-50 text-indigo-700 border-indigo-200",
  Acknowledged: "bg-blue-50 text-blue-700 border-blue-200",
  "Partially Received": "bg-cyan-50 text-cyan-700 border-cyan-200",
  "Fully Received": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Closed: "bg-slate-100 text-slate-700 border-slate-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
  Published: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Awarded: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Selected: "bg-emerald-50 text-emerald-700 border-emerald-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  inactive: "bg-slate-100 text-slate-600 border-slate-200",
  suspended: "bg-rose-50 text-rose-700 border-rose-200",
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending_verification: "bg-amber-50 text-amber-700 border-amber-200",
  documents_submitted: "bg-sky-50 text-sky-700 border-sky-200",
  Matched: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Tolerance Warning": "bg-amber-50 text-amber-700 border-amber-200",
  Mismatch: "bg-rose-50 text-rose-700 border-rose-200",
  "Not Run": "bg-slate-100 text-slate-600 border-slate-200",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Partially Paid": "bg-cyan-50 text-cyan-700 border-cyan-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Overdue: "bg-rose-50 text-rose-700 border-rose-200",
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Expiring Soon": "bg-amber-50 text-amber-700 border-amber-200",
  Expired: "bg-rose-50 text-rose-700 border-rose-200",
  Passed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Partial: "bg-amber-50 text-amber-700 border-amber-200",
  Failed: "bg-rose-50 text-rose-700 border-rose-200",
};

export const exportToCsv = (filename, rows) => {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((r) =>
      headers
        .map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`)
        .join(",")
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
