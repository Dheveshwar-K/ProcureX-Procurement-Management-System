import React, { useState, useEffect } from 'react';
import UserDeatils from '@/components/UserDeatils';
import UserForm from '@/components/UserForm';
import { Button } from '../components/ui/button'; 
import {
  Users,
  Calendar,
  Activity,
  Stethoscope,
  Plus,
  Search,
  Bell,
  X,
  TrendingUp,
  Clock,
  HeartPulse,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Filter
} from 'lucide-react';const hospitalLobbyImg = "https://cdn-icons-png.flaticon.com/512/3774/3774299.png";
const medicalShieldImg = "https://cdn-icons-png.flaticon.com/512/2966/2966327.png";
const DashBoard = () => {
  // Initial Patients with soft 3D-styled avatars matching your illustration palette
  const [users, setUsers] = useState([
    {
      name: 'Aarav Sharma',
      age: 34,
      department: 'Cardiology',
      status: 'Stable',
      avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=Aarav&backgroundColor=d1f4ee',
      lastVisit: 'Today, 10:30 AM'
    },
    {
      name: 'Priya Nair',
      age: 28,
      department: 'Neurology',
      status: 'In Consultation',
      avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=Priya&backgroundColor=d8ecff',
      lastVisit: 'Today, 11:15 AM'
    },
    {
      name: 'Kabir Verma',
      age: 12,
      department: 'Pediatrics',
      status: 'Recovered',
      avatar: 'https://api.dicebear.com/9.x/notionists/svg?seed=Kabir&backgroundColor=e2e8ff',
      lastVisit: 'Yesterday, 4:20 PM'
    }
  ]);

  const [activeTab, setActiveTab] = useState('all'); // Single unified filter/menu state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const addUser = (user) => {
    const seedName = user.name || user.Name || `Patient${users.length + 1}`;
    const newPatient = {
      ...user,
      avatar:
        user.avatar ||
        `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(
          seedName
        )}&backgroundColor=d1f4ee`,
      status: user.status || 'Admitted',
      lastVisit: 'Just now'
    };
    setUsers([newPatient, ...users]);
    setIsModalOpen(false);
  };

  useEffect(() => {
    document.title = `FixFlow | Total Patients: ${users.length}`;
  }, [users]);

  const filteredUsers = users.filter((u) => {
    const matchesName = (u.name || u.Name || '')
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    if (activeTab === 'all') return matchesName;
    return matchesName && (u.status || '').toLowerCase() === activeTab.toLowerCase();
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef7fb] via-[#f5fafe] to-[#eaf6f4] text-slate-800 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* SINGLE UNIFIED TOP MENU BAR */}
        <header className="bg-white/85 backdrop-blur-md px-5 py-3.5 rounded-3xl shadow-sm border border-sky-100/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Brand & Title */}
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-400 to-sky-400 flex items-center justify-center text-white shadow-md shadow-teal-200">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-800 tracking-tight">
                  FixFlow Care
                </h1>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-600 border border-teal-200/70">
                  ● Live Ward
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Unified Hospital & Patient Operations
              </p>
            </div>
          </div>

          {/* Single Navigation Pill Menu (No Sidebar Needed) */}
          <nav className="flex items-center gap-1.5 bg-sky-50/80 p-1.5 rounded-2xl border border-sky-100 self-start lg:self-auto">
            {[
              { id: 'all', label: 'Overview' },
              { id: 'Stable', label: 'Stable' },
              { id: 'In Consultation', label: 'In Consult' },
              { id: 'Recovered', label: 'Recovered' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Search & Primary Action */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Find patient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 bg-sky-50/60 border border-sky-100 focus:bg-white focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 rounded-xl text-xs font-medium outline-none transition"
              />
            </div>

            <button
              aria-label="Notifications"
              className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 text-slate-600 hover:bg-white relative transition cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="w-2 h-2 bg-rose-400 rounded-full absolute top-2 right-2"></span>
            </button>

            <Button
              onClick={() => setIsModalOpen(true)}
              className="bg-gradient-to-r from-teal-500 to-sky-500 hover:from-teal-600 hover:to-sky-600 text-white rounded-xl px-4 py-2 shadow-md shadow-teal-500/20 flex items-center gap-1.5 text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Register Patient
            </Button>
          </div>
        </header>

        {/* SOFT 3D ISOMETRIC HERO BANNER (Matching Your Uploaded Hospital Illustration) */}
        <section className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#dff3f7] via-[#e8f6f5] to-[#d9eefb] border border-white shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-6 md:p-8">
            {/* Left Copy & Quick Highlights */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 text-teal-700 text-xs font-bold shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                Smart Care & Ward Command Center
              </div>

              <h2 className="text-2xl md:text-3xl font-extrabold text-slate-800 tracking-tight leading-snug">
                Seamless Patient Care, Powered by Your Medical Team
              </h2>

              <p className="text-slate-600 text-sm max-w-xl leading-relaxed">
                Monitor live patient admissions, coordinate specialists across wards, and keep recovery records organized in one calm, intuitive workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="flex items-center gap-2 bg-white/85 px-3.5 py-2 rounded-2xl text-xs font-bold text-slate-700 shadow-xs">
                  <ShieldCheck className="w-4 h-4 text-teal-500" />
                  100% Digital Records
                </div>
                <div className="flex items-center gap-2 bg-white/85 px-3.5 py-2 rounded-2xl text-xs font-bold text-slate-700 shadow-xs">
                  <CheckCircle2 className="w-4 h-4 text-sky-500" />
                  98.4% Recovery Rate
                </div>
              </div>
            </div>

            {/* Right Isometric 3D Hospital Team Illustration */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="relative rounded-3xl overflow-hidden border-4 border-white/90 shadow-lg bg-white max-w-md w-full">
                <img
                  src={hospitalLobbyImg}
                  alt="3D Isometric Hospital Care Team"
                  className="w-full h-56 md:h-64 object-cover"
                />
                <div className="absolute bottom-3 left-3 right-3 bg-white/90 backdrop-blur-md px-3.5 py-2 rounded-2xl flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">
                      Main Reception & ICU Team
                    </p>
                    <p className="text-[11px] text-teal-600 font-semibold">
                      ● 24 Specialists Active on Floor
                    </p>
                  </div>
                  <span className="text-[11px] font-bold bg-teal-50 text-teal-700 px-2.5 py-1 rounded-xl">
                    Shift A
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 CLEAN PASTEL KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Patients',
              value: users.length,
              badge: '+12% this week',
              icon: Users,
              iconBg: 'bg-teal-50 text-teal-600',
              badgeColor: 'text-teal-600 bg-teal-50'
            },
            {
              label: 'Doctors On Duty',
              value: '24',
              badge: 'All Depts',
              icon: Stethoscope,
              iconBg: 'bg-sky-50 text-sky-600',
              badgeColor: 'text-sky-600 bg-sky-50'
            },
            {
              label: 'Appointments',
              value: '48',
              badge: 'Today',
              icon: Calendar,
              iconBg: 'bg-indigo-50 text-indigo-600',
              badgeColor: 'text-indigo-600 bg-indigo-50'
            },
            {
              label: 'Ward Occupancy',
              value: '112 / 140',
              badge: '78% Full',
              icon: Activity,
              iconBg: 'bg-emerald-50 text-emerald-600',
              badgeColor: 'text-emerald-600 bg-emerald-50'
            }
          ].map((stat, idx) => {
            const IconComponent = stat.icon;
            return (
              <div
                key={idx}
                className="bg-white/90 backdrop-blur-sm p-5 rounded-3xl border border-sky-100/80 shadow-xs hover:shadow-md transition flex items-center gap-4"
              >
                <div
                  className={`w-13 h-13 rounded-2xl ${stat.iconBg} flex items-center justify-center shrink-0`}
                >
                  <IconComponent className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {stat.label}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <h3 className="text-2xl font-extrabold text-slate-800">
                      {stat.value}
                    </h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${stat.badgeColor}`}
                    >
                      {stat.badge}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* MAIN WORKSPACE: PATIENT DIRECTORY + 3D CARE SHIELD & DOCTORS */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LEFT 2 COLUMNS: ADMITTED PATIENTS LIST */}
          <div className="lg:col-span-2 bg-white/90 backdrop-blur-sm rounded-3xl border border-sky-100/80 shadow-xs p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-800">
                  Patient Directory
                </h2>
                <p className="text-xs text-slate-400">
                  Showing {filteredUsers.length} registered{' '}
                  {filteredUsers.length === 1 ? 'patient' : 'patients'}
                </p>
              </div>

              {activeTab !== 'all' && (
                <button
                  onClick={() => setActiveTab('all')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 bg-teal-50 px-3 py-1.5 rounded-xl hover:bg-teal-100 transition cursor-pointer"
                >
                  <Filter className="w-3.5 h-3.5" />
                  Filter: {activeTab} (Clear)
                </button>
              )}
            </div>

            {filteredUsers.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-sky-100 rounded-3xl bg-sky-50/30">
                <img
                  src={medicalShieldImg}
                  alt="Empty Patient List"
                  className="w-24 h-24 rounded-2xl object-cover mx-auto mb-3 shadow-sm border-2 border-white"
                />
                <p className="text-slate-700 font-bold text-sm">
                  No patients match this view
                </p>
                <p className="text-slate-400 text-xs mb-4">
                  Register a new patient or reset your search filter.
                </p>
                <Button
                  onClick={() => setIsModalOpen(true)}
                  className="bg-teal-500 hover:bg-teal-600 text-white rounded-xl text-xs font-bold"
                >
                  + Register Patient
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredUsers.map((s, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-2xl border border-sky-100/70 bg-gradient-to-r from-white to-sky-50/40 hover:shadow-md hover:border-teal-200 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={
                          s.avatar ||
                          `https://api.dicebear.com/9.x/notionists/svg?seed=${index}&backgroundColor=d1f4ee`
                        }
                        alt={s.name || 'Patient'}
                        className="w-13 h-13 rounded-2xl object-cover shadow-xs border-2 border-white shrink-0 bg-teal-50"
                      />
                      <div>
                        <UserDeatils {...s} />
                        <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-teal-500" />
                            {s.lastVisit || 'Registered Today'}
                          </span>
                          {s.department && (
                            <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-600 font-semibold border border-sky-100">
                              {s.department}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="self-end sm:self-center px-3.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200/60">
                      ● {s.status || 'Active'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: 3D HEALTH SHIELD CARD + ON-CALL SPECIALISTS */}
          <div className="space-y-6">
            {/* 3D Medical Shield Illustration Card (Your 2nd Uploaded Image) */}
            <div className="rounded-3xl bg-gradient-to-br from-[#d7effb] via-[#e3f5f6] to-[#d5f2ec] p-5 border border-white shadow-xs">
              <div className="flex items-center gap-4">
                <img
                  src={medicalShieldImg}
                  alt="3D Medical Protection Shield"
                  className="w-24 h-24 rounded-2xl object-cover shadow-md border-2 border-white shrink-0"
                />
                <div className="space-y-1">
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/80 text-teal-700">
                    100% Vitals Sync
                  </span>
                  <h3 className="text-base font-extrabold text-slate-800 leading-snug">
                    Smart Care Shield
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Real-time lab reports, e-prescriptions & patient safety alerts active.
                  </p>
                </div>
              </div>
            </div>

            {/* On-Duty Medical Board */}
            <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-sky-100/80 shadow-xs p-6">
              <h2 className="text-base font-extrabold text-slate-800">
                On-Duty Specialists
              </h2>
              <p className="text-xs text-slate-400 mb-4">
                Available for immediate ward consult
              </p>

              <div className="space-y-3">
                {[
                  {
                    name: 'Dr. Ananya Rao',
                    role: 'Chief Cardiologist',
                    avatar:
                      'https://api.dicebear.com/9.x/notionists/svg?seed=Ananya&backgroundColor=d1f4ee',
                    online: true
                  },
                  {
                    name: 'Dr. Vikram Sethi',
                    role: 'Senior Neurosurgeon',
                    avatar:
                      'https://api.dicebear.com/9.x/notionists/svg?seed=Vikram&backgroundColor=d8ecff',
                    online: true
                  },
                  {
                    name: 'Dr. Meera Krishnan',
                    role: 'Pediatrics Lead',
                    avatar:
                      'https://api.dicebear.com/9.x/notionists/svg?seed=Meera&backgroundColor=e2e8ff',
                    online: false
                  }
                ].map((doc, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-2xl bg-sky-50/50 hover:bg-teal-50/50 border border-sky-100/60 transition"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={doc.avatar}
                        alt={doc.name}
                        className="w-11 h-11 rounded-2xl bg-white p-0.5 shadow-xs border border-sky-100"
                      />
                      <div>
                        <p className="text-xs font-extrabold text-slate-800">
                          {doc.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{doc.role}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        doc.online
                          ? 'bg-teal-100/80 text-teal-700'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {doc.online ? '● Online' : 'In OT'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </section>
      </div>

      {/* CLEAN PATIENT REGISTRATION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-sky-100">
            <div className="px-6 py-4 bg-gradient-to-r from-teal-500 to-sky-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={medicalShieldImg}
                  alt="New Admission"
                  className="w-10 h-10 rounded-xl object-cover bg-white p-0.5"
                />
                <div>
                  <h3 className="text-base font-extrabold">New Patient Admission</h3>
                  <p className="text-xs text-sky-100">
                    Add patient details to the live ward list
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-full hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <UserForm addOn={addUser} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashBoard;