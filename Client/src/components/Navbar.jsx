import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  LogOut,
  Menu,
  UserCircle,
  CheckCheck,
  Search,
  ChevronRight,
  Command,
  X,
  ArrowRight,
  Clock,
} from "lucide-react";
import { ROLE_LABELS, normalizeRoleClient, formatDate } from "../lib/utils";
import { globalSearch } from "../services/UserApi";

const BREADCRUMB_MAP = {
  "/": "Overview / Dashboard",
  "/requisitions": "Procurement / Purchase Requisitions",
  "/purchase-orders": "Procurement / Purchase Orders",
  "/rfqs": "Procurement / RFQ Management",
  "/quotations": "Procurement / Quotations",
  "/suppliers": "Procurement / Suppliers",
  "/contracts": "Procurement / Contracts",
  "/products": "Inventory / Products & Materials",
  "/goods-receipts": "Inventory / Goods Receipts",
  "/stock": "Inventory / Stock Management",
  "/invoices": "Finance / Supplier Invoices",
  "/three-way-matching": "Finance / Three-Way Matching",
  "/payments": "Finance / Payments",
  "/budgets": "Finance / Budgets",
  "/approvals": "Management / Approvals",
  "/reports": "Management / Reports & Analytics",
  "/users": "Management / User Management",
  "/audit-logs": "Management / Audit Logs",
  "/calendar": "Workspace / Procurement Calendar",
  "/notifications": "Workspace / Notifications",
  "/ask": "Workspace / Procurement AI",
  "/profile": "Settings / Profile",
  "/settings": "Settings / Organization Settings",
};

const Navbar = ({
  user,
  notifications = [],
  unreadCount = 0,
  onMarkAllRead,
  onLogout,
  onOpenSidebar,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("px_recent_searches") || "[]");
    } catch {
      return [];
    }
  });

  const navigate = useNavigate();
  const location = useLocation();
  const roleLabel = ROLE_LABELS[normalizeRoleClient(user?.role)] || "Staff";
  const crumb = BREADCRUMB_MAP[location.pathname] || "ProcureX / Workspace";
  const [sectionLabel, pageLabel] = crumb.split(" / ");

  // Keyboard shortcut Cmd+K / Ctrl+K
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!searchOpen || query.trim().length < 2) {
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await globalSearch(query.trim());
        if (active) setResults(res.results || []);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, searchOpen]);

  const handleSelectResult = (item) => {
    const updated = [query.trim(), ...recentSearches.filter((x) => x !== query.trim())]
      .filter(Boolean)
      .slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem("px_recent_searches", JSON.stringify(updated));
    setSearchOpen(false);
    setQuery("");
    setResults([]);
    navigate(item.path);
  };

  return (
    <>
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between gap-4">
        {/* Left: Mobile Menu + Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="font-medium">{sectionLabel}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-bold text-slate-900 truncate">{pageLabel}</span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              ProcureX • Intelligent Procurement. Complete Control.
            </p>
          </div>
        </div>

        {/* Center/Right: Cmd+K Global Search + Notifications + Profile + Sign Out */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-xs text-slate-500 transition cursor-pointer min-w-52 justify-between"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              Search POs, PRs, suppliers...
            </span>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold bg-white border border-slate-200 rounded text-slate-500">
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="sm:hidden p-2 rounded-xl border border-slate-200 text-slate-600"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Notifications ({unreadCount} unread)
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onMarkAllRead?.()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-center">No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <div
                        key={n._id}
                        onClick={() => {
                          setNotifOpen(false);
                          navigate("/notifications");
                        }}
                        className={`p-3 cursor-pointer hover:bg-slate-50 ${
                          !n.isRead ? "bg-teal-50/40" : ""
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-800">{n.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{formatDate(n.createdAt)}</p>
                      </div>
                    ))
                  )}
                </div>
                <Link
                  to="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="block text-center py-2 text-xs font-semibold text-teal-700 bg-slate-50 hover:bg-slate-100 border-t border-slate-200"
                >
                  Open Notification Center
                </Link>
              </div>
            )}
          </div>

          {/* User Badge */}
          <Link
            to="/profile"
            className="hidden md:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition"
          >
            <UserCircle className="w-5 h-5 text-teal-600" />
            <div className="text-left leading-tight">
              <p className="text-xs font-bold text-slate-800">{user?.name || "User"}</p>
              <p className="text-[10px] text-slate-500">{roleLabel}</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Cmd+K Global Search Modal */}
      {searchOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-16 p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
              <Search className="w-4 h-4 text-teal-600 shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().length < 2) setResults([]);
                }}
                placeholder="Search Purchase Requisitions, POs, Suppliers, Products, Budgets..."
                className="flex-1 text-sm outline-none text-slate-900"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-2 text-xs">
              {query.trim().length < 2 ? (
                <div className="p-2 space-y-3">
                  {recentSearches.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                        Recent Searches
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {recentSearches.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setQuery(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 cursor-pointer"
                          >
                            <Clock className="w-3 h-3 text-slate-400" /> {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Quick Jump
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { label: "Purchase Requisitions", path: "/requisitions" },
                        { label: "Purchase Orders", path: "/purchase-orders" },
                        { label: "Suppliers", path: "/suppliers" },
                        { label: "Products & Stock", path: "/products" },
                        { label: "Budgets", path: "/budgets" },
                        { label: "Procurement AI", path: "/ask" },
                      ].map((q) => (
                        <button
                          key={q.path}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(q.path);
                          }}
                          className="p-2 rounded-lg border border-slate-200 hover:border-teal-300 hover:bg-teal-50/40 text-left font-semibold text-slate-700 cursor-pointer"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : searching ? (
                <p className="p-6 text-center text-slate-400">Searching ProcureX database...</p>
              ) : results.length === 0 ? (
                <p className="p-6 text-center text-slate-400">
                  No matching records found for "{query}".
                </p>
              ) : (
                results.map((item) => (
                  <button
                    key={`${item.category}-${item.id}`}
                    type="button"
                    onClick={() => handleSelectResult(item)}
                    className="w-full p-2.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-teal-600">
                        {item.category}
                      </span>
                      <p className="font-bold text-slate-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
