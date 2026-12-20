import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getPendingApprovals,
  decideRequisition,
  decidePurchaseOrder,
  getApprovalRules,
  saveApprovalRule,
  deleteApprovalRule,
  getNotifications,
  markNotificationRead,
  markNotificationUnread,
  deleteNotification,
  updateProfile,
  getOrganizationSettings,
  updateOrganizationSettings,
  seedDemoProcurementData,
} from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  normalizeRoleClient,
  ROLE_LABELS,
} from "../lib/utils";
import { PageHeader, StatusBadge, ToastBanner } from "./ui/card";
import {
  CheckSquare,
  Bell,
  UserCircle,
  Settings as SettingsIcon,
  CheckCircle2,
  XCircle,
  Database,
  Trash2,
  Search,
  ExternalLink,
  ShieldCheck,
  MailOpen,
  Mail,
} from "lucide-react";

const ENTITY_ROUTE_MAP = {
  PurchaseRequisition: "/requisitions",
  PurchaseOrder: "/purchase-orders",
  Product: "/products",
  SupplierInvoice: "/invoices",
  Budget: "/budgets",
  Quotation: "/quotations",
  Supplier: "/suppliers",
};

const Settings = ({ user, onUserUpdated, onNotificationsChange, initialTab = "approvals" }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState(initialTab);
  const [pendingReqs, setPendingReqs] = useState([]);
  const [pendingPos, setPendingPos] = useState([]);
  const [rules, setRules] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notifSearch, setNotifSearch] = useState("");
  const [notifCategory, setNotifCategory] = useState("");
  const [notifReadFilter, setNotifReadFilter] = useState("all");
  const [orgSettings, setOrgSettings] = useState(null);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    employeeId: user?.employeeId || "",
    phone: user?.phone || "",
    designation: user?.designation || "",
    reportingManager: user?.reportingManager || "",
    language: user?.language || "en-IN",
    theme: user?.theme || "light",
    twoFactorEnabled: Boolean(user?.twoFactorEnabled),
    notificationPreferences: user?.notificationPreferences || {
      emailAlerts: true,
      approvalAlerts: true,
      inventoryAlerts: true,
      budgetAlerts: true,
      contractAlerts: true,
    },
    newPassword: "",
  });

  const [ruleForm, setRuleForm] = useState({
    name: "",
    requestType: "Requisition",
    minAmount: 0,
    maxAmount: 50000,
    approverRoles: ["department_manager"],
  });

  const role = normalizeRoleClient(user?.role);
  const isSuperAdmin = role === "super_admin";
  const canEditOrg = ["super_admin", "finance_manager"].includes(role);

  const loadTab = async () => {
    try {
      if (tab === "approvals") {
        const [appRes, ruleRes] = await Promise.all([getPendingApprovals(), getApprovalRules()]);
        setPendingReqs(appRes.requisitions || []);
        setPendingPos(appRes.purchaseOrders || []);
        setRules(ruleRes.rules || []);
      } else if (tab === "notifications") {
        const res = await getNotifications();
        setNotifications(res.notifications || []);
      } else if (tab === "settings") {
        const res = await getOrganizationSettings();
        setOrgSettings(res.settings);
      }
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load data." });
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (tab === "approvals") {
          const [appRes, ruleRes] = await Promise.all([getPendingApprovals(), getApprovalRules()]);
          if (!active) return;
          setPendingReqs(appRes.requisitions || []);
          setPendingPos(appRes.purchaseOrders || []);
          setRules(ruleRes.rules || []);
        } else if (tab === "notifications") {
          const res = await getNotifications();
          if (active) setNotifications(res.notifications || []);
        } else if (tab === "settings") {
          const res = await getOrganizationSettings();
          if (active) setOrgSettings(res.settings);
        }
      } catch (err) {
        if (active) setBanner({ type: "error", text: err.response?.data?.message || "Load failed." });
      }
    })();
    return () => {
      active = false;
    };
  }, [tab]);

  const handleReqDecision = async (id, action) => {
    let comments = "Approved via ProcureX Approval Workbench";
    if (action === "Rejected") {
      comments = window.prompt("Enter rejection reason (required):") || "";
      if (!comments.trim()) return;
    }
    try {
      await decideRequisition(id, { action, comments });
      setBanner({ type: "success", text: `Requisition ${action.toLowerCase()}.` });
      loadTab();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Approval action failed." });
    }
  };

  const handlePoDecision = async (id, action) => {
    let comments = "Approved PO";
    if (action === "Rejected") {
      comments = window.prompt("Enter PO rejection reason (required):") || "";
      if (!comments.trim()) return;
    }
    try {
      await decidePurchaseOrder(id, { action, comments });
      setBanner({ type: "success", text: `Purchase Order ${action.toLowerCase()}.` });
      loadTab();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "PO decision failed." });
    }
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    try {
      await saveApprovalRule(ruleForm);
      setRuleForm({
        name: "",
        requestType: "Requisition",
        minAmount: 0,
        maxAmount: 50000,
        approverRoles: ["department_manager"],
      });
      setBanner({ type: "success", text: "Approval matrix rule saved." });
      loadTab();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to save rule." });
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      const res = await updateProfile(profileForm);
      setBanner({ type: "success", text: "Profile, security, and preferences saved." });
      if (onUserUpdated && res.user) onUserUpdated(res.user);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Update failed." });
    }
  };

  const handleOrgSave = async (e) => {
    e.preventDefault();
    try {
      const res = await updateOrganizationSettings(orgSettings);
      setOrgSettings(res.settings);
      setBanner({ type: "success", text: "Organization & tax settings saved." });
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Settings update failed." });
    }
  };

  const filteredNotifs = notifications.filter((n) => {
    const matchSearch =
      !notifSearch ||
      n.title?.toLowerCase().includes(notifSearch.toLowerCase()) ||
      n.message?.toLowerCase().includes(notifSearch.toLowerCase());
    const matchCat = !notifCategory || n.category === notifCategory;
    const matchRead =
      notifReadFilter === "all" ||
      (notifReadFilter === "unread" && !n.isRead) ||
      (notifReadFilter === "read" && n.isRead);
    return matchSearch && matchCat && matchRead;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        icon={
          tab === "approvals"
            ? CheckSquare
            : tab === "notifications"
            ? Bell
            : tab === "profile"
            ? UserCircle
            : SettingsIcon
        }
        title={
          tab === "notifications"
            ? "Notifications Center"
            : tab === "profile"
            ? "Profile, Security & Preferences"
            : "Approvals & Enterprise Governance"
        }
        description="Manage approval workflows, real-time alert feeds, account security, and organization tax tolerances."
        actions={
          <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-semibold">
            {[
              { id: "approvals", label: "Approvals" },
              { id: "notifications", label: "Notifications" },
              { id: "profile", label: "Profile" },
              ...(canEditOrg ? [{ id: "settings", label: "Org Settings" }] : []),
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  tab === t.id ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {tab === "approvals" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Pending Requisitions ({pendingReqs.length})
              </h2>
              {pendingReqs.length === 0 ? (
                <p className="text-xs text-slate-400">No pending purchase requisitions.</p>
              ) : (
                pendingReqs.map((r) => (
                  <div key={r._id} className="p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-slate-900">
                          {r.requisitionNumber} — {r.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {r.requester?.name} • {r.department} • {formatCurrency(r.estimatedTotal)}
                        </p>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-[11px] text-slate-600">{r.justification}</p>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleReqDecision(r._id, "Approved")}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReqDecision(r._id, "Rejected")}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-rose-200 text-rose-700 font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Pending Purchase Orders ({pendingPos.length})
              </h2>
              {pendingPos.length === 0 ? (
                <p className="text-xs text-slate-400">No purchase orders awaiting approval.</p>
              ) : (
                pendingPos.map((po) => (
                  <div key={po._id} className="p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-slate-900">{po.poNumber}</p>
                        <p className="text-[11px] text-slate-500">
                          {po.supplier?.companyName} • {po.department} •{" "}
                          <strong>{formatCurrency(po.grandTotal)}</strong>
                        </p>
                      </div>
                      <StatusBadge status={po.status} />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handlePoDecision(po._id, "Approved")}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve PO
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePoDecision(po._id, "Rejected")}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-rose-200 text-rose-700 font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Configurable Approval Matrix Rules</h2>
            {isSuperAdmin && (
              <form onSubmit={handleSaveRule} className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                <input
                  required
                  placeholder="Rule Name"
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <select
                  value={ruleForm.requestType}
                  onChange={(e) => setRuleForm({ ...ruleForm, requestType: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="Requisition">Requisition</option>
                  <option value="PurchaseOrder">Purchase Order</option>
                </select>
                <input
                  type="number"
                  min={0}
                  placeholder="Min ₹"
                  value={ruleForm.minAmount}
                  onChange={(e) => setRuleForm({ ...ruleForm, minAmount: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Max ₹"
                  value={ruleForm.maxAmount}
                  onChange={(e) => setRuleForm({ ...ruleForm, maxAmount: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                >
                  + Add Rule
                </button>
              </form>
            )}
            <div className="space-y-2 text-xs">
              {rules.map((r) => (
                <div
                  key={r._id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {r.name} ({r.requestType})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Range: {formatCurrency(r.minAmount)} – {formatCurrency(r.maxAmount)} • Approvers:{" "}
                      {r.approverRoles?.join(" → ")}
                    </p>
                  </div>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteApprovalRule(r._id);
                        loadTab();
                      }}
                      className="text-rose-600 p-1.5 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "notifications" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 justify-between items-center shadow-xs">
            <div className="relative flex-1 min-w-52">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                placeholder="Search notifications..."
                value={notifSearch}
                onChange={(e) => setNotifSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <select
              value={notifCategory}
              onChange={(e) => setNotifCategory(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">All Categories</option>
              {[
                "Requisition",
                "Approval",
                "PurchaseOrder",
                "RFQ",
                "Delivery",
                "Inventory",
                "Invoice",
                "Budget",
                "Contract",
                "System",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={notifReadFilter}
              onChange={(e) => setNotifReadFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="all">All Status</option>
              <option value="unread">Unread Only</option>
              <option value="read">Read Only</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                await markNotificationRead("all");
                loadTab();
                onNotificationsChange?.();
              }}
              className="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold cursor-pointer"
            >
              Mark All Read
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
            {filteredNotifs.map((n) => {
              const targetRoute = ENTITY_ROUTE_MAP[n.entityType] || "/";
              const sevColor =
                n.severity === "urgent"
                  ? "border-l-4 border-l-rose-500"
                  : n.severity === "warning"
                  ? "border-l-4 border-l-amber-500"
                  : "";
              return (
                <div
                  key={n._id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${sevColor} ${
                    !n.isRead ? "bg-teal-50/40" : ""
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {n.category}
                      </span>
                      <span className="text-[10px] text-slate-400">{formatDate(n.createdAt)}</span>
                      {!n.isRead && (
                        <span className="px-1.5 py-0.5 rounded bg-teal-600 text-white text-[9px] font-bold">
                          NEW
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-slate-900">{n.title}</p>
                    <p className="text-slate-600">{n.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {n.entityType && (
                      <button
                        type="button"
                        onClick={() => navigate(targetRoute)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-teal-700 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" /> Open
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (n.isRead) await markNotificationUnread(n._id);
                        else await markNotificationRead(n._id);
                        loadTab();
                        onNotificationsChange?.();
                      }}
                      title={n.isRead ? "Mark as unread" : "Mark as read"}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      {n.isRead ? <Mail className="w-3.5 h-3.5" /> : <MailOpen className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteNotification(n._id);
                        loadTab();
                        onNotificationsChange?.();
                      }}
                      title="Delete notification"
                      className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredNotifs.length === 0 && (
              <p className="py-10 text-center text-xs text-slate-400">No matching notifications.</p>
            )}
          </div>
        </div>
      )}

      {tab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleProfileSave}
            className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-sky-500 text-white flex items-center justify-center font-extrabold text-base">
                {user?.name?.slice(0, 2).toUpperCase() || "PX"}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{user?.name}</h2>
                <p className="text-slate-500">
                  {user?.email} • <strong>{ROLE_LABELS[role]}</strong> • {user?.department}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700">Full Name</label>
                <input
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Employee ID</label>
                <input
                  placeholder="EMP-1024"
                  value={profileForm.employeeId}
                  onChange={(e) => setProfileForm({ ...profileForm, employeeId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Designation</label>
                <input
                  value={profileForm.designation}
                  onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Reporting Manager</label>
                <input
                  placeholder="Manager Name"
                  value={profileForm.reportingManager}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, reportingManager: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Phone Number</label>
                <input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Language & Locale</label>
                <select
                  value={profileForm.language}
                  onChange={(e) => setProfileForm({ ...profileForm, language: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="en-IN">English (India - INR ₹)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-2">
              <p className="font-bold text-slate-800">Notification Preferences</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { key: "emailAlerts", label: "Email Alerts" },
                  { key: "approvalAlerts", label: "Approval Requests" },
                  { key: "inventoryAlerts", label: "Low-Stock Alerts" },
                  { key: "budgetAlerts", label: "Budget Warnings" },
                  { key: "contractAlerts", label: "Contract Expiry" },
                ].map((pref) => (
                  <label key={pref.key} className="inline-flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(profileForm.notificationPreferences?.[pref.key])}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          notificationPreferences: {
                            ...profileForm.notificationPreferences,
                            [pref.key]: e.target.checked,
                          },
                        })
                      }
                    />
                    {pref.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <input
                type="password"
                placeholder="New Password (optional)"
                value={profileForm.newPassword}
                onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200"
              />
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={profileForm.twoFactorEnabled}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, twoFactorEnabled: e.target.checked })
                  }
                />
                Enable 2FA Readiness Guard
              </label>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-teal-600 text-white font-bold cursor-pointer"
            >
              Save Profile & Preferences
            </button>
          </form>

          {/* Login Activity & Active Sessions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-600" /> Security & Login Activity
            </h3>
            <p className="text-slate-500">
              Account Status:{" "}
              <strong className="text-emerald-700">
                {user?.isActive !== false ? "Active" : "Suspended"}
              </strong>
            </p>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(user?.loginHistory || []).map((l, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-semibold text-slate-800">
                    {new Date(l.timestamp).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    IP: {l.ipAddress || "localhost"} • {l.userAgent || "Browser"}
                  </p>
                </div>
              ))}
              {!(user?.loginHistory || []).length && (
                <p className="text-slate-400">
                  Last login: {user?.lastLoginAt ? formatDate(user.lastLoginAt) : "Current Session"}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "settings" && orgSettings && (
        <div className="space-y-6">
          <form
            onSubmit={handleOrgSave}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs"
          >
            <h2 className="text-base font-bold text-slate-900">
              Organization, Tax & Tolerance Configuration
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700">Organization Name</label>
                <input
                  value={orgSettings.organizationName || ""}
                  onChange={(e) =>
                    setOrgSettings({ ...orgSettings, organizationName: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Organization GSTIN</label>
                <input
                  value={orgSettings.gstin || ""}
                  onChange={(e) => setOrgSettings({ ...orgSettings, gstin: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">Default GST Rate (%)</label>
                <input
                  type="number"
                  value={orgSettings.defaultGstRate ?? 18}
                  onChange={(e) =>
                    setOrgSettings({ ...orgSettings, defaultGstRate: Number(e.target.value) })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700">3-Way Match Tolerance (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={orgSettings.threeWayMatchTolerancePercent ?? 2}
                  onChange={(e) =>
                    setOrgSettings({
                      ...orgSettings,
                      threeWayMatchTolerancePercent: Number(e.target.value),
                    })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
            >
              Save Organization Settings
            </button>
          </form>

          {isSuperAdmin && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Initialize Sample Enterprise Procurement Dataset
                </h3>
                <p className="text-xs text-slate-500">
                  Safely seeds sample suppliers, products, budgets, PO, GRN, invoice, and contracts if empty.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await seedDemoProcurementData();
                  setBanner({ type: "success", text: res.message });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                <Database className="w-4 h-4" /> Seed Sample Data
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Settings;
