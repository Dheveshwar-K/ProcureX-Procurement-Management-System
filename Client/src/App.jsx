import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import Footer from "./components/Footer";
import DashBoard from "./pages/DashBoard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Users from "./components/Users";
import UserForm from "./components/UserForm";
import UserDeatils from "./components/UserDeatils";
import UserCard from "./components/UserCard";
import UserInput from "./components/UserInput";
import Counter from "./components/Counter";
import About from "./components/About";
import Crash from "./pages/Crash";
import Settings from "./components/Settings";
import GeminiChat from "./components/GeminiChat";
import {
  getProfile,
  logoutUser,
  getNotifications,
  markNotificationRead,
} from "./services/UserApi";
import { startNotificationPoller } from "./services/socket";

const App = () => {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await getNotifications();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // Ignore polling errors when signed out
    }
  };

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await getProfile();
        if (res?.user) {
          setUser(res.user);
        }
      } catch {
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    };
    checkSession();
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const sync = async () => {
      try {
        const res = await getNotifications();
        if (active) {
          setNotifications(res.notifications || []);
          setUnreadCount(res.unreadCount || 0);
        }
      } catch {
        // Ignore polling errors when signed out
      }
    };
    sync();
    const stop = startNotificationPoller(sync, 30000);
    return () => {
      active = false;
      stop();
    };
  }, [user]);

  const handleLogout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setNotifications([]);
      setUnreadCount(0);
    }
  };

  const handleMarkAllRead = async () => {
    await markNotificationRead("all");
    loadNotifications();
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm font-semibold text-slate-600">
        Verifying ProcureX enterprise session...
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLoginSuccess={(u) => setUser(u)} />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        user={user}
        unreadCount={unreadCount}
        mobileOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          user={user}
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkAllRead={handleMarkAllRead}
          onLogout={handleLogout}
          onOpenSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Routes>
            <Route path="/" element={<DashBoard user={user} />} />
            <Route path="/requisitions" element={<UserDeatils user={user} />} />
            <Route path="/purchase-orders" element={<UserCard user={user} />} />
            <Route path="/rfqs" element={<UserInput key="rfqs" user={user} initialTab="rfqs" />} />
            <Route path="/quotations" element={<UserInput key="quotations" user={user} initialTab="quotations" />} />
            <Route path="/suppliers" element={<UserForm user={user} />} />
            <Route path="/contracts" element={<Crash key="contracts" user={user} initialTab="contracts" />} />
            <Route path="/products" element={<Counter key="products" user={user} initialTab="products" />} />
            <Route
              path="/goods-receipts"
              element={<Counter key="goods-receipts" user={user} initialTab="goods-receipts" />}
            />
            <Route path="/stock" element={<Counter key="stock" user={user} initialTab="stock" />} />
            <Route path="/invoices" element={<About key="invoices" user={user} initialTab="invoices" />} />
            <Route
              path="/three-way-matching"
              element={<About key="three-way-matching" user={user} initialTab="three-way-matching" />}
            />
            <Route path="/payments" element={<About key="payments" user={user} initialTab="payments" />} />
            <Route path="/budgets" element={<About key="budgets" user={user} initialTab="budgets" />} />
            <Route path="/approvals" element={<Settings key="approvals" user={user} initialTab="approvals" />} />
            <Route path="/reports" element={<Crash key="reports" user={user} initialTab="reports" />} />
            <Route path="/users" element={<Users user={user} />} />
            <Route path="/audit-logs" element={<Crash key="audit-logs" user={user} initialTab="audit-logs" />} />
            <Route path="/calendar" element={<Crash key="calendar" user={user} initialTab="calendar" />} />
            <Route
              path="/notifications"
              element={
                <Settings
                  key="notifications"
                  user={user}
                  initialTab="notifications"
                  onNotificationsChange={loadNotifications}
                />
              }
            />
            <Route path="/ask" element={<GeminiChat />} />
            <Route
              path="/profile"
              element={
                <Settings
                  key="profile"
                  user={user}
                  initialTab="profile"
                  onUserUpdated={(u) => setUser(u)}
                />
              }
            />
            <Route path="/settings" element={<Settings key="settings" user={user} initialTab="settings" />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/register" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </div>
  );
};

export default App;
