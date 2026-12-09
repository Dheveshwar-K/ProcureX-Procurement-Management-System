import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Bot,
  Info,
  Settings,
  LogIn,
  UserPlus,
  AlertTriangle,
  HeartPulse,
  Sparkles,
} from 'lucide-react';

const Sidebar = () => {
  // Single clean vertical list of all your menu items one by one
  const menuItems = [
    { name: 'Hospital Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Patient Records', path: '/user', icon: Users },
    { name: 'Hospital AI', path: '/ask', icon: Bot, badge: 'AI' },
    { name: 'About', path: '/about', icon: Info },
    { name: 'Settings', path: '/setting', icon: Settings },
    { name: 'Login', path: '/login', icon: LogIn },
    { name: 'Register', path: '/register', icon: UserPlus },
    { name: 'Crash Test', path: '/crash', icon: AlertTriangle },
  ];

  return (
    <aside className="w-72 min-h-screen bg-slate-900 text-slate-200 flex flex-col justify-between p-4 border-r border-slate-800 shadow-2xl select-none shrink-0">
      {/* Top Section: Brand + Single Vertical Menu */}
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-3 py-3 mb-6 rounded-2xl bg-gradient-to-r from-teal-500/20 to-indigo-500/20 border border-teal-500/30">
          <div className="p-2.5 bg-gradient-to-br from-teal-400 to-emerald-600 rounded-xl shadow-lg shadow-teal-500/30 text-white">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white leading-none">
              MediCare<span className="text-teal-400">+</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-medium">
              Hospital Management
            </p>
          </div>
        </div>

        {/* Single Unified Menu List (One by One) */}
        <nav className="flex flex-col gap-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `group flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/25 translate-x-1'
                      : 'bg-slate-800/40 text-slate-300 hover:bg-slate-800 hover:text-white hover:translate-x-1'
                  }`
                }
              >
                <div className="flex items-center gap-3.5">
                  <Icon className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span>{item.name}</span>
                </div>

                {item.badge && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Cute Cartoon Doctor Mascot Card */}
      <div className="mt-6 relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-teal-600 p-4 text-white shadow-xl">
        <div className="relative flex items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm p-1.5 shrink-0 flex items-center justify-center border border-white/30">
            <img
              src="https://cdn-icons-png.flaticon.com/512/3774/3774299.png"
              alt="Cartoon Doctor Mascot"
              className="w-full h-full object-contain drop-shadow-md"
            />
          </div>

          <div>
            <div className="flex items-center gap-1 text-xs font-bold text-teal-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Assistant</span>
            </div>
            <p className="text-sm font-extrabold leading-tight mt-0.5">
              Need Quick Diagnosis Help?
            </p>
          </div>
        </div>

        <NavLink
          to="/ask"
          className="mt-3 block w-full text-center py-2 rounded-xl bg-white text-indigo-700 font-bold text-xs shadow hover:bg-teal-50 transition"
        >
          Ask Hospital AI →
        </NavLink>
      </div>
    </aside>
  );
};

export default Sidebar;