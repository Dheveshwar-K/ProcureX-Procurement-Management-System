import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboardSummary, seedDemoProcurementData } from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  STATUS_STYLES,
  ROLE_LABELS,
  normalizeRoleClient,
} from "../lib/utils";
import {
  ShoppingCart,
  ClipboardList,
  CheckCircle2,
  IndianRupee,
  Building2,
  Clock,
  Truck,
  Receipt,
  Wallet,
  TrendingUp,
  AlertTriangle,
  Database,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import heroCommandImg from "../assets/archive_2b485b_0.jpg";
import spendShieldImg from "../assets/id-9c17-0-image.jpg";
import leadProcurementAvatar from "../assets/5653cff4-b9a1-5c1e-a491-4a4b5768adb2.jpg";
import financeLeadAvatar from "../assets/44f4fabc.jpg";
import opsLeadAvatar from "../assets/REF5942007.jpg";
import itLeadAvatar from "../assets/output_5989fa_final_ready.jpg";
import analystAvatar from "../assets/881176953506381191.jpg";

const COMMAND_DESK_TEAM = [
  {
    name: "Procurement Control",
    role: "Sourcing & PO Approvals",
    avatar: leadProcurementAvatar,
    to: "/approvals",
    badge: "Active",
  },
  {
    name: "Finance & 3-Way Match",
    role: "Invoice & Budget Guard",
    avatar: financeLeadAvatar,
    to: "/three-way-matching",
    badge: "Verified",
  },
  {
    name: "Operations & GRN",
    role: "Deliveries & Receiving",
    avatar: opsLeadAvatar,
    to: "/goods-receipts",
    badge: "Live",
  },
  {
    name: "Catalog & Inventory",
    role: "Materials & Reorder Alerts",
    avatar: itLeadAvatar,
    to: "/products",
    badge: "Synced",
  },
  {
    name: "RFQ Intelligence",
    role: "Vendor Bids & Contracts",
    avatar: analystAvatar,
    to: "/rfqs",
    badge: "Ready",
  },
];

const DashBoard = ({ user }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [seeding, setSeeding] = useState(false);

  const role = normalizeRoleClient(user?.role);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await getDashboardSummary();
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load dashboard telemetry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "ProcureX – Enterprise Procurement Dashboard";
    let active = true;
    (async () => {
      try {
        const res = await getDashboardSummary();
        if (active) {
          setData(res);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Failed to load dashboard telemetry.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSeed = async () => {
    try {
      setSeeding(true);
      await seedDemoProcurementData();
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || "Demo initialization failed.");
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-44 rounded-3xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/60 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center justify-between">
        <span>{error}</span>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const k = data?.kpis || {};
  const a = data?.analytics || {};
  const op = data?.operational || {};

  const kpiCards = [
    {
      label: "Total Purchase Orders",
      value: k.totalPurchaseOrders ?? 0,
      sub: `Avg PO: ${formatCurrency(k.averagePoValue)}`,
      icon: ShoppingCart,
      color: "text-teal-600 bg-teal-50",
      accent: "hover:border-teal-300",
    },
    {
      label: "Pending Requisitions",
      value: k.pendingPurchaseRequisitions ?? 0,
      sub: `${k.approvedRequisitions ?? 0} approved`,
      icon: ClipboardList,
      color: "text-amber-600 bg-amber-50",
      accent: "hover:border-amber-300",
    },
    {
      label: "Total Procurement Spend",
      value: formatCurrency(k.totalProcurementSpending),
      sub: "Across active POs",
      icon: IndianRupee,
      color: "text-indigo-600 bg-indigo-50",
      accent: "hover:border-indigo-300",
    },
    {
      label: "Active Suppliers",
      value: k.activeSuppliers ?? 0,
      sub: "Verified & onboarded",
      icon: Building2,
      color: "text-sky-600 bg-sky-50",
      accent: "hover:border-sky-300",
    },
    {
      label: "Pending Approvals",
      value: k.pendingApprovals ?? 0,
      sub: "PRs + POs awaiting sign-off",
      icon: Clock,
      color: "text-orange-600 bg-orange-50",
      accent: "hover:border-orange-300",
    },
    {
      label: "Pending Deliveries",
      value: k.pendingDeliveries ?? 0,
      sub: `${k.overdueDeliveriesCount ?? 0} overdue`,
      icon: Truck,
      color: "text-cyan-600 bg-cyan-50",
      accent: "hover:border-cyan-300",
    },
    {
      label: "Outstanding Invoices",
      value: formatCurrency(k.outstandingInvoiceTotal),
      sub: `${k.outstandingInvoicesCount ?? 0} open invoices`,
      icon: Receipt,
      color: "text-rose-600 bg-rose-50",
      accent: "hover:border-rose-300",
    },
    {
      label: "Budget Utilization",
      value: `${k.budgetUtilization ?? 0}%`,
      sub: `Avail: ${formatCurrency(k.availableBudget)} / ${formatCurrency(k.totalBudget)}`,
      icon: Wallet,
      color: "text-emerald-600 bg-emerald-50",
      accent: "hover:border-emerald-300",
    },
  ];

  const maxMonthly = Math.max(...(a.monthlySpending || []).map((m) => m.spend), 1);
  const maxDept = Math.max(...(a.departmentSpending || []).map((d) => d.amount), 1);
  const maxSup = Math.max(...(a.supplierSpending || []).map((s) => s.amount), 1);

  return (
    <div className="space-y-6">
      {/* Premium Animated Hero Command Banner with 3D Isometric Artwork */}
      <section className="px-animate-fade-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 text-white p-6 lg:p-8 shadow-lg border border-slate-800">
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 right-1/4 w-72 h-72 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 text-[11px] font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                {ROLE_LABELS[role]} Workspace • {user?.department || "Enterprise"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Live Source-to-Pay Sync
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              Enterprise Procurement{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-sky-400">
                Command Center
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Real-time database intelligence across purchase requisitions, competitive RFQs,
              purchase orders, inspected goods receipts, three-way invoice matching, and budgets.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/requisitions"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 hover:from-teal-400 hover:to-sky-400 text-slate-950 text-xs font-extrabold shadow-md shadow-teal-500/20 transition-all duration-200 hover:-translate-y-0.5"
              >
                + New Requisition <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={loadDashboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-semibold transition-all duration-200 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Telemetry
              </button>
              {role === "super_admin" && (k.totalPurchaseOrders ?? 0) === 0 && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeed}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold transition-all duration-200 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  {seeding ? "Initializing..." : "Initialize Sample Data"}
                </button>
              )}
            </div>
          </div>

          {/* Floating 3D Isometric Command Desk Illustration */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="px-animate-float relative rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl bg-white/10 backdrop-blur-sm max-w-md w-full group">
              <img
                src={heroCommandImg}
                alt="ProcureX 3D Isometric Procurement Operations Desk"
                className="w-full h-52 sm:h-56 object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-slate-950/80 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/15 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white">ProcureX Control Desk</p>
                  <p className="text-[10px] text-teal-300 font-medium">
                    {k.activeSuppliers ?? 0} Active Suppliers • {k.pendingApprovals ?? 0} Pending Approvals
                  </p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-400/30">
                  Live DB
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Staggered Animated KPI Grid (All 12 KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`px-animate-fade-up group bg-white rounded-2xl border border-slate-200 p-4 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md ${card.accent} flex items-start justify-between gap-3`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">
                  {card.label}
                </p>
                <p className="text-xl font-extrabold text-slate-900 mt-1 truncate">{card.value}</p>
                <p className="text-[11px] text-slate-500 mt-1 truncate">{card.sub}</p>
              </div>
              <div
                className={`p-2.5 rounded-xl shrink-0 transition-transform duration-300 group-hover:scale-110 ${card.color}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Animated 3D Smart Spend Shield + 3D Character Command Desk Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 3D Smart Spend Shield */}
        <div className="lg:col-span-4 px-animate-fade-up bg-gradient-to-br from-sky-50 via-teal-50/70 to-white rounded-2xl border border-teal-200/70 p-5 shadow-xs flex items-center gap-4 group hover:shadow-md transition-all duration-300">
          <div className="px-animate-float-soft shrink-0">
            <img
              src={spendShieldImg}
              alt="ProcureX 3D Spend Shield"
              className="w-22 h-22 rounded-2xl object-cover border-2 border-white shadow-md transition-transform duration-500 group-hover:scale-105"
            />
          </div>
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3" /> Smart Spend Shield
            </span>
            <h2 className="text-sm font-extrabold text-slate-900">
              Financial & 3-Way Guardrails
            </h2>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Available Budget: <strong>{formatCurrency(k.availableBudget)}</strong> • Open
              Payables: <strong>{formatCurrency(k.outstandingInvoiceTotal)}</strong>
            </p>
            <Link
              to="/three-way-matching"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline pt-0.5"
            >
              Open 3-Way Match Workbench →
            </Link>
          </div>
        </div>

        {/* Animated 3D Character Workspace Directory */}
        <div className="lg:col-span-8 px-animate-fade-up bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Procurement Operations Team Pods
              </h2>
              <p className="text-[11px] text-slate-500">
                Jump directly into specialized Source-to-Pay desks
              </p>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              5 Active Modules
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {COMMAND_DESK_TEAM.map((member, idx) => (
              <Link
                key={member.name}
                to={member.to}
                style={{ animationDelay: `${idx * 70}ms` }}
                className="group p-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 hover:bg-teal-50/50 hover:border-teal-300 transition-all duration-300 hover:-translate-y-1 hover:shadow-sm flex flex-col items-center text-center gap-2"
              >
                <div className="relative px-animate-float-soft" style={{ animationDelay: `${idx * 250}ms` }}>
                  <img
                    src={member.avatar}
                    alt={member.name}
                    className="w-13 h-13 rounded-2xl object-cover border-2 border-white shadow-sm transition-transform duration-300 group-hover:scale-110"
                  />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white absolute -bottom-0.5 -right-0.5" />
                </div>
                <div className="min-w-0 w-full">
                  <p className="text-[11px] font-extrabold text-slate-900 truncate">
                    {member.name}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">{member.role}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-white text-teal-700 border border-teal-200">
                  {member.badge}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Low Stock & Overdue Delivery Alert Strip */}
      {((k.lowStockCount ?? 0) > 0 || (k.overdueDeliveriesCount ?? 0) > 0) && (
        <div className="px-animate-fade-up bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
            <span>
              Operational Alerts: {k.lowStockCount ?? 0} product(s) at/below reorder level •{" "}
              {k.overdueDeliveriesCount ?? 0} overdue supplier delivery(ies).
            </span>
          </div>
          <div className="flex gap-3 font-bold">
            <Link to="/products" className="text-amber-800 hover:underline">
              Check Inventory →
            </Link>
            <Link to="/purchase-orders" className="text-amber-800 hover:underline">
              Check POs →
            </Link>
          </div>
        </div>
      )}

      {/* Animated Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Procurement Spend */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-teal-600" /> Monthly Spend Trend
            </h2>
            <span className="text-[11px] text-slate-400">Live POs</span>
          </div>
          {(a.monthlySpending || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No monthly PO data yet.</p>
          ) : (
            <div className="flex items-end gap-2 h-40 pt-4">
              {a.monthlySpending.map((m, i) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1 group">
                  <span className="text-[10px] font-semibold text-slate-600 transition-transform group-hover:scale-105">
                    {formatCurrency(m.spend).replace(".00", "")}
                  </span>
                  <div className="w-full bg-slate-100 rounded-t-lg h-24 flex items-end overflow-hidden">
                    <div
                      className="px-animate-bar-y w-full bg-gradient-to-t from-teal-600 to-sky-500 rounded-t-lg transition-opacity group-hover:opacity-90"
                      style={{
                        height: `${Math.max((m.spend / maxMonthly) * 100, 8)}%`,
                        animationDelay: `${i * 80}ms`,
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">{m.month}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Department Spending */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 hover:shadow-md transition-shadow duration-300">
          <h2 className="text-sm font-bold text-slate-900">Department-Wise Spend</h2>
          {(a.departmentSpending || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No department spend recorded.</p>
          ) : (
            <div className="space-y-3">
              {a.departmentSpending.map((d, i) => (
                <div key={d.department} className="text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span className="text-slate-700">{d.department}</span>
                    <span className="text-slate-900">{formatCurrency(d.amount)}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="px-animate-bar-x h-full bg-gradient-to-r from-indigo-500 to-sky-500 rounded-full"
                      style={{
                        width: `${(d.amount / maxDept) * 100}%`,
                        animationDelay: `${i * 75}ms`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Supplier Spending & PO Status */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 hover:shadow-md transition-shadow duration-300">
          <h2 className="text-sm font-bold text-slate-900">Top Suppliers & PO Status</h2>
          {(a.supplierSpending || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No supplier spend yet.</p>
          ) : (
            <div className="space-y-2.5">
              {a.supplierSpending.slice(0, 4).map((s, i) => (
                <div key={s.supplier} className="text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span className="truncate pr-2">{s.supplier}</span>
                    <span>{formatCurrency(s.amount)}</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="px-animate-bar-x h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full"
                      style={{
                        width: `${(s.amount / maxSup) * 100}%`,
                        animationDelay: `${i * 75}ms`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
            {(a.poStatusDistribution || []).map((st) => (
              <span
                key={st.status}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  STATUS_STYLES[st.status] || "bg-slate-100"
                }`}
              >
                {st.status}: {st.count}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Purchase Orders */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Purchase Orders</h2>
            <Link to="/purchase-orders" className="text-xs font-semibold text-teal-600 hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {(op.recentPurchaseOrders || []).map((po) => (
              <div
                key={po._id}
                className="py-2.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-bold text-slate-900">{po.poNumber}</p>
                  <p className="text-[11px] text-slate-500">
                    {po.supplier?.companyName} • {po.department}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-900">{formatCurrency(po.grandTotal)}</p>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      STATUS_STYLES[po.status] || "bg-slate-100"
                    }`}
                  >
                    {po.status}
                  </span>
                </div>
              </div>
            ))}
            {!op.recentPurchaseOrders?.length && (
              <p className="py-6 text-center text-xs text-slate-400">No purchase orders yet.</p>
            )}
          </div>
        </div>

        {/* Pending Approvals & Recent Requisitions */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Pending Approvals & Requisitions</h2>
            <Link to="/approvals" className="text-xs font-semibold text-teal-600 hover:underline">
              Approval Queue →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {(op.pendingApprovalsList || []).map((item) => (
              <div
                key={item.id}
                className="py-2.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {item.number} — {item.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.type} • {item.department}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-900">{formatCurrency(item.amount)}</p>
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
            {!op.pendingApprovalsList?.length && (
              <p className="py-6 text-center text-xs text-slate-400">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                No approvals currently pending.
              </p>
            )}
          </div>
        </div>

        {/* Pending Invoice Verification & GRNs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Deliveries & Invoice Verification Queue
            </h2>
            <Link to="/invoices" className="text-xs font-semibold text-teal-600 hover:underline">
              Finance Desk →
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            {(op.pendingInvoiceVerification || []).map((inv) => (
              <div
                key={inv._id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center hover:border-teal-200 transition-colors"
              >
                <div>
                  <p className="font-bold text-slate-900">{inv.invoiceNumber}</p>
                  <p className="text-[11px] text-slate-500">{inv.supplier?.companyName}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{formatCurrency(inv.totalAmount)}</p>
                  <span className="text-[10px] font-semibold text-amber-700">
                    Match: {inv.threeWayMatch?.status || "Not Run"}
                  </span>
                </div>
              </div>
            ))}
            {(op.recentlyReceivedGoods || []).slice(0, 3).map((grn) => (
              <div
                key={grn._id}
                className="p-2.5 rounded-xl bg-emerald-50/40 border border-emerald-200/70 flex justify-between items-center hover:border-emerald-300 transition-colors"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    GRN {grn.grnNumber} ({grn.purchaseOrder?.poNumber})
                  </p>
                  <p className="text-[11px] text-slate-500">{grn.supplier?.companyName}</p>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {formatDate(grn.receivedDate)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Procurement Activities */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Procurement Activities</h2>
            <Link to="/calendar" className="text-xs font-semibold text-teal-600 hover:underline">
              Calendar →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {(op.recentActivities || []).slice(0, 6).map((act) => (
              <div key={act._id} className="py-2 flex justify-between items-center gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">
                    {act.action} — {act.entityType}{" "}
                    {act.entityIdentifier ? `(${act.entityIdentifier})` : ""}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    By {act.userName} ({act.userRole})
                  </p>
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                  {formatDate(act.timestamp)}
                </span>
              </div>
            ))}
            {!op.recentActivities?.length && (
              <p className="py-6 text-center text-xs text-slate-400">No recorded activities yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashBoard;
