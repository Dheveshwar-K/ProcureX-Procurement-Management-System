import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getPurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrder,
  submitPurchaseOrder,
  decidePurchaseOrder,
  updatePurchaseOrderStatus,
  getSuppliers,
  getRequisitions,
  getProducts,
  getQuotations,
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
  ShoppingCart,
  Plus,
  Search,
  Printer,
  Send,
  X,
  Trash2,
  Download,
  ArrowUpDown,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  IndianRupee,
  Edit3,
  PackageCheck,
} from "lucide-react";

const emptyPoItem = {
  product: "",
  itemName: "",
  sku: "",
  unitOfMeasure: "Units",
  quantity: 1,
  unitPrice: 0,
  discountPercent: 0,
  gstRate: 18,
};

const PAGE_SIZE = 8;

const UserCard = ({ user }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [approvedReqs, setApprovedReqs] = useState([]);
  const [awardedQuotations, setAwardedQuotations] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [amendPoId, setAmendPoId] = useState(null);
  const [selectedPo, setSelectedPo] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [form, setForm] = useState(() => ({
    supplierId: "",
    requisitionId: "",
    quotationId: "",
    department: user?.department || "Operations",
    expectedDeliveryDate: offsetIsoDate(10),
    deliveryAddress: "ProcureX Central Receiving Warehouse",
    billingAddress: "ProcureX Corporate HQ, Finance Block",
    currency: "INR",
    paymentTerms: "Net 30",
    termsAndConditions:
      "Standard enterprise warranty, 100% quality inspection at GRN, net payment upon 3-way match.",
    taxType: "CGST_SGST",
    priceInclusiveOfTax: false,
    shippingCharges: 0,
    tdsRate: 0,
    notes: "",
    submitForApproval: true,
    items: [{ ...emptyPoItem }],
  }));

  const role = normalizeRoleClient(user?.role);
  const canManagePo = ["super_admin", "procurement_manager"].includes(role);
  const canApprovePo = [
    "super_admin",
    "procurement_manager",
    "department_manager",
    "finance_manager",
  ].includes(role);

  const loadData = async () => {
    try {
      setLoading(true);
      const [poRes, supRes, reqRes, prodRes, quoRes] = await Promise.all([
        getPurchaseOrders(),
        getSuppliers({ status: "active" }),
        getRequisitions({ status: "Approved" }),
        getProducts({ activeOnly: "true" }),
        getQuotations(),
      ]);
      setOrders(poRes.purchaseOrders || []);
      setSuppliers((supRes.suppliers || []).filter((s) => s.onboardingStatus === "verified"));
      setApprovedReqs(reqRes.requisitions || []);
      setProducts(prodRes.products || []);
      setAwardedQuotations((quoRes.quotations || []).filter((q) => q.status === "Selected"));
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load POs." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [poRes, supRes, reqRes, prodRes, quoRes] = await Promise.all([
          getPurchaseOrders(),
          getSuppliers({ status: "active" }),
          getRequisitions({ status: "Approved" }),
          getProducts({ activeOnly: "true" }),
          getQuotations(),
        ]);
        if (!active) return;
        setOrders(poRes.purchaseOrders || []);
        setSuppliers((supRes.suppliers || []).filter((s) => s.onboardingStatus === "verified"));
        const reqList = reqRes.requisitions || [];
        setApprovedReqs(reqList);
        setProducts(prodRes.products || []);
        setAwardedQuotations((quoRes.quotations || []).filter((q) => q.status === "Selected"));

        const fromPr = searchParams.get("fromPr");
        if (fromPr) {
          const match = reqList.find((r) => r._id === fromPr);
          if (match) {
            setForm((prev) => ({
              ...prev,
              requisitionId: match._id,
              department: match.department,
              expectedDeliveryDate: String(match.requiredDeliveryDate).slice(0, 10),
              items: match.items.map((it) => ({
                product: it.product || "",
                itemName: it.itemName,
                sku: it.sku || "",
                unitOfMeasure: it.unitOfMeasure || "Units",
                quantity: it.quantity,
                unitPrice: it.estimatedUnitPrice,
                discountPercent: 0,
                gstRate: it.gstRate ?? 18,
              })),
            }));
            setShowModal(true);
          }
        }
      } catch (err) {
        if (active) setBanner({ type: "error", text: err.response?.data?.message || "Failed to load POs." });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [searchParams]);

  const kpis = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((p) => p.status === "Pending Approval").length;
    const awaitingDelivery = orders.filter((p) =>
      ["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(p.status)
    ).length;
    const completed = orders.filter((p) => ["Fully Received", "Closed"].includes(p.status)).length;
    const cancelled = orders.filter((p) => p.status === "Cancelled").length;
    const totalVal = roundMoney(
      orders.filter((p) => p.status !== "Cancelled").reduce((s, p) => s + Number(p.grandTotal || 0), 0)
    );
    return { total, pending, awaitingDelivery, completed, cancelled, totalVal };
  }, [orders]);

  const calcSummary = () => {
    let subtotal = 0;
    let discountTotal = 0;
    let taxableTotal = 0;
    let gstTotal = 0;

    for (const it of form.items) {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unitPrice || 0);
      const discPct = Math.min(Math.max(Number(it.discountPercent || 0), 0), 100);
      const gst = Math.max(Number(it.gstRate || 0), 0);
      const gross = roundMoney(qty * price);
      const disc = roundMoney((gross * discPct) / 100);
      const afterDisc = roundMoney(gross - disc);
      let taxable = afterDisc;
      let tax;
      if (form.priceInclusiveOfTax && gst > 0) {
        taxable = roundMoney(afterDisc / (1 + gst / 100));
        tax = roundMoney(afterDisc - taxable);
      } else {
        tax = roundMoney((taxable * gst) / 100);
      }
      subtotal = roundMoney(subtotal + gross);
      discountTotal = roundMoney(discountTotal + disc);
      taxableTotal = roundMoney(taxableTotal + taxable);
      gstTotal = roundMoney(gstTotal + tax);
    }

    const shipping = Math.max(roundMoney(form.shippingCharges || 0), 0);
    const tdsAmount = roundMoney((taxableTotal * Number(form.tdsRate || 0)) / 100);
    const grandTotal = roundMoney(taxableTotal + gstTotal + shipping);
    return { subtotal, discountTotal, taxableTotal, gstTotal, shipping, tdsAmount, grandTotal };
  };

  const totals = calcSummary();

  const handleSavePo = async (e) => {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    try {
      if (amendPoId) {
        await updatePurchaseOrder(amendPoId, {
          ...form,
          isAmendment: true,
          changeSummary: form.notes || "PO items/terms amended",
        });
        setBanner({ type: "success", text: "Purchase Order amended and version logged." });
      } else {
        await createPurchaseOrder(form);
        setBanner({
          type: "success",
          text: form.submitForApproval
            ? "Purchase Order created and submitted for approval."
            : "Purchase Order saved as Draft.",
        });
      }
      setShowModal(false);
      setAmendPoId(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to save Purchase Order." });
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await updatePurchaseOrderStatus(id, { status });
      setBanner({ type: "success", text: `Purchase Order marked as ${status}.` });
      loadData();
      if (selectedPo?._id === id) setSelectedPo(null);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Status transition failed." });
    }
  };

  const filtered = useMemo(() => {
    const list = orders.filter((po) => {
      const matchesSearch =
        !search ||
        po.poNumber?.toLowerCase().includes(search.toLowerCase()) ||
        po.supplier?.companyName?.toLowerCase().includes(search.toLowerCase()) ||
        po.department?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || po.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
    return [...list].sort((a, b) => {
      let va = a[sortBy];
      let vb = b[sortBy];
      if (sortBy === "grandTotal") {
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
  }, [orders, search, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(Math.ceil(filtered.length / PAGE_SIZE), 1);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("asc");
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          icon={ShoppingCart}
          title="Purchase Orders"
          description="Issue supplier POs, manage amendments, track acknowledgements, and monitor deliveries."
          actions={
            <>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    "procurex-purchase-orders.csv",
                    filtered.map((p) => ({
                      PO_Number: p.poNumber,
                      Version: p.versionNumber || 1,
                      Supplier: p.supplier?.companyName || "",
                      Department: p.department,
                      ExpectedDelivery: formatDate(p.expectedDeliveryDate),
                      GrandTotal: p.grandTotal,
                      Status: p.status,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              {canManagePo && (
                <button
                  type="button"
                  onClick={() => {
                    setAmendPoId(null);
                    setShowModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Purchase Order
                </button>
              )}
            </>
          }
        />
      </div>

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {/* 6 Analytics KPIs */}
      <div className="no-print grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Total POs" value={kpis.total} icon={ShoppingCart} />
        <KpiCard
          label="Pending Approval"
          value={kpis.pending}
          icon={Clock}
          iconColor="text-amber-600 bg-amber-50"
        />
        <KpiCard
          label="Awaiting Delivery"
          value={kpis.awaitingDelivery}
          icon={Truck}
          iconColor="text-sky-600 bg-sky-50"
        />
        <KpiCard
          label="Completed"
          value={kpis.completed}
          icon={CheckCircle2}
          iconColor="text-emerald-600 bg-emerald-50"
        />
        <KpiCard
          label="Cancelled"
          value={kpis.cancelled}
          icon={XCircle}
          iconColor="text-rose-600 bg-rose-50"
        />
        <KpiCard
          label="Total PO Value"
          value={formatCurrency(kpis.totalVal)}
          icon={IndianRupee}
          iconColor="text-indigo-600 bg-indigo-50"
        />
      </div>

      {/* Filter Bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 justify-between shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Search by PO number, supplier, or department..."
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
          <option value="">All PO Statuses</option>
          {[
            "Draft",
            "Pending Approval",
            "Approved",
            "Sent to Supplier",
            "Acknowledged",
            "Partially Received",
            "Fully Received",
            "Closed",
            "Cancelled",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* PO Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200">
          <LoadingSkeleton rows={6} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No purchase orders found"
          description="Create a direct Purchase Order or convert an approved Purchase Requisition."
        />
      ) : (
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort("poNumber")}>
                    <span className="inline-flex items-center gap-1">
                      PO Number <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                  <th className="px-4 py-3">Supplier</th>
                  <th
                    className="px-4 py-3 cursor-pointer"
                    onClick={() => toggleSort("expectedDeliveryDate")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Dept & Delivery <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                  <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort("grandTotal")}>
                    <span className="inline-flex items-center gap-1">
                      Grand Total <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((po) => {
                  const isOverdue =
                    ["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(
                      po.status
                    ) && new Date(po.expectedDeliveryDate) < new Date();
                  return (
                    <tr key={po._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {po.poNumber}{" "}
                          <span className="text-[10px] font-normal text-slate-400">
                            v{po.versionNumber || 1}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {po.requisition?.requisitionNumber
                            ? `Ref: ${po.requisition.requisitionNumber}`
                            : formatDate(po.orderDate)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">
                          {po.supplier?.companyName || "Supplier"}
                        </p>
                        <p className="text-[11px] text-slate-500">{po.paymentTerms}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{po.department}</p>
                        <p className={`text-[11px] ${isOverdue ? "text-rose-600 font-bold" : "text-slate-500"}`}>
                          Due: {formatDate(po.expectedDeliveryDate)} {isOverdue ? "(OVERDUE)" : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{formatCurrency(po.grandTotal)}</p>
                        <p className="text-[10px] text-slate-500">GST: {formatCurrency(po.gstTotal)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={po.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedPo(po)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          View / PDF
                        </button>
                        {canManagePo &&
                          !["Closed", "Cancelled", "Fully Received"].includes(po.status) && (
                            <button
                              type="button"
                              onClick={() => {
                                setAmendPoId(po._id);
                                setForm({
                                  supplierId: po.supplier?._id || po.supplier,
                                  requisitionId: po.requisition?._id || "",
                                  quotationId: po.quotation || "",
                                  department: po.department,
                                  expectedDeliveryDate: String(po.expectedDeliveryDate).slice(0, 10),
                                  deliveryAddress: po.deliveryAddress,
                                  billingAddress: po.billingAddress || "ProcureX Corporate HQ",
                                  currency: po.currency || "INR",
                                  paymentTerms: po.paymentTerms,
                                  termsAndConditions: po.termsAndConditions || "",
                                  taxType: po.taxType,
                                  priceInclusiveOfTax: po.priceInclusiveOfTax,
                                  shippingCharges: po.shippingCharges || 0,
                                  tdsRate: po.tdsRate || 0,
                                  notes: "",
                                  submitForApproval: false,
                                  items: po.items.map((it) => ({ ...it })),
                                });
                                setShowModal(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" /> Amend
                            </button>
                          )}
                        {canManagePo && po.status === "Draft" && (
                          <button
                            type="button"
                            onClick={async () => {
                              await submitPurchaseOrder(po._id);
                              loadData();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Submit
                          </button>
                        )}
                        {canManagePo && po.status === "Approved" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(po._id, "Sent to Supplier")}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
                          >
                            Send to Supplier
                          </button>
                        )}
                        {canManagePo && po.status === "Sent to Supplier" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(po._id, "Acknowledged")}
                            className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-semibold cursor-pointer"
                          >
                            Acknowledged
                          </button>
                        )}
                        {canManagePo &&
                          ["Sent to Supplier", "Acknowledged", "Partially Received"].includes(
                            po.status
                          ) && (
                            <button
                              type="button"
                              onClick={() => navigate("/goods-receipts")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                            >
                              <PackageCheck className="w-3 h-3" /> Receive GRN
                            </button>
                          )}
                        {canManagePo && !["Closed", "Cancelled", "Fully Received"].includes(po.status) && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(po)}
                            className="px-2 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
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

      {/* Create / Amend PO Modal */}
      {showModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {amendPoId ? "Amend Purchase Order (Creates New Version)" : "Create Purchase Order"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePo} className="space-y-4 text-xs">
              {!amendPoId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <select
                    value={form.requisitionId}
                    onChange={(e) => {
                      const pr = approvedReqs.find((r) => r._id === e.target.value);
                      if (pr) {
                        setForm({
                          ...form,
                          requisitionId: pr._id,
                          department: pr.department,
                          expectedDeliveryDate: String(pr.requiredDeliveryDate).slice(0, 10),
                          items: pr.items.map((it) => ({
                            product: it.product || "",
                            itemName: it.itemName,
                            sku: it.sku || "",
                            unitOfMeasure: it.unitOfMeasure || "Units",
                            quantity: it.quantity,
                            unitPrice: it.estimatedUnitPrice,
                            discountPercent: 0,
                            gstRate: it.gstRate ?? 18,
                          })),
                        });
                      }
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">-- Convert Approved Requisition --</option>
                    {approvedReqs.map((r) => (
                      <option key={r._id} value={r._id}>
                        {r.requisitionNumber} — {r.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={form.quotationId}
                    onChange={(e) => {
                      const q = awardedQuotations.find((x) => x._id === e.target.value);
                      if (q) {
                        setForm({
                          ...form,
                          quotationId: q._id,
                          rfqId: q.rfq?._id || q.rfq,
                          supplierId: q.supplier?._id || q.supplier,
                          paymentTerms: q.paymentTerms || "Net 30",
                          items: q.items.map((it) => ({
                            product: it.product || "",
                            itemName: it.itemName,
                            sku: it.sku || "",
                            unitOfMeasure: it.unitOfMeasure || "Units",
                            quantity: it.quantity,
                            unitPrice: it.unitPrice,
                            discountPercent: it.discountPercent || 0,
                            gstRate: it.gstRate ?? 18,
                          })),
                        });
                      }
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">-- Or Load Awarded Quotation --</option>
                    {awardedQuotations.map((q) => (
                      <option key={q._id} value={q._id}>
                        {q.quotationNumber} — {q.supplier?.companyName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  disabled={Boolean(amendPoId)}
                  value={form.supplierId}
                  onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select Active Verified Supplier *</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.companyName} ({s.supplierCode})
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Department *"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={form.expectedDeliveryDate}
                  onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Delivery Address"
                  value={form.deliveryAddress}
                  onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Billing Address"
                  value={form.billingAddress}
                  onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="px-2 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    placeholder="Shipping ₹"
                    value={form.shippingCharges}
                    onChange={(e) => setForm({ ...form, shippingCharges: Number(e.target.value) })}
                    className="px-2 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800">Order Line Items</span>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, items: [...form.items, { ...emptyPoItem }] })}
                    className="text-teal-700 font-bold hover:underline cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>

                {form.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-2.5 rounded-lg border border-slate-200 items-center"
                  >
                    <select
                      value={item.product || ""}
                      onChange={(e) => {
                        const prod = products.find((p) => p._id === e.target.value);
                        const next = [...form.items];
                        if (prod) {
                          next[idx] = {
                            ...next[idx],
                            product: prod._id,
                            itemName: prod.name,
                            sku: prod.sku,
                            unitOfMeasure: prod.unitOfMeasure,
                            unitPrice: prod.estimatedUnitPrice,
                            gstRate: prod.defaultGstRate ?? 18,
                          };
                        } else next[idx].product = "";
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-3 px-2 py-1.5 rounded border border-slate-200 bg-white"
                    >
                      <option value="">Catalog / Custom</option>
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.sku} - {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="Item Name"
                      value={item.itemName}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].itemName = e.target.value;
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-3 px-2 py-1.5 rounded border border-slate-200"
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
                      className="sm:col-span-1 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={item.unitPrice}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].unitPrice = Number(e.target.value);
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-2 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={item.discountPercent}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].discountPercent = Number(e.target.value);
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-1 px-2 py-1.5 rounded border border-slate-200"
                    />
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={item.gstRate}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].gstRate = Number(e.target.value);
                        setForm({ ...form, items: next });
                      }}
                      className="sm:col-span-1 px-2 py-1.5 rounded border border-slate-200"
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

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 text-right font-semibold text-slate-700">
                  <div>Subtotal: {formatCurrency(totals.subtotal)}</div>
                  <div>Disc: -{formatCurrency(totals.discountTotal)}</div>
                  <div>GST: {formatCurrency(totals.gstTotal)}</div>
                  <div>Shipping: {formatCurrency(totals.shipping)}</div>
                  <div className="font-extrabold text-slate-900">
                    Grand Total: {formatCurrency(totals.grandTotal)}
                  </div>
                </div>
              </div>

              <textarea
                rows={2}
                placeholder={amendPoId ? "Amendment summary / reason *" : "Terms & Conditions"}
                value={amendPoId ? form.notes : form.termsAndConditions}
                onChange={(e) =>
                  setForm({
                    ...form,
                    [amendPoId ? "notes" : "termsAndConditions"]: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />

              <div className="flex justify-end gap-2">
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
                  {amendPoId ? "Save Amendment" : "Generate Purchase Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable PO Document & Inline Approval Modal */}
      {selectedPo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto">
            <div className="no-print flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Purchase Order — {selectedPo.poNumber} (v{selectedPo.versionNumber || 1})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPo(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">ProcureX Purchase Order</h2>
                  <p className="text-slate-500">Order No: {selectedPo.poNumber}</p>
                  <p className="text-slate-500">Order Date: {formatDate(selectedPo.orderDate)}</p>
                  <p className="text-slate-500">Ship To: {selectedPo.deliveryAddress}</p>
                  <p className="text-slate-500">
                    Bill To: {selectedPo.billingAddress || "ProcureX Corporate HQ"}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="font-bold text-slate-900">{selectedPo.supplier?.companyName}</p>
                  <p className="text-slate-500">GSTIN: {selectedPo.supplier?.gstin || "N/A"}</p>
                  <p className="text-slate-500">Terms: {selectedPo.paymentTerms}</p>
                  <p className="text-slate-500">Currency: {selectedPo.currency || "INR"}</p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 font-semibold">
                    <tr>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Ordered / Accepted</th>
                      <th className="px-3 py-2">Unit Price</th>
                      <th className="px-3 py-2">GST</th>
                      <th className="px-3 py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPo.items.map((it, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{it.itemName}</td>
                        <td className="px-3 py-2">
                          {it.quantity} / {it.acceptedQuantity || 0}
                        </td>
                        <td className="px-3 py-2">{formatCurrency(it.unitPrice)}</td>
                        <td className="px-3 py-2">{it.gstRate}%</td>
                        <td className="px-3 py-2 text-right font-bold">
                          {formatCurrency(it.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between items-start gap-4">
                <p className="text-[11px] text-slate-500 max-w-md">
                  <strong>Terms:</strong> {selectedPo.termsAndConditions}
                </p>
                <div className="w-64 space-y-1 text-right">
                  <p>Subtotal: {formatCurrency(selectedPo.subtotal)}</p>
                  <p>Discounts: -{formatCurrency(selectedPo.discountTotal)}</p>
                  <p>GST: {formatCurrency(selectedPo.gstTotal)}</p>
                  {selectedPo.shippingCharges > 0 && (
                    <p>Shipping: {formatCurrency(selectedPo.shippingCharges)}</p>
                  )}
                  <p className="text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                    Grand Total: {formatCurrency(selectedPo.grandTotal)}
                  </p>
                </div>
              </div>

              {canApprovePo && selectedPo.status === "Pending Approval" && (
                <div className="no-print flex gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={async () => {
                      await decidePurchaseOrder(selectedPo._id, {
                        action: "Approved",
                        comments: "Approved from PO Console",
                      });
                      setBanner({ type: "success", text: `${selectedPo.poNumber} approved.` });
                      setSelectedPo(null);
                      loadData();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Approve PO
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const reason = window.prompt("Rejection reason:") || "";
                      if (!reason.trim()) return;
                      await decidePurchaseOrder(selectedPo._id, {
                        action: "Rejected",
                        comments: reason,
                      });
                      setSelectedPo(null);
                      loadData();
                    }}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-bold cursor-pointer"
                  >
                    Reject PO
                  </button>
                </div>
              )}

              <div className="no-print border-t border-slate-200 pt-3 space-y-1">
                <p className="font-bold text-slate-800">Version & Amendment History</p>
                {(selectedPo.changeHistory || []).map((c, idx) => (
                  <p key={idx} className="text-[11px] text-slate-600">
                    • {formatDate(c.timestamp)} (v{c.version || 1}) — {c.changedByName}: {c.summary}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Purchase Order"
        message={`Cancel ${cancelTarget?.poNumber}? Any committed departmental budget will be released safely.`}
        confirmLabel="Cancel PO"
        danger
        onConfirm={() => {
          handleStatusChange(cancelTarget._id, "Cancelled");
          setCancelTarget(null);
        }}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};

export default UserCard;
