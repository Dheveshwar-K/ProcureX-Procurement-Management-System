import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getRfqs,
  createRfq,
  updateRfqStatus,
  selectRfqQuotation,
  getQuotations,
  createQuotation,
  getSuppliers,
  getRequisitions,
} from "../services/UserApi";
import { STATUS_STYLES, formatCurrency, formatDate, normalizeRoleClient, offsetIsoDate } from "../lib/utils";
import {
  FileSearch,
  Scale,
  Plus,
  CheckCircle2,
  AlertCircle,
  Award,
  X,
  Star,
} from "lucide-react";

const UserInput = ({ user, initialTab = "rfqs" }) => {
  const [tab, setTab] = useState(initialTab);
  const [rfqs, setRfqs] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [approvedReqs, setApprovedReqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [showRfqModal, setShowRfqModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [compareRfq, setCompareRfq] = useState(null);
  const [justification, setJustification] = useState("");
  const navigate = useNavigate();

  const role = normalizeRoleClient(user?.role);
  const canManage = ["super_admin", "procurement_manager"].includes(role);

  const [rfqForm, setRfqForm] = useState(() => ({
    title: "",
    requisitionId: "",
    department: user?.department || "Operations",
    submissionDeadline: offsetIsoDate(7),
    description: "",
    supplierIds: [],
    items: [{ itemName: "", quantity: 1, unitOfMeasure: "Units", specifications: "" }],
    publishImmediately: true,
  }));

  const [quoteForm, setQuoteForm] = useState({
    rfqId: "",
    supplierId: "",
    deliveryDays: 7,
    paymentTerms: "Net 30",
    warranty: "12 Months Standard",
    qualityScore: 4,
    notes: "",
    items: [{ itemName: "", quantity: 1, unitPrice: 0, discountPercent: 0, gstRate: 18, qualitySpecs: "" }],
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [rfqRes, qRes, supRes, reqRes] = await Promise.all([
          getRfqs(),
          getQuotations(),
          getSuppliers({ status: "active" }),
          getRequisitions({ status: "Approved" }),
        ]);
        if (!active) return;
        setRfqs(rfqRes.rfqs || []);
        setQuotations(qRes.quotations || []);
        setSuppliers((supRes.suppliers || []).filter((s) => s.onboardingStatus === "verified"));
        setApprovedReqs(reqRes.requisitions || []);
      } catch (err) {
        if (active) {
          setBanner({
            type: "error",
            text: err.response?.data?.message || "Failed to load RFQ workspace.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rfqRes, qRes, supRes, reqRes] = await Promise.all([
        getRfqs(),
        getQuotations(),
        getSuppliers({ status: "active" }),
        getRequisitions({ status: "Approved" }),
      ]);
      setRfqs(rfqRes.rfqs || []);
      setQuotations(qRes.quotations || []);
      setSuppliers((supRes.suppliers || []).filter((s) => s.onboardingStatus === "verified"));
      setApprovedReqs(reqRes.requisitions || []);
    } catch (err) {
      setBanner({
        type: "error",
        text: err.response?.data?.message || "Failed to load RFQ workspace.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRfq = async (e) => {
    e.preventDefault();
    try {
      await createRfq(rfqForm);
      setBanner({ type: "success", text: "RFQ created and sent to selected suppliers." });
      setShowRfqModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to create RFQ." });
    }
  };

  const handleCreateQuotation = async (e) => {
    e.preventDefault();
    try {
      await createQuotation(quoteForm);
      setBanner({ type: "success", text: "Supplier quotation recorded." });
      setShowQuoteModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to record quotation." });
    }
  };

  const handleSelectQuotation = async (rfqId, quotationId) => {
    if (!justification.trim()) {
      setBanner({
        type: "error",
        text: "Please enter a selection justification (quality, delivery SLA, or value rationale).",
      });
      return;
    }
    try {
      await selectRfqQuotation(rfqId, { quotationId, justification });
      setBanner({ type: "success", text: "Supplier awarded and RFQ marked Awarded." });
      setCompareRfq(null);
      setJustification("");
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Selection failed." });
    }
  };

  const openQuoteModalForRfq = (rfq) => {
    setQuoteForm({
      rfqId: rfq._id,
      supplierId: rfq.invitedSuppliers?.[0]?.supplier?._id || "",
      deliveryDays: 7,
      paymentTerms: "Net 30",
      warranty: "12 Months Standard",
      qualityScore: 4,
      notes: "",
      items: rfq.items.map((it) => ({
        product: it.product || null,
        itemName: it.itemName,
        sku: it.sku || "",
        unitOfMeasure: it.unitOfMeasure || "Units",
        quantity: it.quantity,
        unitPrice: 0,
        discountPercent: 0,
        gstRate: 18,
        qualitySpecs: it.specifications || "",
      })),
    });
    setShowQuoteModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            {tab === "rfqs" ? (
              <FileSearch className="w-5 h-5 text-teal-600" />
            ) : (
              <Scale className="w-5 h-5 text-teal-600" />
            )}
            RFQ & Quotation Comparison
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Solicit competitive bids from verified suppliers and compare total value, lead time, and quality.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("rfqs")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                tab === "rfqs" ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
              }`}
            >
              RFQs ({rfqs.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("quotations")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                tab === "quotations" ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
              }`}
            >
              Quotations ({quotations.length})
            </button>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowRfqModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New RFQ
            </button>
          )}
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
            banner.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          {banner.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{banner.text}</span>
        </div>
      )}

      {tab === "rfqs" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <p className="text-xs text-slate-400">Loading RFQs...</p>
          ) : rfqs.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              No RFQs created yet. Create an RFQ from an approved requisition or standalone requirement.
            </div>
          ) : (
            rfqs.map((rfq) => {
              const rfqQuotes = quotations.filter((q) => (q.rfq?._id || q.rfq) === rfq._id);
              return (
                <div
                  key={rfq._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-teal-600">{rfq.rfqNumber}</span>
                      <h3 className="text-sm font-extrabold text-slate-900">{rfq.title}</h3>
                      <p className="text-[11px] text-slate-500">
                        Deadline: {formatDate(rfq.submissionDeadline)} • {rfq.invitedSuppliers?.length || 0} suppliers invited
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        STATUS_STYLES[rfq.status] || "bg-slate-100"
                      }`}
                    >
                      {rfq.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <p>
                      <strong>Items:</strong> {rfq.items?.map((i) => `${i.itemName} (×${i.quantity})`).join(", ")}
                    </p>
                    {rfq.selectedSupplier && (
                      <p className="text-emerald-700 font-semibold">
                        Awarded to: {rfq.selectedSupplier.companyName} — "{rfq.selectionJustification}"
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-xs">
                    {canManage && rfq.status === "Draft" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateRfqStatus(rfq._id, "Published");
                          loadData();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
                      >
                        Publish RFQ
                      </button>
                    )}
                    {canManage && ["Draft", "Published"].includes(rfq.status) && (
                      <button
                        type="button"
                        onClick={() => openQuoteModalForRfq(rfq)}
                        className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
                      >
                        + Record Quotation
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCompareRfq(rfq)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5" /> Compare Quotes ({rfqQuotes.length})
                    </button>
                    {rfq.status === "Awarded" && (
                      <button
                        type="button"
                        onClick={() => navigate("/purchase-orders")}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                      >
                        Go to Purchase Orders →
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Quotation #</th>
                  <th className="px-4 py-3">RFQ</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Total (incl. GST)</th>
                  <th className="px-4 py-3">Delivery & Terms</th>
                  <th className="px-4 py-3">Quality</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotations.map((q) => (
                  <tr key={q._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{q.quotationNumber}</td>
                    <td className="px-4 py-3">{q.rfq?.rfqNumber || "—"}</td>
                    <td className="px-4 py-3 font-medium">{q.supplier?.companyName}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatCurrency(q.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      {q.deliveryDays} days • {q.paymentTerms}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400" /> {q.qualityScore}/5
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          STATUS_STYLES[q.status] || "bg-slate-100"
                        }`}
                      >
                        {q.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {quotations.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      No quotations recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Side-by-Side Quotation Comparison Modal */}
      {compareRfq && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-5xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-xs font-bold text-teal-600">{compareRfq.rfqNumber}</span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Side-by-Side Supplier Quotation Comparison
                </h3>
                <p className="text-xs text-slate-500">
                  Evaluate total cost, GST, delivery lead time, warranty, quality, and vendor rating before awarding.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareRfq(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const list = quotations.filter((q) => (q.rfq?._id || q.rfq) === compareRfq._id);
              if (list.length === 0) {
                return (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No quotations submitted for this RFQ yet.
                  </p>
                );
              }
              return (
                <>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 font-bold text-slate-700">
                        <tr>
                          <th className="px-4 py-3">Evaluation Criterion</th>
                          {list.map((q) => (
                            <th key={q._id} className="px-4 py-3 border-l border-slate-200">
                              <p className="text-slate-900">{q.supplier?.companyName}</p>
                              <p className="text-[11px] font-normal text-slate-500">
                                {q.quotationNumber}
                              </p>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">Subtotal</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              {formatCurrency(q.subtotal)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">Discounts</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              -{formatCurrency(q.discountTotal)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">GST</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              {formatCurrency(q.gstTotal)}
                            </td>
                          ))}
                        </tr>
                        <tr className="bg-teal-50/40">
                          <td className="px-4 py-2.5 font-extrabold text-slate-900">Total Price</td>
                          {list.map((q) => (
                            <td
                              key={q._id}
                              className="px-4 py-2.5 border-l border-slate-100 font-extrabold text-slate-900"
                            >
                              {formatCurrency(q.totalAmount)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">Delivery Timeline</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              {q.deliveryDays} days
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">Payment Terms</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              {q.paymentTerms}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">Warranty</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              {q.warranty}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold">Quality & Supplier Rating</td>
                          {list.map((q) => (
                            <td key={q._id} className="px-4 py-2.5 border-l border-slate-100">
                              Quality {q.qualityScore}/5 • Vendor {q.supplier?.performance?.overallRating ?? 4.3}/5
                            </td>
                          ))}
                        </tr>
                        {canManage && compareRfq.status !== "Awarded" && (
                          <tr>
                            <td className="px-4 py-3 font-semibold">Select Winner</td>
                            {list.map((q) => (
                              <td key={q._id} className="px-4 py-3 border-l border-slate-100">
                                <button
                                  type="button"
                                  onClick={() => handleSelectQuotation(compareRfq._id, q._id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                                >
                                  <Award className="w-3.5 h-3.5" /> Award Supplier
                                </button>
                              </td>
                            ))}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {canManage && compareRfq.status !== "Awarded" && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Selection Justification (Required — price + quality + lead time rationale) *
                      </label>
                      <textarea
                        rows={2}
                        value={justification}
                        onChange={(e) => setJustification(e.target.value)}
                        placeholder="e.g. Selected for faster 5-day delivery SLA, 24-month warranty, and 4.7/5 historical quality score."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* New RFQ Modal */}
      {showRfqModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Create Request for Quotation (RFQ)</h3>
              <button type="button" onClick={() => setShowRfqModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateRfq} className="space-y-3 text-xs">
              <select
                value={rfqForm.requisitionId}
                onChange={(e) => {
                  const pr = approvedReqs.find((r) => r._id === e.target.value);
                  if (pr) {
                    setRfqForm({
                      ...rfqForm,
                      requisitionId: pr._id,
                      title: `RFQ for ${pr.title}`,
                      department: pr.department,
                      items: pr.items.map((it) => ({
                        product: it.product || null,
                        itemName: it.itemName,
                        sku: it.sku || "",
                        unitOfMeasure: it.unitOfMeasure || "Units",
                        quantity: it.quantity,
                        specifications: it.description || "",
                      })),
                    });
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">-- Optional: Link Approved Requisition --</option>
                {approvedReqs.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.requisitionNumber} — {r.title}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="RFQ Title *"
                  value={rfqForm.title}
                  onChange={(e) => setRfqForm({ ...rfqForm, title: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={rfqForm.submissionDeadline}
                  onChange={(e) => setRfqForm({ ...rfqForm, submissionDeadline: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <p className="font-bold text-slate-700 mb-1.5">Invite Verified Active Suppliers *</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto p-2 border border-slate-200 rounded-lg">
                  {suppliers.map((s) => (
                    <label key={s._id} className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={rfqForm.supplierIds.includes(s._id)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...rfqForm.supplierIds, s._id]
                            : rfqForm.supplierIds.filter((id) => id !== s._id);
                          setRfqForm({ ...rfqForm, supplierIds: next });
                        }}
                      />
                      <span>{s.companyName}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50">
                <div className="flex justify-between">
                  <span className="font-bold">RFQ Line Items</span>
                  <button
                    type="button"
                    onClick={() =>
                      setRfqForm({
                        ...rfqForm,
                        items: [...rfqForm.items, { itemName: "", quantity: 1, unitOfMeasure: "Units", specifications: "" }],
                      })
                    }
                    className="text-teal-700 font-bold cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
                {rfqForm.items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      required
                      placeholder="Item Name"
                      value={it.itemName}
                      onChange={(e) => {
                        const next = [...rfqForm.items];
                        next[idx].itemName = e.target.value;
                        setRfqForm({ ...rfqForm, items: next });
                      }}
                      className="col-span-5 px-2 py-1.5 rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      value={it.quantity}
                      onChange={(e) => {
                        const next = [...rfqForm.items];
                        next[idx].quantity = Number(e.target.value);
                        setRfqForm({ ...rfqForm, items: next });
                      }}
                      className="col-span-2 px-2 py-1.5 rounded border border-slate-200 bg-white"
                    />
                    <input
                      placeholder="Technical Specs"
                      value={it.specifications}
                      onChange={(e) => {
                        const next = [...rfqForm.items];
                        next[idx].specifications = e.target.value;
                        setRfqForm({ ...rfqForm, items: next });
                      }}
                      className="col-span-5 px-2 py-1.5 rounded border border-slate-200 bg-white"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRfqModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Create & Publish RFQ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Supplier Quotation Modal */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Record Supplier Quotation</h3>
              <button type="button" onClick={() => setShowQuoteModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateQuotation} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  required
                  value={quoteForm.supplierId}
                  onChange={(e) => setQuoteForm({ ...quoteForm, supplierId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.companyName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  placeholder="Delivery Timeline (days)"
                  value={quoteForm.deliveryDays}
                  onChange={(e) => setQuoteForm({ ...quoteForm, deliveryDays: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Payment Terms (e.g. Net 30)"
                  value={quoteForm.paymentTerms}
                  onChange={(e) => setQuoteForm({ ...quoteForm, paymentTerms: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Warranty Terms"
                  value={quoteForm.warranty}
                  onChange={(e) => setQuoteForm({ ...quoteForm, warranty: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50">
                <p className="font-bold">Quoted Item Prices</p>
                {quoteForm.items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium truncate">{it.itemName}</span>
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) => {
                        const next = [...quoteForm.items];
                        next[idx].quantity = Number(e.target.value);
                        setQuoteForm({ ...quoteForm, items: next });
                      }}
                      className="col-span-2 px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Unit Price"
                      value={it.unitPrice}
                      onChange={(e) => {
                        const next = [...quoteForm.items];
                        next[idx].unitPrice = Number(e.target.value);
                        setQuoteForm({ ...quoteForm, items: next });
                      }}
                      className="col-span-3 px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Disc%"
                      value={it.discountPercent}
                      onChange={(e) => {
                        const next = [...quoteForm.items];
                        next[idx].discountPercent = Number(e.target.value);
                        setQuoteForm({ ...quoteForm, items: next });
                      }}
                      className="col-span-1 px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={28}
                      placeholder="GST%"
                      value={it.gstRate}
                      onChange={(e) => {
                        const next = [...quoteForm.items];
                        next[idx].gstRate = Number(e.target.value);
                        setQuoteForm({ ...quoteForm, items: next });
                      }}
                      className="col-span-2 px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Save Quotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserInput;
