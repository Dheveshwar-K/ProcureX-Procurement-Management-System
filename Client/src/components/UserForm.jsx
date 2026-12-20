import { useEffect, useMemo, useState } from "react";
import {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  updateSupplierOnboarding,
  uploadSupplierDocument,
  verifySupplierDocument,
  addSupplierCommunication,
} from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  normalizeRoleClient,
  exportToCsv,
  roundMoney,
} from "../lib/utils";
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  ToastBanner,
  EmptyState,
  LoadingSkeleton,
  PaginationBar,
} from "./ui/card";
import {
  Building2,
  Plus,
  Search,
  ShieldCheck,
  Star,
  FileUp,
  Eye,
  X,
  Download,
  Scale,
  Clock,
  Award,
  Ban,
  CheckCircle2,
  MessageSquarePlus,
} from "lucide-react";

const SUPPLIER_CATEGORIES = [
  "IT Hardware",
  "Office & Facilities",
  "Raw Materials",
  "Logistics & Freight",
  "Software & Cloud",
  "Industrial Equipment",
  "Professional Services",
];

const emptyForm = {
  companyName: "",
  contactPerson: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  state: "",
  country: "India",
  pincode: "",
  gstin: "",
  pan: "",
  businessRegNumber: "",
  category: "IT Hardware",
  paymentTerms: "Net 30",
  isPreferred: false,
  riskLevel: "low",
  riskNotes: "",
  contacts: [],
  bankDetails: {
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    bankName: "",
  },
};

const PAGE_SIZE = 8;

const UserForm = ({ user }) => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [preferredOnly, setPreferredOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [compareIds, setCompareIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [docType, setDocType] = useState("GST_CERTIFICATE");
  const [docFile, setDocFile] = useState(null);
  const [commForm, setCommForm] = useState({ channel: "Email", summary: "" });
  const [banner, setBanner] = useState({ type: "", text: "" });

  const role = normalizeRoleClient(user?.role);
  const canManage = ["super_admin", "procurement_manager"].includes(role);
  const canVerify = ["super_admin", "procurement_manager", "finance_manager"].includes(role);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const res = await getSuppliers({ status: statusFilter });
      setSuppliers(res.suppliers || []);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load suppliers." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getSuppliers({ status: statusFilter });
        if (active) setSuppliers(res.suppliers || []);
      } catch (err) {
        if (active) {
          setBanner({ type: "error", text: err.response?.data?.message || "Failed to load suppliers." });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const kpis = useMemo(() => {
    const total = suppliers.length;
    const active = suppliers.filter((s) => s.status === "active").length;
    const pending = suppliers.filter((s) => s.onboardingStatus !== "verified").length;
    const preferred = suppliers.filter((s) => s.isPreferred).length;
    const suspended = suppliers.filter((s) => s.status === "suspended").length;
    const avgRating = total
      ? roundMoney(
          suppliers.reduce((sum, s) => sum + Number(s.performance?.overallRating ?? 4.3), 0) / total
        )
      : 0;
    return { total, active, pending, preferred, suspended, avgRating };
  }, [suppliers]);

  const openProfile = async (id) => {
    try {
      const res = await getSupplierById(id);
      setSelectedDetail(res);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load supplier profile." });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    try {
      if (editId) {
        await updateSupplier(editId, form);
        setBanner({ type: "success", text: "Supplier profile updated." });
      } else {
        await createSupplier(form);
        setBanner({ type: "success", text: "Supplier registered. Verify documents to activate." });
      }
      setShowModal(false);
      setEditId(null);
      setForm(emptyForm);
      loadSuppliers();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Could not save supplier." });
    }
  };

  const handleOnboardingAction = async (id, payload) => {
    try {
      await updateSupplierOnboarding(id, payload);
      setBanner({ type: "success", text: "Supplier status updated." });
      loadSuppliers();
      if (selectedDetail?.supplier?._id === id) openProfile(id);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Status update failed." });
    }
  };

  const handleDocUpload = async (e) => {
    e.preventDefault();
    if (!docFile || !selectedDetail?.supplier?._id) return;
    try {
      const fd = new FormData();
      fd.append("file", docFile);
      fd.append("documentType", docType);
      await uploadSupplierDocument(selectedDetail.supplier._id, fd);
      setDocFile(null);
      setBanner({ type: "success", text: "Document uploaded for KYC verification." });
      openProfile(selectedDetail.supplier._id);
      loadSuppliers();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Upload failed." });
    }
  };

  const handleVerifyDoc = async (docId, verificationStatus) => {
    try {
      await verifySupplierDocument(selectedDetail.supplier._id, docId, { verificationStatus });
      setBanner({ type: "success", text: `Document marked ${verificationStatus}.` });
      openProfile(selectedDetail.supplier._id);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Verification failed." });
    }
  };

  const handleAddComm = async (e) => {
    e.preventDefault();
    if (!commForm.summary.trim()) return;
    try {
      await addSupplierCommunication(selectedDetail.supplier._id, commForm);
      setCommForm({ channel: "Email", summary: "" });
      openProfile(selectedDetail.supplier._id);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to log communication." });
    }
  };

  const filtered = suppliers.filter((s) => {
    const matchesSearch =
      !search ||
      s.companyName?.toLowerCase().includes(search.toLowerCase()) ||
      s.supplierCode?.toLowerCase().includes(search.toLowerCase()) ||
      s.gstin?.toLowerCase().includes(search.toLowerCase());
    const matchesCat = !categoryFilter || s.category === categoryFilter;
    const matchesPref = !preferredOnly || s.isPreferred;
    return matchesSearch && matchesCat && matchesPref;
  });

  const totalPages = Math.max(Math.ceil(filtered.length / PAGE_SIZE), 1);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const compareList = suppliers.filter((s) => compareIds.includes(s._id));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Building2}
        title="Suppliers & Vendor Relationship Management"
        description="Onboard vendors, verify KYC documents, evaluate risk & performance scorecards, and compare suppliers."
        actions={
          <>
            {compareIds.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowCompare(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5" /> Compare ({compareIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  "procurex-suppliers.csv",
                  filtered.map((s) => ({
                    Code: s.supplierCode,
                    Company: s.companyName,
                    Category: s.category,
                    GSTIN: s.gstin,
                    Rating: s.performance?.overallRating ?? 4.3,
                    OTD_Percent: s.performance?.onTimeDeliveryRate ?? 100,
                    Risk: s.riskLevel || "low",
                    Status: s.status,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setEditId(null);
                  setForm(emptyForm);
                  setShowModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Register Supplier
              </button>
            )}
          </>
        }
      />

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {/* 6 Analytics KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Total Suppliers" value={kpis.total} icon={Building2} />
        <KpiCard
          label="Active"
          value={kpis.active}
          icon={CheckCircle2}
          iconColor="text-emerald-600 bg-emerald-50"
        />
        <KpiCard
          label="Pending Verify"
          value={kpis.pending}
          icon={Clock}
          iconColor="text-amber-600 bg-amber-50"
        />
        <KpiCard
          label="Preferred"
          value={kpis.preferred}
          icon={Award}
          iconColor="text-indigo-600 bg-indigo-50"
        />
        <KpiCard
          label="Suspended"
          value={kpis.suspended}
          icon={Ban}
          iconColor="text-rose-600 bg-rose-50"
        />
        <KpiCard
          label="Avg Rating"
          value={`${kpis.avgRating} / 5`}
          icon={Star}
          iconColor="text-amber-600 bg-amber-50"
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 justify-between shadow-xs items-center">
        <div className="relative flex-1 min-w-56">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Search by company, code, or GSTIN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="">All Categories</option>
          {SUPPLIER_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={preferredOnly}
            onChange={(e) => setPreferredOnly(e.target.checked)}
          />
          Preferred Only
        </label>
      </div>

      {/* Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200">
          <LoadingSkeleton rows={5} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No suppliers match this filter"
          description="Register a new supplier or adjust search/status filters."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 text-center">Compare</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Category & Tax</th>
                  <th className="px-4 py-3">Risk & Onboarding</th>
                  <th className="px-4 py-3">Scorecard</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(s._id)}
                        onChange={(e) =>
                          setCompareIds((prev) =>
                            e.target.checked
                              ? prev.length < 4
                                ? [...prev, s._id]
                                : prev
                              : prev.filter((id) => id !== s._id)
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900">{s.companyName}</p>
                        {s.isPreferred && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9px] font-bold">
                            PREFERRED
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {s.supplierCode} • {s.contactPerson} ({s.email})
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{s.category}</p>
                      <p className="text-[11px] text-slate-500">GSTIN: {s.gstin || "Pending"}</p>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <StatusBadge status={s.onboardingStatus} />
                      <p className="text-[10px] text-slate-500 uppercase font-bold">
                        Risk: {s.riskLevel || "low"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-amber-600 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{s.performance?.overallRating ?? 4.3}/5</span>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        OTD: {s.performance?.onTimeDeliveryRate ?? 100}%
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openProfile(s._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> 360° Profile
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditId(s._id);
                            setForm({
                              ...emptyForm,
                              ...s,
                              bankDetails: s.bankDetails || emptyForm.bankDetails,
                              contacts: s.contacts || [],
                            });
                            setShowModal(true);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      {canVerify && s.onboardingStatus !== "verified" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOnboardingAction(s._id, {
                              onboardingStatus: "verified",
                              status: "active",
                              bankVerified: true,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                        >
                          <ShieldCheck className="w-3 h-3" /> Verify
                        </button>
                      )}
                      {canVerify && s.status === "active" && (
                        <button
                          type="button"
                          onClick={() => handleOnboardingAction(s._id, { status: "suspended" })}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          Suspend
                        </button>
                      )}
                      {canVerify && s.status !== "active" && s.onboardingStatus === "verified" && (
                        <button
                          type="button"
                          onClick={() => handleOnboardingAction(s._id, { status: "active" })}
                          className="px-2.5 py-1 rounded-lg border border-teal-200 text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          Activate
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

      {/* Side-by-Side Supplier Comparison Modal */}
      {showCompare && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Supplier Scorecard Comparison</h3>
              <button type="button" onClick={() => setShowCompare(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-bold">
                  <tr>
                    <th className="px-4 py-3">Metric</th>
                    {compareList.map((s) => (
                      <th key={s._id} className="px-4 py-3 border-l border-slate-200">
                        {s.companyName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { label: "Category", fn: (s) => s.category },
                    { label: "Overall Rating", fn: (s) => `${s.performance?.overallRating ?? 4.3} / 5` },
                    { label: "On-Time Delivery", fn: (s) => `${s.performance?.onTimeDeliveryRate ?? 100}%` },
                    { label: "Quality Score", fn: (s) => `${s.performance?.qualityScore ?? 4.5} / 5` },
                    { label: "Rejection Rate", fn: (s) => `${s.performance?.rejectionRate ?? 0}%` },
                    { label: "Avg Lead Time", fn: (s) => `${s.performance?.avgDeliveryDays ?? 5} days` },
                    { label: "Payment Terms", fn: (s) => s.paymentTerms },
                    { label: "Risk Level", fn: (s) => (s.riskLevel || "low").toUpperCase() },
                  ].map((row) => (
                    <tr key={row.label}>
                      <td className="px-4 py-2.5 font-semibold text-slate-700">{row.label}</td>
                      {compareList.map((s) => (
                        <td key={s._id} className="px-4 py-2.5 border-l border-slate-100">
                          {row.fn(s)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Register / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editId ? "Update Supplier Information" : "Register New Supplier"}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Company Name *"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  required
                  placeholder="Primary Contact Person *"
                  value={form.contactPerson}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="email"
                  required
                  placeholder="Email *"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  required
                  placeholder="Phone *"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Website (https://...)"
                  value={form.website || ""}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Business Registration Number"
                  value={form.businessRegNumber || ""}
                  onChange={(e) => setForm({ ...form, businessRegNumber: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {SUPPLIER_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  placeholder="Payment Terms (e.g. Net 30)"
                  value={form.paymentTerms}
                  onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="GSTIN"
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
                <input
                  placeholder="PAN"
                  value={form.pan}
                  onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
              </div>
              <input
                required
                placeholder="Street Address *"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-4 gap-2">
                <input
                  placeholder="City"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="State"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Country"
                  value={form.country || "India"}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Pincode"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <select
                  value={form.riskLevel || "low"}
                  onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="low">Low Risk</option>
                  <option value="medium">Medium Risk</option>
                  <option value="high">High Risk</option>
                </select>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isPreferred)}
                    onChange={(e) => setForm({ ...form, isPreferred: e.target.checked })}
                  />
                  Mark as Preferred Enterprise Supplier
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <input
                  placeholder="Bank Name"
                  value={form.bankDetails?.bankName || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      bankDetails: { ...form.bankDetails, bankName: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Account Number"
                  value={form.bankDetails?.accountNumber || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      bankDetails: { ...form.bankDetails, accountNumber: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="IFSC Code"
                  value={form.bankDetails?.ifscCode || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      bankDetails: { ...form.bankDetails, ifscCode: e.target.value.toUpperCase() },
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
                <input
                  placeholder="Account Holder Name"
                  value={form.bankDetails?.accountHolderName || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      bankDetails: { ...form.bankDetails, accountHolderName: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  {editId ? "Update Supplier" : "Save Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 360 Supplier Profile Modal */}
      {selectedDetail?.supplier && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[11px] font-bold text-teal-600">
                  {selectedDetail.supplier.supplierCode} • {selectedDetail.supplier.country || "India"}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {selectedDetail.supplier.companyName}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedDetail.supplier.contactPerson} • {selectedDetail.supplier.email} •{" "}
                  {selectedDetail.supplier.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              {[
                { label: "Overall Rating", val: `${selectedDetail.supplier.performance?.overallRating ?? 4.3}/5` },
                { label: "On-Time Delivery", val: `${selectedDetail.supplier.performance?.onTimeDeliveryRate ?? 100}%` },
                { label: "Quality Score", val: `${selectedDetail.supplier.performance?.qualityScore ?? 4.5}/5` },
                { label: "Rejection Rate", val: `${selectedDetail.supplier.performance?.rejectionRate ?? 0}%` },
                { label: "Risk Level", val: (selectedDetail.supplier.riskLevel || "low").toUpperCase() },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">{m.label}</p>
                  <p className="text-sm font-extrabold text-slate-900 mt-1">{m.val}</p>
                </div>
              ))}
            </div>

            {/* KYC Documents with Verify/Reject */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-bold text-slate-800">
                KYC & Compliance Documents ({selectedDetail.documents?.length || 0})
              </p>
              {canManage && (
                <form onSubmit={handleDocUpload} className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="GST_CERTIFICATE">GST Certificate</option>
                    <option value="PAN_CARD">PAN Card</option>
                    <option value="CANCELLED_CHEQUE">Cancelled Cheque</option>
                    <option value="ISO_CERT">ISO Certification</option>
                    <option value="CONTRACT_DOC">Contract Agreement</option>
                  </select>
                  <input
                    type="file"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    className="text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!docFile}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" /> Upload
                  </button>
                </form>
              )}
              <div className="space-y-1.5">
                {(selectedDetail.documents || []).map((d) => (
                  <div
                    key={d._id}
                    className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs"
                  >
                    <span>
                      <strong>{d.documentType}</strong> — {d.fileName}
                    </span>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={d.verificationStatus} />
                      {canVerify && d.verificationStatus === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyDoc(d._id, "verified")}
                            className="text-emerald-700 font-bold hover:underline cursor-pointer"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyDoc(d._id, "rejected")}
                            className="text-rose-700 font-bold hover:underline cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Communication History */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquarePlus className="w-3.5 h-3.5 text-teal-600" />
                Supplier Communication Log
              </p>
              {canVerify && (
                <form onSubmit={handleAddComm} className="flex gap-2">
                  <select
                    value={commForm.channel}
                    onChange={(e) => setCommForm({ ...commForm, channel: e.target.value })}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option>Email</option>
                    <option>Phone</option>
                    <option>Meeting</option>
                    <option>Audit Review</option>
                  </select>
                  <input
                    placeholder="Log negotiation, SLA review, or notice..."
                    value={commForm.summary}
                    onChange={(e) => setCommForm({ ...commForm, summary: e.target.value })}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                  >
                    Log
                  </button>
                </form>
              )}
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {(selectedDetail.supplier.communicationHistory || []).map((c, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-50 flex justify-between">
                    <span>
                      <strong>[{c.channel}]</strong> {c.summary} — <em>{c.loggedByName}</em>
                    </span>
                    <span className="text-slate-400">{formatDate(c.date)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* PO & Contracts History */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-3">
                <p className="font-bold text-slate-800 mb-2">
                  Purchase History ({selectedDetail.purchaseOrders?.length || 0})
                </p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {(selectedDetail.purchaseOrders || []).map((po) => (
                    <div key={po._id} className="flex justify-between py-1 border-b border-slate-100">
                      <span className="font-semibold">{po.poNumber}</span>
                      <span>
                        {formatCurrency(po.grandTotal)} • {po.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border border-slate-200 rounded-xl p-3">
                <p className="font-bold text-slate-800 mb-2">
                  Active Contracts ({selectedDetail.contracts?.length || 0})
                </p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {(selectedDetail.contracts || []).map((c) => (
                    <div key={c._id} className="flex justify-between py-1 border-b border-slate-100">
                      <span className="font-semibold">{c.contractNumber}</span>
                      <span>Expires {formatDate(c.expiryDate)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserForm;
