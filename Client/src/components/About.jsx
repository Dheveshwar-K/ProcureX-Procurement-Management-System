import React from 'react';
import {
  Activity,
  ShieldCheck,
  Users,
  Clock,
  HeartPulse,
  Server,
  CheckCircle2,
  ArrowRight,
  Stethoscope,
  FileCheck2
} from 'lucide-react';

const stats = [
  {
    label: 'System Reliability',
    value: '99.9%',
    sub: 'Java Spring Boot Core',
    icon: Server,
    color: 'text-teal-600 bg-teal-50'
  },
  {
    label: 'Avg. Patient Triage',
    value: '< 2 min',
    sub: 'Automated Queue Flow',
    icon: Clock,
    color: 'text-blue-600 bg-blue-50'
  },
  {
    label: 'Care Modules',
    value: '12+',
    sub: 'End-to-End Hospital Ops',
    icon: Activity,
    color: 'text-emerald-600 bg-emerald-50'
  },
  {
    label: 'Record Encryption',
    value: 'HIPAA-Ready',
    sub: 'Role-Based Access',
    icon: ShieldCheck,
    color: 'text-indigo-600 bg-indigo-50'
  }
];

const features = [
  {
    title: 'Smart Patient & OPD Flow',
    description:
      'Eliminate front-desk bottlenecks with real-time token tracking, instant EHR lookups, and automated doctor availability.',
    badge: 'Operations',
    badgeColor: 'bg-teal-50 text-teal-700',
    icon: Stethoscope,
    iconBg: 'from-teal-500 to-emerald-400',
    highlights: ['Live Queue Status', 'Instant Digital Prescriptions', 'Zero Paperwork Check-in']
  },
  {
    title: 'Enterprise-Grade Medical Security',
    description:
      'Powered by a robust Java REST API architecture ensuring every patient record, lab report, and billing entry stays protected.',
    badge: 'Security & Reliability',
    badgeColor: 'bg-blue-50 text-blue-700',
    icon: FileCheck2,
    iconBg: 'from-blue-600 to-indigo-500',
    highlights: ['JWT Role Authentication', 'Encrypted Patient History', 'Audit-Ready Logs']
  }
];

const About = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              About FixFlow – Hospital Management
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Modernizing clinical workflows, patient care, and hospital administration in one unified platform.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            System Operational • v2.4
          </span>
        </header>

        {/* HERO BANNER */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 p-8 md:p-10 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold">
                <Users className="w-3.5 h-3.5" />
                Built for Doctors, Nurses & Administrators
              </div>
              <h2 className="text-2xl md:text-4xl font-extrabold text-slate-900 leading-tight">
                Healthcare management that feels{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-blue-600">
                  effortless and human.
                </span>
              </h2>
              <p className="text-slate-600 leading-relaxed text-sm md:text-base">
                FixFlow replaces cluttered legacy hospital software with a fast, visual, and intuitive workspace. From instant appointment scheduling to real-time ward tracking, every click is designed to save critical medical time.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <a
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition-all"
                >
                  Open Live Dashboard
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/appointments"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-sm font-semibold transition-all"
                >
                  Manage Appointments
                </a>
              </div>
            </div>

            {/* Right Visual Illustration Card (No broken image links) */}
            <div className="lg:col-span-5 bg-gradient-to-br from-teal-50/90 via-blue-50/60 to-slate-50 p-8 flex items-center justify-center h-full">
              <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-md border border-slate-100 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
                    <HeartPulse className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">FixFlow Hospital OS</h3>
                    <p className="text-xs text-teal-600 font-medium">React + Spring Boot Architecture</p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl">
                    <span className="text-slate-600 font-medium">OPD Queue Sync</span>
                    <span className="text-emerald-600 font-semibold">Active</span>
                  </div>
                  <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl">
                    <span className="text-slate-600 font-medium">Patient Records API</span>
                    <span className="text-emerald-600 font-semibold">Connected</span>
                  </div>
                  <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl">
                    <span className="text-slate-600 font-medium">Hospital AI Assistant</span>
                    <span className="text-blue-600 font-semibold">Ready</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* KPI METRICS ROW */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex items-start justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
                  <p className="text-xs text-slate-400 mt-1">{stat.sub}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </section>

        {/* VISUAL FEATURE CARDS */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {features.map((feature) => {
            const FeatureIcon = feature.icon;
            return (
              <div
                key={feature.title}
                className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 md:p-8 flex flex-col sm:flex-row gap-6 items-start sm:items-center"
              >
                <div
                  className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${feature.iconBg} flex items-center justify-center text-white shrink-0 shadow-md`}
                >
                  <FeatureIcon className="w-10 h-10" />
                </div>
                <div className="space-y-3">
                  <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold ${feature.badgeColor}`}>
                    {feature.badge}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900">{feature.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feature.description}</p>
                  <ul className="space-y-1.5 pt-1">
                    {feature.highlights.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};

export default About;