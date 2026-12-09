import React, { useState } from "react";
import { loginUser } from "../services/UserApi";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Activity,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  HeartPulse,
  Sparkles
} from "lucide-react";

// Import your two 3D illustrations
import hospitalTeamImg from "../assets/hospital-team-3d.jpg";
import medicalShieldImg from "../assets/medical-shield-3d.jpg";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setStatusMessage({ type: "", text: "" });

    try {
      const response = await loginUser({
        email: email.trim(),
        password: password
      });
      setStatusMessage({
        type: "success",
        text: response.message || "Welcome back! Redirecting to your workspace..."
      });
    } catch (error) {
      setStatusMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          error.message ||
          "Invalid email or password. Please try again."
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef6fb] via-[#f6fafe] to-[#e7f6f2] flex items-center justify-center p-4 sm:p-6 lg:p-10 font-sans">
      {/* MAIN STANDARDIZED CARD */}
      <div className="max-w-5xl w-full bg-white/95 backdrop-blur-xl rounded-[2rem] shadow-[0_24px_60px_-15px_rgba(15,118,110,0.12)] border border-white overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        
        {/* LEFT PANEL: SOFT 3D CARTOON ILLUSTRATION SHOWCASE (6 Columns) */}
        <div className="lg:col-span-6 bg-gradient-to-b from-[#d9eef8] via-[#e4f5f6] to-[#d6f2ec] p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          
          {/* Ambient Soft Glows */}
          <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full bg-white/60 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -right-16 w-64 h-64 rounded-full bg-teal-300/30 blur-3xl pointer-events-none" />

          {/* Top Brand Pill */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="inline-flex items-center gap-2.5 bg-white/80 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-sm border border-white">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-400 text-white flex items-center justify-center shadow-sm">
                <Activity className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div>
                <span className="font-extrabold text-sm text-slate-800 tracking-tight block leading-none">
                  FixFlow OS
                </span>
                <span className="text-[10px] text-teal-600 font-bold uppercase tracking-wider">
                  Smart Hospital Suite
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-white/80 text-teal-700 shadow-sm border border-white">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              System Online
            </span>
          </div>

          {/* CENTER 3D ARTWORK COMPOSITION */}
          <div className="relative z-10 my-8">
            {/* Main Isometric Hospital Team Card */}
            <div className="relative rounded-3xl overflow-hidden shadow-[0_20px_40px_-15px_rgba(14,116,144,0.22)] border-4 border-white/90 bg-white">
              <img
                src={hospitalTeamImg}
                alt="FixFlow 3D Clinical Team"
                className="w-full h-64 sm:h-72 object-cover object-center transform hover:scale-[1.02] transition-transform duration-500"
              />
            </div>

            {/* Floating 3D Medical Shield Thumbnail Badge (Bottom-Left) */}
            <div className="hidden sm:flex items-center gap-3 bg-white/95 backdrop-blur-md p-2.5 pr-4 rounded-2xl shadow-lg border border-white absolute -bottom-5 -left-3">
              <img
                src={medicalShieldImg}
                alt="3D Health Shield"
                className="w-12 h-12 rounded-xl object-cover shadow-sm"
              />
              <div>
                <p className="text-xs font-extrabold text-slate-800 leading-tight">
                  100% Care Sync
                </p>
                <p className="text-[11px] font-medium text-teal-600">
                  Real-time vitals & rounds
                </p>
              </div>
            </div>

            {/* Floating Live Pulse Pill (Top-Right) */}
            <div className="hidden sm:flex items-center gap-2 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-white absolute -top-4 -right-3">
              <div className="w-7 h-7 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center">
                <HeartPulse className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400 leading-none">
                  Live Telemetry
                </p>
                <p className="text-xs font-extrabold text-slate-800">Active</p>
              </div>
            </div>
          </div>

          {/* Clean Value Proposition Copy */}
          <div className="relative z-10 text-center sm:text-left mt-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight">
              Connected Care, Simplified.
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              One unified portal for clinicians, ward teams, and hospital operations to collaborate effortlessly.
            </p>
          </div>
        </div>

        {/* RIGHT PANEL: CLEAN, SINGLE-FOCUS LOGIN FORM (6 Columns) */}
        <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto">
            
            {/* Header */}
            <div className="mb-8">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 mb-3">
                <Sparkles className="w-3.5 h-3.5" /> Staff Portal
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Sign In
              </h1>
              <p className="text-sm text-slate-500 mt-1.5">
                Enter your hospital credentials to access your dashboard.
              </p>
            </div>

            {/* Inline Status Banner */}
            {statusMessage.text && (
              <div
                className={`mb-6 p-3.5 rounded-2xl text-xs sm:text-sm font-medium flex items-start gap-2.5 border ${
                  statusMessage.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-rose-50 text-rose-800 border-rose-200"
                }`}
              >
                {statusMessage.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Single Standardized Form */}
            <form onSubmit={handleLogin} className="space-y-5">
              {/* Work Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="name@fixflowhospital.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-11 pr-4 py-3.5 bg-slate-50/80 border border-slate-200 focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 rounded-2xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Password
                  </label>
                  <a
                    href="/forgot-password"
                    className="text-xs font-semibold text-teal-600 hover:text-teal-700 hover:underline"
                  >
                    Forgot password?
                  </a>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-11 pr-12 py-3.5 bg-slate-50/80 border border-slate-200 focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 rounded-2xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1.5 rounded-lg cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember Session */}
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs font-medium text-slate-600">
                    Keep me signed in
                  </span>
                </label>

                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-500" /> HIPAA Ready
                </span>
              </div>

              {/* Primary CTA */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white font-bold text-sm shadow-lg shadow-teal-600/20 flex items-center justify-center gap-2 transition disabled:opacity-70 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    Sign In to Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer Link */}
            <p className="mt-8 pt-6 border-t border-slate-100 text-center text-xs text-slate-500">
              Need a staff account?{" "}
              <a
                href="/register"
                className="font-bold text-teal-600 hover:text-teal-700 hover:underline"
              >
                Request Access →
              </a>
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Login; 