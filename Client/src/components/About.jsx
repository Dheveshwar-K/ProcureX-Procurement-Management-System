import { useEffect, useMemo, useState } from "react";
import {
  getInvoices,
  createInvoice,
  runThreeWayMatch,
  verifyInvoice,
  getPayments,
  recordPayment,
  getBudgets,
  createBudget,
  updateBudget,
  transferBudget,
  getPurchaseOrders,
} from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  normalizeRoleClient,
  offsetIsoDate,
  roundMoney,
  exportToCsv,
} from "../lib/utils";
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  ToastBanner,
  EmptyState,
  LoadingSkeleton,
} from "./ui/card";
import {
  Receipt,
  GitCompare,
  CreditCard,
  Wallet,
  Plus,
  X,
  ShieldCheck,
  ArrowLeftRight,
  Download,
  AlertTriangle,
  IndianRupee,
  TrendingUp,
  History,
} from "lucide-react";

const About = ({ user, initialTab = "invoices" }) => {
  const [tab, setTab] = useState(initialTab);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [showInvModal, setShowInvModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [reviseBudget, setReviseBudget] = useState(null);
  const [historyBudget, setHistoryBudget] = useState(null);
  const [reviseAmt, setReviseAmt] = useState(0);
  const [reviseReason, setReviseReason] = useState("");

  const [invForm, setInvForm] = useState(() => ({
    invoiceNumber: "",
    purchaseOrderId: "",
    supplierId: "",
    invoiceDate: offsetIsoDate(0),
    dueDate: offsetIsoDate(30),
    taxType: "CGST_SGST",
    tdsRate: 0,
    items: [],
  }));

  const [payForm, setPayForm] = useState(() => ({
    invoiceId: "",
    amount: 0,
    paymentDate: offsetIsoDate(0),
    paymentMethod: "NEFT",
    referenceNumber: "",
    notes: "",
  }));

  const [budgetForm, setBudgetForm] = useState({
    budgetName: "",
    department: "Operations",
    costCenter: "CC-101",
    financialPeriod: "FY2026-27",
    allocatedAmount: 500000,
    warningThresholdPercent: 80,
  });

  const [transferForm, setTransferForm] = useState({
    fromBudgetId: "",
    toBudgetId: "",
    amount: 0,
    reason: "",
  });

  const role = normalizeRoleClient(user?.role);
  const isFinance = ["super_admin", "finance_manager"].includes(role);
  const canCreateInvoice = ["super_admin", "finance_manager", "procurement_manager"].includes(role);

  const loadData = async () => {
    try {
      setLoading(true);
      const [invRes, payRes, budRes, poRes] = await Promise.all([
        getInvoices().catch(() => ({ invoices: [] })),
        getPayments().catch(() => ({ payments: [] })),
        getBudgets().catch(() => ({ budgets: [] })),
        getPurchaseOrders().catch(() => ({ purchaseOrders: [] })),
      ]);
      setInvoices(invRes.invoices || []);
      setPayments(payRes.payments || []);
      setBudgets(budRes.budgets || []);
      setPurchaseOrders(
        (poRes.purchaseOrders || []).filter((p) => !["Draft", "Cancelled"].includes(p.status))
      );
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load finance data." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [invRes, payRes, budRes, poRes] = await Promise.all([
          getInvoices().catch(() => ({ invoices: [] })),
          getPayments().catch(() => ({ payments: [] })),
          getBudgets().catch(() => ({ budgets: [] })),
          getPurchaseOrders().catch(() => ({ purchaseOrders: [] })),
        ]);
        if (!active) return;
        setInvoices(invRes.invoices || []);
        setPayments(payRes.payments || []);
        setBudgets(budRes.budgets || []);
        setPurchaseOrders(
          (poRes.purchaseOrders || []).filter((p) => !["Draft", "Cancelled"].includes(p.status))
        );
      } catch (err) {
        if (active) setBanner({ type: "error", text: err.response?.data?.message || "Load failed." });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const budgetKpis = useMemo(() => {
    const allocated = roundMoney(budgets.reduce((s, b) => s + Number(b.allocatedAmount || 0), 0));
    const committed = roundMoney(budgets.reduce((s, b) => s + Number(b.committedAmount || 0), 0));
    const actual = roundMoney(budgets.reduce((s, b) => s + Number(b.actualSpent || 0), 0));
    const utilized = roundMoney(committed + actual);
    const available = roundMoney(allocated - utilized);
    const pct = allocated > 0 ? roundMoney((utilized / allocated) * 100) : 0;
    const alerts = budgets.filter(
      (b) => (b.utilizationPercent ?? 0) >= (b.warningThresholdPercent ?? 80)
    ).length;
    return { allocated, committed, actual, utilized, available, pct, alerts };
  }, [budgets]);

  const monthlySpendSeries = useMemo(() => {
    const map = {};
    for (const po of purchaseOrders) {
      const m = new Date(po.orderDate || po.createdAt).toISOString().slice(0, 7);
      map[m] = roundMoney((map[m] || 0) + Number(po.grandTotal || 0));
    }
    return Object.entries(map)
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [purchaseOrders]);

  const handlePickPoForInvoice = (poId) => {
    const po = purchaseOrders.find((p) => p._id === poId);
    if (!po) return;
    setInvForm({
      ...invForm,
      purchaseOrderId: po._id,
      supplierId: po.supplier?._id || po.supplier,
      taxType: po.taxType || "CGST_SGST",
      items: po.items.map((it) => ({
        itemName: it.itemName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercent: it.discountPercent || 0,
        gstRate: it.gstRate ?? 18,
      })),
    });
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    try {
      await createInvoice(invForm);
      setBanner({ type: "success", text: "Supplier invoice recorded. Run 3-way match to verify." });
      setShowInvModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Invoice creation failed." });
    }
  };

  const handleRunMatch = async (id) => {
    try {
      const res = await runThreeWayMatch(id);
      setBanner({
        type: res.invoice?.threeWayMatch?.status === "Mismatch" ? "error" : "success",
        text: `3-Way Match Result: ${res.invoice?.threeWayMatch?.status} — ${res.invoice?.threeWayMatch?.notes}`,
      });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "3-Way match failed." });
    }
  };

  const handleVerifyInvoice = async (id, action) => {
    let rejectionReason = "";
    if (action === "Rejected") {
      rejectionReason = window.prompt("Enter rejection reason:") || "";
      if (!rejectionReason.trim()) return;
    }
    try {
      await verifyInvoice(id, { action, rejectionReason });
      setBanner({ type: "success", text: `Invoice ${action.toLowerCase()} successfully.` });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Verification failed." });
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await recordPayment(payForm);
      setBanner({ type: "success", text: "Payment recorded and invoice balance updated." });
      setShowPayModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Payment recording failed." });
    }
  };

  const handleCreateBudget = async (e) => {
    e.preventDefault();
    try {
      await createBudget(budgetForm);
      setBanner({ type: "success", text: "Department budget allocated." });
      setShowBudgetModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Budget creation failed." });
    }
  };

  const handleReviseBudget = async (e) => {
    e.preventDefault();
    try {
      await updateBudget(reviseBudget._id, {
        allocatedAmount: Number(reviseAmt),
        reason: reviseReason,
      });
      setBanner({ type: "success", text: "Budget allocation revised." });
      setReviseBudget(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Budget update failed." });
    }
  };

  const handleTransferBudget = async (e) => {
    e.preventDefault();
    try {
      await transferBudget(transferForm);
      setBanner({ type: "success", text: "Budget funds transferred successfully." });
      setShowTransferModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Transfer failed." });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={
          tab === "invoices"
            ? Receipt
            : tab === "three-way-matching"
            ? GitCompare
            : tab === "payments"
            ? CreditCard
            : Wallet
        }
        title="Financial Control, Budgets & 3-Way Matching"
        description="Enforce department budgets, perform automated PO-GRN-Invoice matching, and settle supplier payables."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-semibold">
              {[
                { id: "budgets", label: "Budgets" },
                { id: "invoices", label: "Invoices" },
                { id: "three-way-matching", label: "3-Way Match" },
                { id: "payments", label: "Payments" },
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

            {canCreateInvoice && tab === "invoices" && (
              <button
                type="button"
                onClick={() => setShowInvModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Record Invoice
              </button>
            )}
            {isFinance && tab === "payments" && (
              <button
                type="button"
                onClick={() => setShowPayModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Record Payment
              </button>
            )}
            {tab === "budgets" && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    exportToCsv(
                      "procurex-budgets-report.csv",
                      budgets.map((b) => ({
                        BudgetCode: b.budgetCode || "",
                        Department: b.department,
                        CostCenter: b.costCenter || "CC-100",
                        FinancialYear: b.financialPeriod,
                        Allocated: b.allocatedAmount,
                        Committed: b.committedAmount,
                        ActualSpent: b.actualSpent,
                        Available: b.availableAmount,
                        UtilizationPercent: b.utilizationPercent,
                      }))
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Financial Report
                </button>
                {isFinance && budgets.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer Funds
                  </button>
                )}
                {isFinance && (
                  <button
                    type="button"
                    onClick={() => setShowBudgetModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Allocate Budget
                  </button>
                )}
              </>
            )}
          </div>
        }
      />

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200">
          <LoadingSkeleton rows={5} />
        </div>
      ) : null}

      {!loading && tab === "budgets" && (
        <div className="space-y-6">
          {/* 6 Budget KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <KpiCard label="Total Allocated" value={formatCurrency(budgetKpis.allocated)} icon={Wallet} />
            <KpiCard
              label="Total Utilized"
              value={formatCurrency(budgetKpis.utilized)}
              icon={IndianRupee}
              iconColor="text-indigo-600 bg-indigo-50"
            />
            <KpiCard
              label="Available Balance"
              value={formatCurrency(budgetKpis.available)}
              icon={TrendingUp}
              iconColor="text-emerald-600 bg-emerald-50"
            />
            <KpiCard
              label="Pending Commitments"
              value={formatCurrency(budgetKpis.committed)}
              icon={Receipt}
              iconColor="text-amber-600 bg-amber-50"
            />
            <KpiCard label="Utilization %" value={`${budgetKpis.pct}%`} icon={Wallet} />
            <KpiCard
              label="Over-Threshold Alerts"
              value={budgetKpis.alerts}
              icon={AlertTriangle}
              iconColor="text-rose-600 bg-rose-50"
            />
          </div>

          {/* Budget vs Actual Chart + Monthly Spend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Department Budget vs Actual + Committed</h2>
              <div className="space-y-3">
                {budgets.map((b) => {
                  const usedPct = b.utilizationPercent ?? 0;
                  return (
                    <div key={b._id} className="text-xs space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>
                          {b.department} ({b.costCenter || "CC-100"})
                        </span>
                        <span>
                          {formatCurrency(b.committedAmount + b.actualSpent)} /{" "}
                          {formatCurrency(b.allocatedAmount)} ({usedPct}%)
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                        <div
                          className="h-full bg-indigo-600"
                          title="Actual Spent"
                          style={{
                            width: `${Math.min(
                              (b.actualSpent / Math.max(b.allocatedAmount, 1)) * 100,
                              100
                            )}%`,
                          }}
                        />
                        <div
                          className="h-full bg-amber-400"
                          title="Committed POs"
                          style={{
                            width: `${Math.min(
                              (b.committedAmount / Math.max(b.allocatedAmount, 1)) * 100,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                {budgets.length === 0 && (
                  <p className="text-xs text-slate-400 py-6 text-center">No budget data yet.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Monthly Spending Velocity</h2>
              <div className="flex items-end gap-3 h-36 pt-4">
                {monthlySpendSeries.map((m) => {
                  const max = Math.max(...monthlySpendSeries.map((x) => x.total), 1);
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[10px] font-semibold text-slate-600">
                        {formatCurrency(m.total).replace(".00", "")}
                      </span>
                      <div className="w-full bg-slate-100 rounded-t-lg h-20 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-gradient-to-t from-teal-600 to-sky-500 rounded-t-lg"
                          style={{ height: `${Math.max((m.total / max) * 100, 10)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-slate-500">{m.month}</span>
                    </div>
                  );
                })}
                {monthlySpendSeries.length === 0 && (
                  <p className="text-xs text-slate-400 m-auto">No monthly PO spending recorded.</p>
                )}
              </div>
            </div>
          </div>

          {/* Budget Cards */}
          {budgets.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No departmental budgets configured"
              description="Allocate budgets by department and cost center to enforce spend guardrails."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {budgets.map((b) => {
                const util = b.utilizationPercent ?? 0;
                const warn = util >= b.warningThresholdPercent;
                return (
                  <div
                    key={b._id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-teal-600">
                          {b.budgetCode || "BUD"} • {b.financialPeriod} • {b.costCenter || "CC-100"}
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900">{b.department}</h3>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          warn ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {util}% Used
                      </span>
                    </div>

                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          util >= 95 ? "bg-rose-500" : warn ? "bg-amber-500" : "bg-teal-500"
                        }`}
                        style={{ width: `${Math.min(util, 100)}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-[10px] text-slate-500">Allocated</p>
                        <p className="font-bold text-slate-900">{formatCurrency(b.allocatedAmount)}</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-[10px] text-slate-500">Committed</p>
                        <p className="font-bold text-amber-700">{formatCurrency(b.committedAmount)}</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-[10px] text-slate-500">Actual Spent</p>
                        <p className="font-bold text-indigo-700">{formatCurrency(b.actualSpent)}</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-[10px] text-slate-500">Available</p>
                        <p className="font-bold text-emerald-700">{formatCurrency(b.availableAmount)}</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setHistoryBudget(b)}
                        className="inline-flex items-center justify-center gap-1 flex-1 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" /> Audit
                      </button>
                      {isFinance && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviseBudget(b);
                            setReviseAmt(b.allocatedAmount);
                            setReviseReason("");
                          }}
                          className="flex-1 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                        >
                          Revise
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!loading && (tab === "invoices" || tab === "three-way-matching") && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Supplier & PO</th>
                  <th className="px-4 py-3">Total / Outstanding</th>
                  <th className="px-4 py-3">3-Way Match</th>
                  <th className="px-4 py-3">Status</th>
                  {isFinance && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{inv.invoiceNumber}</p>
                      <p className="text-[11px] text-slate-500">
                        Due: {formatDate(inv.dueDate)}
                        {inv.isOverdue && <span className="ml-1 text-rose-600 font-bold">• OVERDUE</span>}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{inv.supplier?.companyName}</p>
                      <p className="text-[11px] text-slate-500">PO: {inv.purchaseOrder?.poNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{formatCurrency(inv.totalAmount)}</p>
                      <p className="text-[11px] text-slate-500">
                        Bal: {formatCurrency(inv.outstandingAmount)}
                      </p>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <StatusBadge status={inv.threeWayMatch?.status || "Not Run"} />
                      {inv.threeWayMatch?.notes && (
                        <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">
                          {inv.threeWayMatch.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.status} />
                    </td>
                    {isFinance && (
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {!["Paid", "Rejected"].includes(inv.status) && (
                          <button
                            type="button"
                            onClick={() => handleRunMatch(inv._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white font-semibold cursor-pointer"
                          >
                            <GitCompare className="w-3 h-3" /> 3-Way Match
                          </button>
                        )}
                        {["Pending", "Under Verification"].includes(inv.status) && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleVerifyInvoice(inv._id, "Approved")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                            >
                              <ShieldCheck className="w-3 h-3" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyInvoice(inv._id, "Rejected")}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No supplier invoices recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && tab === "payments" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-800 font-medium">
            Payment Management tracks verified settlement references and updates invoice balances (external bank APIs are not auto-executed).
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Payment #</th>
                  <th className="px-4 py-3">Invoice & Supplier</th>
                  <th className="px-4 py-3">Method & Reference</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{p.paymentNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{p.invoice?.invoiceNumber}</p>
                      <p className="text-[11px] text-slate-500">{p.supplier?.companyName}</p>
                    </td>
                    <td className="px-4 py-3">
                      {p.paymentMethod} • Ref: <span className="font-mono">{p.referenceNumber}</span>
                    </td>
                    <td className="px-4 py-3">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                      {formatCurrency(p.amount)}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No payment records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      {historyBudget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-3 text-xs">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <h3 className="text-base font-bold text-slate-900">
                Budget Audit Trail — {historyBudget.department}
              </h3>
              <button type="button" onClick={() => setHistoryBudget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(historyBudget.modificationHistory || []).map((m, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="font-bold text-slate-900">
                    {formatCurrency(m.previousAmount)} → {formatCurrency(m.newAmount)}
                  </p>
                  <p className="text-slate-600">{m.reason}</p>
                  <p className="text-[10px] text-slate-400">
                    {m.modifiedByName} • {formatDate(m.timestamp)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Transfer Department Budget</h3>
            <form onSubmit={handleTransferBudget} className="space-y-3">
              <select
                required
                value={transferForm.fromBudgetId}
                onChange={(e) => setTransferForm({ ...transferForm, fromBudgetId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">From Source Budget *</option>
                {budgets.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.department} (Avail: {formatCurrency(b.availableAmount)})
                  </option>
                ))}
              </select>
              <select
                required
                value={transferForm.toBudgetId}
                onChange={(e) => setTransferForm({ ...transferForm, toBudgetId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">To Target Budget *</option>
                {budgets.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.department}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                required
                placeholder="Transfer Amount (₹)"
                value={transferForm.amount}
                onChange={(e) => setTransferForm({ ...transferForm, amount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <input
                required
                placeholder="Justification *"
                value={transferForm.reason}
                onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Transfer Funds
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInvModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Record Supplier Invoice</h3>
              <button type="button" onClick={() => setShowInvModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  required
                  value={invForm.purchaseOrderId}
                  onChange={(e) => handlePickPoForInvoice(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select Purchase Order *</option>
                  {purchaseOrders.map((po) => (
                    <option key={po._id} value={po._id}>
                      {po.poNumber} — {po.supplier?.companyName} ({formatCurrency(po.grandTotal)})
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Supplier Invoice # *"
                  value={invForm.invoiceNumber}
                  onChange={(e) =>
                    setInvForm({ ...invForm, invoiceNumber: e.target.value.toUpperCase() })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
                <input
                  type="date"
                  required
                  value={invForm.invoiceDate}
                  onChange={(e) => setInvForm({ ...invForm, invoiceDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={invForm.dueDate}
                  onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              {invForm.items.length > 0 && (
                <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50">
                  <p className="font-bold">Invoiced Line Items</p>
                  {invForm.items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-5 font-medium truncate">{it.itemName}</span>
                      <input
                        type="number"
                        min={1}
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...invForm.items];
                          next[idx].quantity = Number(e.target.value);
                          setInvForm({ ...invForm, items: next });
                        }}
                        className="col-span-2 px-2 py-1 rounded border border-slate-200 bg-white"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.unitPrice}
                        onChange={(e) => {
                          const next = [...invForm.items];
                          next[idx].unitPrice = Number(e.target.value);
                          setInvForm({ ...invForm, items: next });
                        }}
                        className="col-span-3 px-2 py-1 rounded border border-slate-200 bg-white"
                      />
                      <input
                        type="number"
                        min={0}
                        max={28}
                        value={it.gstRate}
                        onChange={(e) => {
                          const next = [...invForm.items];
                          next[idx].gstRate = Number(e.target.value);
                          setInvForm({ ...invForm, items: next });
                        }}
                        className="col-span-2 px-2 py-1 rounded border border-slate-200 bg-white"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInvModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Save Supplier Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Record Supplier Payment</h3>
            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <select
                required
                value={payForm.invoiceId}
                onChange={(e) => {
                  const inv = invoices.find((i) => i._id === e.target.value);
                  setPayForm({
                    ...payForm,
                    invoiceId: e.target.value,
                    amount: inv ? inv.outstandingAmount : 0,
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Select Approved Invoice *</option>
                {invoices
                  .filter((i) => ["Approved", "Partially Paid", "Overdue"].includes(i.status))
                  .map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.invoiceNumber} — {i.supplier?.companyName} (Bal:{" "}
                      {formatCurrency(i.outstandingAmount)})
                    </option>
                  ))}
              </select>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                placeholder="Payment Amount (₹)"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option>NEFT</option>
                <option>RTGS</option>
                <option>IMPS</option>
                <option>Cheque</option>
                <option>Wire Transfer</option>
                <option>UPI Corporate</option>
              </select>
              <input
                required
                placeholder="UTR / Reference Number *"
                value={payForm.referenceNumber}
                onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBudgetModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Allocate Department Budget</h3>
            <form onSubmit={handleCreateBudget} className="space-y-3 text-xs">
              <input
                placeholder="Budget Name (e.g. Operations FY26-27)"
                value={budgetForm.budgetName}
                onChange={(e) => setBudgetForm({ ...budgetForm, budgetName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <input
                required
                placeholder="Department *"
                value={budgetForm.department}
                onChange={(e) => setBudgetForm({ ...budgetForm, department: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Cost Center (CC-101)"
                  value={budgetForm.costCenter}
                  onChange={(e) => setBudgetForm({ ...budgetForm, costCenter: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  required
                  placeholder="FY2026-27"
                  value={budgetForm.financialPeriod}
                  onChange={(e) => setBudgetForm({ ...budgetForm, financialPeriod: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="number"
                min={0}
                required
                placeholder="Allocated Amount (₹)"
                value={budgetForm.allocatedAmount}
                onChange={(e) =>
                  setBudgetForm({ ...budgetForm, allocatedAmount: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Allocate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviseBudget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Revise Budget: {reviseBudget.department}
            </h3>
            <form onSubmit={handleReviseBudget} className="space-y-3 text-xs">
              <input
                type="number"
                min={0}
                required
                value={reviseAmt}
                onChange={(e) => setReviseAmt(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <input
                required
                placeholder="Modification Reason *"
                value={reviseReason}
                onChange={(e) => setReviseReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviseBudget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Save Revision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default About;
