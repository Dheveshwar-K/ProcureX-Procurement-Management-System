import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getRequisitions,
  createRequisition,
  updateRequisition,
  deleteDraftRequisition,
  bulkRequisitionAction,
  submitRequisition,
  decideRequisition,
  cancelRequisition,
  getProducts,
  getSuppliers,
  uploadProcurementFile,
} from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  roundMoney,
  normalizeRoleClient,
  offsetIsoDate,
  exportToCsv,
} from "../lib/utils";
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  ToastBanner,
  EmptyState,
  LoadingSkeleton,
  PaginationBar,
  ConfirmDialog,
} from "./ui/card";
import {
  ClipboardList,
  Plus,
  Search,
  Send,
  Trash2,
  X,
  Paperclip,
  ShoppingCart,
  Download,
  ArrowUpDown,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  IndianRupee,
  AlertTriangle,
} from "lucide-react";

const emptyItem = {
  product: "",
  itemName: "",
  sku: "",
  description: "",
  unitOfMeasure: "Units",
  quantity: 1,
  estimatedUnitPrice: 0,
  gstRate: 18,
};

const PAGE_SIZE = 8;

const UserDeatils = ({ user }) => {
  const [requisitions, setRequisitions] = useState([]);
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [selectedReq, setSelectedReq] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [banner, setBanner] = useState({ type: "", text: "" });
  const navigate = useNavigate();

  const [form, setForm] = useState(() => ({
    title: "",
    department: user?.department || "Operations",
    costCenter: "CC-101",
    category: "IT Hardware",
    preferredSupplier: "",
    requiredDeliveryDate: offsetIsoDate(14),
    priority: "medium",
    justification: "",
    items: [{ ...emptyItem }],
    attachments: [],
    submitImmediately: true,
  }));

  const role = normalizeRoleClient(user?.role);
  const canConvertPo = ["super_admin", "procurement_manager"].includes(role);
  const canApprove = [
    "super_admin",
    "procurement_manager",
    "department_manager",
    "finance_manager",
  ].includes(role);

  const loadData = async () => {
    try {
      setLoading(true);
      const [reqRes, prodRes, supRes] = await Promise.all([
        getRequisitions(),
        getProducts({ activeOnly: "true" }),
        getSuppliers({ status: "active" }),
      ]);
      setRequisitions(reqRes.requisitions || []);
      setProducts(prodRes.products || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load requisitions." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [reqRes, prodRes, supRes] = await Promise.all([
          getRequisitions(),
          getProducts({ activeOnly: "true" }),
          getSuppliers({ status: "active" }),
        ]);
        if (!active) return;
        setRequisitions(reqRes.requisitions || []);
        setProducts(prodRes.products || []);
        setSuppliers(supRes.suppliers || []);
      } catch (err) {
        if (active) {
          setBanner({ type: "error", text: err.response?.data?.message || "Failed to load requisitions." });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const kpis = useMemo(() => {
    const total = requisitions.length;
    const pending = requisitions.filter((r) =>
      ["Submitted", "Under Review", "Pending Approval"].includes(r.status)
    ).length;
    const approved = requisitions.filter((r) =>
      ["Approved", "Converted to Purchase Order"].includes(r.status)
    ).length;
    const rejected = requisitions.filter((r) => r.status === "Rejected").length;
    const drafts = requisitions.filter((r) => r.status === "Draft").length;
    const totalValue = roundMoney(
      requisitions
        .filter((r) => !["Rejected", "Cancelled"].includes(r.status))
        .reduce((s, r) => s + Number(r.estimatedTotal || 0), 0)
    );
    return { total, pending, approved, rejected, drafts, totalValue };
  }, [requisitions]);

  const duplicateWarning = useMemo(() => {
    const t = form.title.trim().toLowerCase();
    if (!t || editId) return null;
    return requisitions.find(
      (r) =>
        r.title?.toLowerCase() === t &&
        r.department === form.department &&
        !["Rejected", "Cancelled"].includes(r.status)
    );
  }, [form.title, form.department, requisitions, editId]);

  const estimatedTotal = roundMoney(
    form.items.reduce(
      (sum, it) => sum + Number(it.quantity || 0) * Number(it.estimatedUnitPrice || 0),
      0
    )
  );

  const handleProductPick = (idx, productId) => {
    const prod = products.find((p) => p._id === productId);
    const updated = [...form.items];
    if (prod) {
      updated[idx] = {
        ...updated[idx],
        product: prod._id,
        itemName: prod.name,
        sku: prod.sku,
        description: prod.description || "",
        unitOfMeasure: prod.unitOfMeasure,
        estimatedUnitPrice: prod.estimatedUnitPrice,
        gstRate: prod.defaultGstRate ?? 18,
      };
    } else {
      updated[idx] = { ...updated[idx], product: "" };
    }
    setForm({ ...form, items: updated });
  };

  const handleAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadProcurementFile(file);
      setForm((prev) => ({
        ...prev,
        attachments: [...prev.attachments, res.file],
      }));
      setBanner({ type: "success", text: `Attached ${file.name}` });
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Attachment upload failed." });
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    try {
      const payload = { ...form, preferredSupplier: form.preferredSupplier || null };
      if (editId) {
        await updateRequisition(editId, payload);
        setBanner({ type: "success", text: "Draft requisition updated." });
      } else {
        await createRequisition(payload);
        setBanner({
          type: "success",
          text: form.submitImmediately
            ? "Purchase requisition submitted for approval."
            : "Purchase requisition saved as Draft.",
        });
      }
      setShowModal(false);
      setEditId(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to save requisition." });
    }
  };

  const handleBulk = async (action) => {
    if (!selectedIds.length) return;
    try {
      const res = await bulkRequisitionAction({ ids: selectedIds, action });
      setBanner({ type: "success", text: res.message });
      setSelectedIds([]);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Bulk action failed." });
    }
  };

  const handleDecision = async (id, action) => {
    let comments = `Marked ${action}`;
    if (action === "Rejected" || action === "Under Review") {
      comments =
        window.prompt(
          action === "Rejected"
            ? "Enter rejection reason (required):"
            : "Enter additional information requested:"
        ) || "";
      if (!comments.trim()) return;
    }
    try {
      await decideRequisition(id, { action, comments });
      setBanner({ type: "success", text: `Requisition updated to ${action}.` });
      setSelectedReq(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Decision failed." });
    }
  };

  const handleDeleteDraft = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDraftRequisition(deleteTarget._id);
      setBanner({ type: "success", text: `${deleteTarget.requisitionNumber} deleted.` });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Delete failed." });
    }
  };

  const filtered = useMemo(() => {
    const list = requisitions.filter((r) => {
      const matchesSearch =
        !search ||
        r.requisitionNumber?.toLowerCase().includes(search.toLowerCase()) ||
        r.title?.toLowerCase().includes(search.toLowerCase()) ||
        r.department?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || r.status === statusFilter;
      const matchesPriority = !priorityFilter || r.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });

    return [...list].sort((a, b) => {
      let va = a[sortBy];
      let vb = b[sortBy];
      if (sortBy === "estimatedTotal") {
        va = Number(va || 0);
        vb = Number(vb || 0);
      } else {
        va = String(va || "");
        vb = String(vb || "");
      }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [requisitions, search, statusFilter, priorityFilter, sortBy, sortDir]);

  const totalPages = Math.max(Math.ceil(filtered.length / PAGE_SIZE), 1);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("asc");
    }
  };

  const handleExport = () => {
    exportToCsv(
      "procurex-requisitions.csv",
      filtered.map((r) => ({
        PR_Number: r.requisitionNumber,
        Title: r.title,
        Requester: r.requester?.name || "",
        Department: r.department,
        CostCenter: r.costCenter || "",
        Priority: r.priority,
        RequiredDate: formatDate(r.requiredDeliveryDate),
        EstimatedTotal: r.estimatedTotal,
        Status: r.status,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ClipboardList}
        title="Purchase Requisitions"
        description="Manage purchase requests, budget checks, multi-level approvals, and PO conversions."
        actions={
          <>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setEditId(null);
                setForm({
                  title: "",
                  department: user?.department || "Operations",
                  costCenter: "CC-101",
                  category: "IT Hardware",
                  preferredSupplier: "",
                  requiredDeliveryDate: offsetIsoDate(14),
                  priority: "medium",
                  justification: "",
                  items: [{ ...emptyItem }],
                  attachments: [],
                  submitImmediately: true,
                });
                setShowModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Requisition
            </button>
          </>
        }
      />

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {/* 6 Analytics KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Total Requests" value={kpis.total} icon={ClipboardList} />
        <KpiCard
          label="Pending Approval"
          value={kpis.pending}
          icon={Clock}
          iconColor="text-amber-600 bg-amber-50"
        />
        <KpiCard
          label="Approved"
          value={kpis.approved}
          icon={CheckCircle2}
          iconColor="text-emerald-600 bg-emerald-50"
        />
        <KpiCard
          label="Rejected"
          value={kpis.rejected}
          icon={XCircle}
          iconColor="text-rose-600 bg-rose-50"
        />
        <KpiCard
          label="Drafts"
          value={kpis.drafts}
          icon={FileText}
          iconColor="text-slate-600 bg-slate-100"
        />
        <KpiCard
          label="Requested Value"
          value={formatCurrency(kpis.totalValue)}
          icon={IndianRupee}
          iconColor="text-indigo-600 bg-indigo-50"
        />
      </div>

      {/* Filter & Bulk Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row gap-3 justify-between shadow-xs">
        <div className="flex flex-1 flex-wrap gap-2">
          <div className="relative flex-1 min-w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search by PR number, title, department..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          >
            <option value="">All Statuses</option>
            {[
              "Draft",
              "Pending Approval",
              "Under Review",
              "Approved",
              "Rejected",
              "Converted to Purchase Order",
              "Cancelled",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-700">{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={() => handleBulk("submit")}
              className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
            >
              Bulk Submit
            </button>
            <button
              type="button"
              onClick={() => handleBulk("cancel")}
              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-semibold cursor-pointer"
            >
              Bulk Cancel
            </button>
          </div>
        )}
      </div>

      {/* Data Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200">
          <LoadingSkeleton rows={6} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No purchase requisitions match this view"
          description="Create a new purchase requisition or adjust your status and priority filters."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={paged.length > 0 && paged.every((r) => selectedIds.includes(r._id))}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? paged.map((r) => r._id) : [])
                      }
                    />
                  </th>
                  <th
                    className="px-4 py-3 cursor-pointer select-none"
                    onClick={() => toggleSort("requisitionNumber")}
                  >
                    <span className="inline-flex items-center gap-1">
                      PR Number & Title <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                  <th className="px-4 py-3">Requester / Dept</th>
                  <th
                    className="px-4 py-3 cursor-pointer select-none"
                    onClick={() => toggleSort("requiredDeliveryDate")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Required By <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                  <th
                    className="px-4 py-3 cursor-pointer select-none"
                    onClick={() => toggleSort("estimatedTotal")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Est. Total <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r._id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, r._id] : prev.filter((x) => x !== r._id)
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {r.requisitionNumber} — {r.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {r.items?.length || 0} item(s) • {r.costCenter || "CC-100"} •{" "}
                        <span className="uppercase font-semibold">{r.priority}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{r.requester?.name || "User"}</p>
                      <p className="text-[11px] text-slate-500">{r.department}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(r.requiredDeliveryDate)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatCurrency(r.estimatedTotal)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedReq(r)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Inspect
                      </button>
                      {r.status === "Draft" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditId(r._id);
                              setForm({
                                title: r.title,
                                department: r.department,
                                costCenter: r.costCenter || "CC-101",
                                category: r.category,
                                preferredSupplier: r.preferredSupplier || "",
                                requiredDeliveryDate: String(r.requiredDeliveryDate).slice(0, 10),
                                priority: r.priority,
                                justification: r.justification,
                                items: r.items.map((it) => ({ ...it })),
                                attachments: r.attachments || [],
                                submitImmediately: false,
                              });
                              setShowModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await submitRequisition(r._id);
                              setBanner({ type: "success", text: `${r.requisitionNumber} submitted.` });
                              loadData();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Submit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            className="px-2 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Draft"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      {canConvertPo && r.status === "Approved" && (
                        <button
                          type="button"
                          onClick={() => navigate(`/purchase-orders?fromPr=${r._id}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
                        >
                          <ShoppingCart className="w-3 h-3" /> Convert to PO
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editId ? "Edit Draft Purchase Requisition" : "Create Purchase Requisition"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {duplicateWarning && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Possible duplicate detected: <strong>{duplicateWarning.requisitionNumber}</strong>{" "}
                  already exists with the same title in {duplicateWarning.department}.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Requisition Title *"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Cost Center (e.g. CC-101)"
                  value={form.costCenter}
                  onChange={(e) => setForm({ ...form, costCenter: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  required
                  placeholder="Department *"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <select
                  value={form.preferredSupplier}
                  onChange={(e) => setForm({ ...form, preferredSupplier: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Preferred Supplier (Optional)</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.companyName}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={form.requiredDeliveryDate}
                  onChange={(e) => setForm({ ...form, requiredDeliveryDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="urgent">Urgent Priority</option>
                </select>
              </div>

              <textarea
                required
                rows={2}
                placeholder="Business Justification *"
                value={form.justification}
                onChange={(e) => setForm({ ...form, justification: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />

              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-800">Requested Items</p>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, items: [...form.items, { ...emptyItem }] })}
                    className="text-teal-700 font-bold hover:underline cursor-pointer"
                  >
                    + Add Line Item
                  </button>
                </div>

                {form.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-2.5 rounded-lg border border-slate-200 items-center"
                  >
                    <select
                      value={item.product || ""}
                      onChange={(e) => handleProductPick(idx, e.target.value)}
                      className="sm:col-span-3 px-2 py-1.5 rounded border border-slate-200 bg-white"
                    >
                      <option value="">Custom Item</option>
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.sku} - {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="Item Name *"
                      value={item.itemName}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].itemName = e.target.value;
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-3 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <input
                      placeholder="UOM"
                      value={item.unitOfMeasure}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].unitOfMeasure = e.target.value;
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-1 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      value={item.quantity}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].quantity = Number(e.target.value);
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-2 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={item.estimatedUnitPrice}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].estimatedUnitPrice = Number(e.target.value);
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-2 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      disabled={form.items.length === 1}
                      onClick={() =>
                        setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                      }
                      className="sm:col-span-1 text-rose-600 p-1.5 flex justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <div className="text-right font-extrabold text-slate-900 pt-1">
                  Total Estimated Cost: {formatCurrency(estimatedTotal)}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>Attach Supporting Document</span>
                  <input type="file" onChange={handleAttachment} className="hidden" />
                </label>
                {!editId && (
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.submitImmediately}
                      onChange={(e) => setForm({ ...form, submitImmediately: e.target.checked })}
                    />
                    Submit immediately for approval
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                >
                  {editId ? "Update Draft" : form.submitImmediately ? "Create & Submit" : "Save Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detailed Inspect & Approval Timeline Modal */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-xs font-bold text-teal-600">{selectedReq.requisitionNumber}</span>
                <h3 className="text-lg font-extrabold text-slate-900">{selectedReq.title}</h3>
                <p className="text-xs text-slate-500">
                  {selectedReq.department} ({selectedReq.costCenter || "CC-100"}) • Required:{" "}
                  {formatDate(selectedReq.requiredDeliveryDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs space-y-2">
              <p>
                <strong>Justification:</strong> {selectedReq.justification}
              </p>
              {selectedReq.rejectionReason && (
                <p className="text-rose-700 bg-rose-50 p-2 rounded-lg">
                  <strong>Rejection Reason:</strong> {selectedReq.rejectionReason}
                </p>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 font-semibold">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Qty</th>
                    <th className="px-3 py-2">Est. Unit Price</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedReq.items.map((it, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">{it.itemName}</td>
                      <td className="px-3 py-2">
                        {it.quantity} {it.unitOfMeasure}
                      </td>
                      <td className="px-3 py-2">{formatCurrency(it.estimatedUnitPrice)}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatCurrency(it.estimatedTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {canApprove &&
              ["Submitted", "Under Review", "Pending Approval"].includes(selectedReq.status) && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => handleDecision(selectedReq._id, "Approved")}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Approve Requisition
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(selectedReq._id, "Under Review")}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold cursor-pointer"
                  >
                    Request Info
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(selectedReq._id, "Rejected")}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              )}

            {!["Approved", "Converted to Purchase Order", "Cancelled"].includes(selectedReq.status) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await cancelRequisition(selectedReq._id);
                    setBanner({ type: "success", text: "Requisition cancelled." });
                    setSelectedReq(null);
                    loadData();
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Cancel Requisition
                </button>
              </div>
            )}

            <div className="text-xs space-y-1.5">
              <p className="font-bold text-slate-800">Approval Timeline</p>
              {(selectedReq.approvalHistory || []).length === 0 ? (
                <p className="text-slate-400">No approval actions recorded yet.</p>
              ) : (
                selectedReq.approvalHistory.map((h, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between"
                  >
                    <span>
                      <strong>{h.action}</strong> by {h.approverName} ({h.role})
                      {h.comments ? ` — "${h.comments}"` : ""}
                    </span>
                    <span className="text-slate-400">{formatDate(h.timestamp)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Draft Requisition"
        message={`Are you sure you want to delete draft ${deleteTarget?.requisitionNumber}?`}
        confirmLabel="Delete Draft"
        danger
        onConfirm={handleDeleteDraft}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default UserDeatils;
