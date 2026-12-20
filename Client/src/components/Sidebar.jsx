import { useState } from "react";
import { NavLink, Link } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  ShoppingCart,
  FileSearch,
  Scale,
  Building2,
  FileSignature,
  Package,
  PackageCheck,
  Warehouse,
  Receipt,
  GitCompare,
  CreditCard,
  Wallet,
  CheckSquare,
  BarChart3,
  Users,
  ShieldAlert,
  Calendar,
  Bell,
  Bot,
  UserCircle,
  Settings,
  Layers,
  X,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { normalizeRoleClient, ROLE_LABELS } from "../lib/utils";

const NAV_SECTIONS = [
  {
    title: "OVERVIEW",
    items: [{ name: "Dashboard", path: "/", icon: LayoutDashboard, roles: "ALL" }],
  },
  {
    title: "PROCUREMENT",
    items: [
      { name: "Purchase Requisitions", path: "/requisitions", icon: ClipboardList, roles: "ALL" },
      { name: "Purchase Orders", path: "/purchase-orders", icon: ShoppingCart, roles: "ALL" },
      {
        name: "RFQ Management",
        path: "/rfqs",
        icon: FileSearch,
        roles: ["super_admin", "procurement_manager"],
      },
      {
        name: "Quotations",
        path: "/quotations",
        icon: Scale,
        roles: ["super_admin", "procurement_manager"],
      },
      { name: "Suppliers", path: "/suppliers", icon: Building2, roles: "ALL" },
      {
        name: "Contracts",
        path: "/contracts",
        icon: FileSignature,
        roles: ["super_admin", "procurement_manager", "finance_manager"],
      },
    ],
  },
  {
    title: "INVENTORY",
    items: [
      { name: "Products & Materials", path: "/products", icon: Package, roles: "ALL" },
      {
        name: "Goods Receipts",
        path: "/goods-receipts",
        icon: PackageCheck,
        roles: ["super_admin", "procurement_manager", "department_manager"],
      },
      {
        name: "Stock Management",
        path: "/stock",
        icon: Warehouse,
        roles: ["super_admin", "procurement_manager"],
      },
    ],
  },
  {
    title: "FINANCE",
    items: [
      {
        name: "Supplier Invoices",
        path: "/invoices",
        icon: Receipt,
        roles: ["super_admin", "finance_manager", "procurement_manager", "department_manager"],
      },
      {
        name: "Three-Way Matching",
        path: "/three-way-matching",
        icon: GitCompare,
        roles: ["super_admin", "finance_manager"],
      },
      {
        name: "Payments",
        path: "/payments",
        icon: CreditCard,
        roles: ["super_admin", "finance_manager", "procurement_manager"],
      },
      { name: "Budgets", path: "/budgets", icon: Wallet, roles: "ALL" },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      {
        name: "Approvals",
        path: "/approvals",
        icon: CheckSquare,
        roles: ["super_admin", "procurement_manager", "department_manager", "finance_manager"],
      },
      {
        name: "Reports & Analytics",
        path: "/reports",
        icon: BarChart3,
        roles: ["super_admin", "procurement_manager", "department_manager", "finance_manager"],
      },
      { name: "User Management", path: "/users", icon: Users, roles: ["super_admin"] },
      {
        name: "Audit Logs",
        path: "/audit-logs",
        icon: ShieldAlert,
        roles: ["super_admin", "finance_manager"],
      },
    ],
  },
  {
    title: "WORKSPACE",
    items: [
      { name: "Procurement Calendar", path: "/calendar", icon: Calendar, roles: "ALL" },
      { name: "Notifications", path: "/notifications", icon: Bell, hasCounter: true, roles: "ALL" },
      { name: "Procurement AI", path: "/ask", icon: Bot, badge: "AI", roles: "ALL" },
    ],
  },
  {
    title: "SETTINGS",
    items: [
      { name: "Profile", path: "/profile", icon: UserCircle, roles: "ALL" },
      {
        name: "Organization Settings",
        path: "/settings",
        icon: Settings,
        roles: ["super_admin", "finance_manager"],
      },
    ],
  },
];

const Sidebar = ({ user, unreadCount = 0, mobileOpen, onClose }) => {
  const [collapsed, setCollapsed] = useState(false);
  const role = normalizeRoleClient(user?.role);

  const canAccess = (roles) => roles === "ALL" || roles.includes(role);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden no-print"
          onClick={onClose}
        />
      )}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen bg-[#0B1221] text-slate-200 flex flex-col border-r border-slate-800/80 transition-all duration-200 shrink-0 ${collapsed ? "w-20" : "w-68"
          } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
                  Procure<span className="text-teal-400">X</span>
                </h1>
                <p className="text-[11px] text-slate-400 mt-1 font-medium truncate">
                  Enterprise Procurement
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter((it) => canAccess(it.roles));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.title}>
                {!collapsed && (
                  <p className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    {section.title}
                  </p>
                )}
                <nav className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === "/"}
                        onClick={onClose}
                        title={collapsed ? item.name : undefined}
                        className={({ isActive }) =>
                          `relative flex items-center ${collapsed ? "justify-center px-2" : "justify-between px-3"
                          } py-2 rounded-lg text-xs font-medium transition-all duration-150 ${isActive
                            ? "bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold shadow-xs"
                            : "text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && !collapsed && (
                              <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-teal-400" />
                            )}
                            <span className="flex items-center gap-2.5 truncate">
                              <Icon className="w-4 h-4 shrink-0" />
                              {!collapsed && <span className="truncate">{item.name}</span>}
                            </span>

                            {!collapsed && item.hasCounter && unreadCount > 0 && (
                              <span className="px-1.5 py-0.5 min-w-5 text-center text-[10px] font-bold rounded-full bg-rose-600 text-white">
                                {unreadCount > 99 ? "99+" : unreadCount}
                              </span>
                            )}
                            {collapsed && item.hasCounter && unreadCount > 0 && (
                              <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1.5 right-2" />
                            )}
                            {!collapsed && item.badge && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                <Sparkles className="w-2.5 h-2.5" />
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </nav>
              </div>
            );
          })}
        </div>

        {/* User Profile Summary Section */}
        <div className="p-3 border-t border-slate-800/80">
          <Link
            to="/profile"
            onClick={onClose}
            title={collapsed ? `${user?.name} (${ROLE_LABELS[role]})` : undefined}
            className={`flex items-center ${collapsed ? "justify-center p-2" : "gap-2.5 p-2.5"
              } rounded-xl bg-slate-900/90 border border-slate-800 hover:border-teal-500/40 transition`}
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500/30 to-sky-500/30 text-teal-300 flex items-center justify-center shrink-0 font-bold text-xs">
              {user?.name?.slice(0, 2).toUpperCase() || "PX"}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{user?.name || "User"}</p>
                <p className="text-[10px] text-slate-400 truncate">
                  {ROLE_LABELS[role] || "Staff"}
                </p>
              </div>
            )}
          </Link>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
