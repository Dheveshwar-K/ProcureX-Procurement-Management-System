import { useEffect, useMemo, useState } from "react";
import {
  getContracts,
  createContract,
  getProcurementReports,
  getAuditLogs,
  getProcurementCalendar,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  getSuppliers,
} from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  exportToCsv,
  normalizeRoleClient,
  offsetIsoDate,
} from "../lib/utils";
import {
  PageHeader,
  StatusBadge,
  ToastBanner,
  KpiCard,
} from "../components/ui/card";
import {
  FileSignature,
  BarChart3,
  ShieldAlert,
  Calendar as CalendarIcon,
  Plus,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react";

const EVENT_COLORS = {
  Delivery: "bg-sky-50 text-sky-800 border-sky-200",
  "RFQ Deadline": "bg-indigo-50 text-indigo-800 border-indigo-200",
  "Contract Expiry": "bg-rose-50 text-rose-800 border-rose-200",
  "Invoice Due": "bg-amber-50 text-amber-800 border-amber-200",
  "Requisition Deadline": "bg-teal-50 text-teal-800 border-teal-200",
  "Approval Deadline": "bg-orange-50 text-orange-800 border-orange-200",
  "Supplier Meeting": "bg-purple-50 text-purple-800 border-purple-200",
  Reminder: "bg-slate-100 text-slate-800 border-slate-300",
};

const Crash = ({ user, initialTab = "contracts" }) => {
  const [tab, setTab] = useState(initialTab);
  const [contracts, setContracts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [reports, setReports] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [calView, setCalView] = useState("monthly"); // monthly | weekly | daily | agenda
  const [calTypeFilter, setCalTypeFilter] = useState("");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [dragEventId, setDragEventId] = useState(null);
  const [filters, setFilters] = useState({ startDate: "", endDate: "", department: "" });
  const [showConModal, setShowConModal] = useState(false);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [eventForm, setEventForm] = useState(() => ({
    title: "",
    eventType: "Supplier Meeting",
    date: offsetIsoDate(2),
    recurrence: "none",
    description: "",
  }));

  const [conForm, setConForm] = useState(() => ({
    title: "",
    supplierId: "",
    department: "All Departments",
    startDate: offsetIsoDate(0),
    expiryDate: offsetIsoDate(365),
    contractValue: 500000,
    paymentTerms: "Net 30",
    agreedPricingSummary: "",
    autoRenew: false,
  }));

  const role = normalizeRoleClient(user?.role);
  const canManageContracts = ["super_admin", "procurement_manager", "finance_manager"].includes(role);
  const canViewAudit = ["super_admin", "finance_manager"].includes(role);

  const loadTab = async () => {
    try {
      if (tab === "contracts") {
        const [cRes, sRes] = await Promise.all([getContracts(), getSuppliers()]);
        setContracts(cRes.contracts || []);
        setSuppliers(sRes.suppliers || []);
      } else if (tab === "reports") {
        const res = await getProcurementReports(filters);
        setReports(res);
      } else if (tab === "audit-logs" && canViewAudit) {
        const res = await getAuditLogs({ limit: 150 });
        setAuditLogs(res.logs || []);
      } else if (tab === "calendar") {
        const res = await getProcurementCalendar();
        setCalendarEvents(res.events || []);
      }
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load module data." });
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (tab === "contracts") {
          const [cRes, sRes] = await Promise.all([getContracts(), getSuppliers()]);
          if (!active) return;
          setContracts(cRes.contracts || []);
          setSuppliers(sRes.suppliers || []);
        } else if (tab === "reports") {
          const res = await getProcurementReports(filters);
          if (active) setReports(res);
        } else if (tab === "audit-logs" && canViewAudit) {
          const res = await getAuditLogs({ limit: 150 });
          if (active) setAuditLogs(res.logs || []);
        } else if (tab === "calendar") {
          const res = await getProcurementCalendar();
          if (active) setCalendarEvents(res.events || []);
        }
      } catch (err) {
        if (active) {
          setBanner({ type: "error", text: err.response?.data?.message || "Failed to load module data." });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [tab, canViewAudit, filters]);

  const handleCreateContract = async (e) => {
    e.preventDefault();
    try {
      await createContract(conForm);
      setBanner({ type: "success", text: "Supplier contract recorded." });
      setShowConModal(false);
      loadTab();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Contract creation failed." });
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    try {
      await createCalendarEvent(eventForm);
      setBanner({ type: "success", text: "Procurement calendar event scheduled." });
      setShowEventModal(false);
      setEventForm({
        title: "",
        eventType: "Supplier Meeting",
        date: offsetIsoDate(2),
        recurrence: "none",
        description: "",
      });
      loadTab();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Scheduling failed." });
    }
  };

  const handleDropOnDay = async (targetIso) => {
    if (!dragEventId) return;
    const ev = calendarEvents.find((x) => x.id === dragEventId);
    setDragEventId(null);
    if (!ev || !ev.isCustom) {
      setBanner({
        type: "error",
        text: "Only custom scheduled events can be dragged to reschedule; workflow deadlines follow their source PO/RFQ/Contract.",
      });
      return;
    }
    try {
      await updateCalendarEvent(ev._id, { date: targetIso });
      setBanner({ type: "success", text: `Rescheduled "${ev.title}" to ${targetIso}.` });
      loadTab();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Reschedule failed." });
    }
  };

  const filteredEvents = useMemo(
    () =>
      calendarEvents.filter((ev) => !calTypeFilter || ev.type === calTypeFilter),
    [calendarEvents, calTypeFilter]
  );

  // Calendar grid dates for Monthly / Weekly / Daily
  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const eventsOnDate = (dt) => {
    if (!dt) return [];
    const iso = dt.toISOString().slice(0, 10);
    return filteredEvents.filter((e) => String(e.date || "").slice(0, 10) === iso);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={
          tab === "contracts"
            ? FileSignature
            : tab === "reports"
              ? BarChart3
              : tab === "audit-logs"
                ? ShieldAlert
                : CalendarIcon
        }
        title={
          tab === "calendar"
            ? "Procurement Calendar & Delivery Schedule"
            : "Contracts, Analytics & Audit Governance"
        }
        description="Coordinate scheduled deliveries, supplier meetings, contracts, spend analytics, and immutable audit trails."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-semibold">
              {[
                { id: "calendar", label: "Calendar" },
                { id: "contracts", label: "Contracts" },
                { id: "reports", label: "Reports" },
                ...(canViewAudit ? [{ id: "audit-logs", label: "Audit Logs" }] : []),
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${tab === t.id ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "calendar" && (
              <button
                type="button"
                onClick={() => setShowEventModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Schedule Event
              </button>
            )}
            {canManageContracts && tab === "contracts" && (
              <button
                type="button"
                onClick={() => setShowConModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New Contract
              </button>
            )}
          </div>
        }
      />

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {tab === "calendar" && (
        <div className="space-y-4">
          {/* Calendar Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = new Date(cursorDate);
                  if (calView === "monthly") next.setMonth(next.getMonth() - 1);
                  else if (calView === "weekly") next.setDate(next.getDate() - 7);
                  else next.setDate(next.getDate() - 1);
                  setCursorDate(next);
                }}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-extrabold text-slate-900 min-w-40 text-center">
                {cursorDate.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                  ...(calView === "daily" ? { day: "numeric" } : {}),
                })}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = new Date(cursorDate);
                  if (calView === "monthly") next.setMonth(next.getMonth() + 1);
                  else if (calView === "weekly") next.setDate(next.getDate() + 7);
                  else next.setDate(next.getDate() + 1);
                  setCursorDate(next);
                }}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date())}
                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Today
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={calTypeFilter}
                onChange={(e) => setCalTypeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
              >
                <option value="">All Event Types</option>
                {Object.keys(EVENT_COLORS).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>

              <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-semibold">
                {["monthly", "weekly", "daily", "agenda"].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCalView(v)}
                    className={`px-2.5 py-1 rounded-lg capitalize cursor-pointer ${calView === v ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
                      }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {calView === "monthly" && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 text-center py-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                {monthDays.map((dt, idx) => {
                  const iso = dt ? dt.toISOString().slice(0, 10) : "";
                  const dayEvents = eventsOnDate(dt);
                  return (
                    <div
                      key={idx}
                      onDragOver={(e) => dt && e.preventDefault()}
                      onDrop={() => dt && handleDropOnDay(iso)}
                      className={`min-h-24 p-1.5 text-[11px] ${dt ? "bg-white" : "bg-slate-50/60"}`}
                    >
                      {dt && (
                        <>
                          <p className="font-bold text-slate-700 mb-1">{dt.getDate()}</p>
                          <div className="space-y-1">
                            {dayEvents.slice(0, 3).map((ev) => (
                              <div
                                key={ev.id}
                                draggable={Boolean(ev.isCustom)}
                                onDragStart={() => setDragEventId(ev.id)}
                                onClick={() => setSelectedEvent(ev)}
                                className={`px-1.5 py-0.5 rounded border truncate cursor-pointer text-[10px] font-semibold ${EVENT_COLORS[ev.type] || EVENT_COLORS.Reminder
                                  }`}
                                title={`${ev.title} (${ev.type})`}
                              >
                                {ev.title}
                              </div>
                            ))}
                            {dayEvents.length > 3 && (
                              <span className="text-[10px] text-teal-700 font-bold">
                                +{dayEvents.length - 3} more
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {calView === "weekly" && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {weekDays.map((dt) => {
                const iso = dt.toISOString().slice(0, 10);
                const list = eventsOnDate(dt);
                return (
                  <div
                    key={iso}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnDay(iso)}
                    className="bg-white rounded-2xl border border-slate-200 p-3 min-h-44 space-y-2"
                  >
                    <p className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-1.5">
                      {dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                    </p>
                    {list.map((ev) => (
                      <div
                        key={ev.id}
                        draggable={Boolean(ev.isCustom)}
                        onDragStart={() => setDragEventId(ev.id)}
                        onClick={() => setSelectedEvent(ev)}
                        className={`p-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${EVENT_COLORS[ev.type] || EVENT_COLORS.Reminder
                          }`}
                      >
                        <p className="truncate">{ev.title}</p>
                        <p className="text-[10px] opacity-80">{ev.type}</p>
                      </div>
                    ))}
                    {list.length === 0 && <p className="text-[11px] text-slate-400">No events</p>}
                  </div>
                );
              })}
            </div>
          )}

          {calView === "daily" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Schedule for {formatDate(cursorDate)}
              </h3>
              {eventsOnDate(cursorDate).map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  className="p-3 rounded-xl border border-slate-200 hover:border-teal-300 flex justify-between items-center text-xs cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-slate-900">{ev.title}</p>
                    <p className="text-slate-500">{ev.subtitle}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${EVENT_COLORS[ev.type] || ""}`}>
                    {ev.type}
                  </span>
                </div>
              ))}
              {eventsOnDate(cursorDate).length === 0 && (
                <p className="text-xs text-slate-400 py-6 text-center">No events on this date.</p>
              )}
            </div>
          )}

          {calView === "agenda" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Procurement Deadlines & Scheduled Milestones ({filteredEvents.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {filteredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-50 px-2 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold text-slate-700 min-w-24 text-center">
                        {formatDate(ev.date)}
                      </span>
                      <div>
                        <p className="font-bold text-slate-900">{ev.title}</p>
                        <p className="text-[11px] text-slate-500">{ev.subtitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${EVENT_COLORS[ev.type] || ""}`}>
                        {ev.type}
                      </span>
                      <StatusBadge status={ev.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "contracts" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Contract # & Title</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Validity Period</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((c) => (
                  <tr key={c._id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">
                        {c.contractNumber} — {c.title}
                      </p>
                      <p className="text-[11px] text-slate-500">{c.agreedPricingSummary || c.paymentTerms}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">{c.supplier?.companyName}</td>
                    <td className="px-4 py-3">
                      {formatDate(c.startDate)} → <strong>{formatDate(c.expiryDate)}</strong>
                    </td>
                    <td className="px-4 py-3 font-bold">{formatCurrency(c.contractValue)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-end gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Department</label>
              <input
                placeholder="All Departments"
                value={filters.department}
                onChange={(e) => setFilters({ ...filters, department: e.target.value })}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </div>
            {reports?.supplierPerformance?.length > 0 && (
              <button
                type="button"
                onClick={() => exportToCsv("procurex-supplier-performance.csv", reports.supplierPerformance)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ml-auto"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            )}
          </div>

          {reports && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard label="Total PO Spend" value={formatCurrency(reports.summary?.totalSpend)} />
              <KpiCard label="Total Payments Made" value={formatCurrency(reports.summary?.totalPaid)} />
              <KpiCard label="Outstanding Payables" value={formatCurrency(reports.summary?.outstandingBalance)} />
              <KpiCard label="PO Completion Rate" value={`${reports.summary?.completionRate ?? 0}%`} />
            </div>
          )}
        </div>
      )}

      {tab === "audit-logs" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor & Role</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-slate-900">{log.userName}</p>
                      <p className="text-[10px] text-slate-400">{log.userRole}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-slate-800">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5">
                      {log.entityType} {log.entityIdentifier ? `(${log.entityIdentifier})` : ""}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${log.result === "SUCCESS"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                          }`}
                      >
                        {log.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Event Details Popup */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-3 text-xs">
            <div className="flex justify-between items-start">
              <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${EVENT_COLORS[selectedEvent.type] || ""}`}>
                {selectedEvent.type}
              </span>
              <button type="button" onClick={() => setSelectedEvent(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{selectedEvent.title}</h3>
            <p className="text-slate-600">{selectedEvent.subtitle}</p>
            <p className="font-semibold text-slate-700">Scheduled Date: {formatDate(selectedEvent.date)}</p>
            {selectedEvent.isCustom && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCalendarEvent(selectedEvent._id);
                    setSelectedEvent(null);
                    setBanner({ type: "success", text: "Calendar event deleted." });
                    loadTab();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Event
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Schedule Event Modal */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Schedule Procurement Event</h3>
              <button type="button" onClick={() => setShowEventModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-3">
              <input
                required
                placeholder="Event Title (e.g. Q4 Supplier SLA Review) *"
                value={eventForm.title}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={eventForm.eventType}
                  onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option>Supplier Meeting</option>
                  <option>Delivery</option>
                  <option>Approval Deadline</option>
                  <option>Requisition Deadline</option>
                  <option>Reminder</option>
                </select>
                <input
                  type="date"
                  required
                  value={eventForm.date}
                  onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <select
                value={eventForm.recurrence}
                onChange={(e) => setEventForm({ ...eventForm, recurrence: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="none">One-time Event</option>
                <option value="weekly">Weekly Recurring</option>
                <option value="monthly">Monthly Recurring</option>
                <option value="quarterly">Quarterly Recurring</option>
              </select>
              <textarea
                rows={2}
                placeholder="Notes / Agenda"
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Contract Modal */}
      {showConModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Create Supplier Contract</h3>
              <button type="button" onClick={() => setShowConModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateContract} className="space-y-3 text-xs">
              <input
                required
                placeholder="Contract Title *"
                value={conForm.title}
                onChange={(e) => setConForm({ ...conForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <select
                required
                value={conForm.supplierId}
                onChange={(e) => setConForm({ ...conForm, supplierId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Select Supplier *</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.companyName}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={conForm.startDate}
                  onChange={(e) => setConForm({ ...conForm, startDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={conForm.expiryDate}
                  onChange={(e) => setConForm({ ...conForm, expiryDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="number"
                min={0}
                required
                placeholder="Contract Value (₹)"
                value={conForm.contractValue}
                onChange={(e) => setConForm({ ...conForm, contractValue: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <textarea
                rows={2}
                placeholder="Agreed Pricing & SLA Summary"
                value={conForm.agreedPricingSummary}
                onChange={(e) => setConForm({ ...conForm, agreedPricingSummary: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowConModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Save Contract
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Crash;
