import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser } from "../services/UserApi";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Layers,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";

import loginCharacterImg from "../assets/486a9b-6-draft.jpg";
import spendShieldImg from "../assets/id-9c17-0-image.jpg";

const SHOWCASE_SLIDES = [
  {
    id: "workspace",
    badge: "3D Smart Workspace",
    title: "Procurement, Reimagined.",
    subtitle: "Approve requisitions, track POs, and manage vendors in one unified flow.",
    image: loginCharacterImg,
    floatingTag: "99.8% Match Accuracy",
  },
  {
    id: "shield",
    badge: "Spend Protection",
    title: "Automated Budget Guardrails.",
    subtitle: "Real-time 3-way matching and policy enforcement before every rupee is spent.",
    image: spendShieldImg,
    floatingTag: "Zero Leakage Control",
  },
];

function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setStatusMessage({ type: "", text: "" });

    try {
      const response = await loginUser({
        email: email.trim(),
        password,
      });
      setStatusMessage({
        type: "success",
        text: response.message || "Authentication verified. Opening ProcureX workspace...",
      });
      if (onLoginSuccess && response.user) {
        onLoginSuccess(response.user);
      }
      navigate("/");
    } catch (error) {
      setStatusMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          error.message ||
          "Invalid credentials. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const currentSlide = SHOWCASE_SLIDES[activeSlide];

  return (
    <div className="min-h-screen bg-[#f4f7f9] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans selection:bg-teal-500 selection:text-white">
      {/* Main Elevated Card */}
      <div className="max-w-5xl w-full bg-white rounded-[2rem] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)] border border-slate-200/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">

        {/* LEFT: Clean 3D Visual Stage */}
        <div className="lg:col-span-6 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          {/* Ambient 3D Lighting Orbs */}
          <div className="absolute -top-20 -left-20 w-72 h-72 rounded-full bg-teal-400/20 blur-3xl pointer-events-none" />
          <div className="absolute bottom-10 -right-20 w-80 h-80 rounded-full bg-sky-400/15 blur-3xl pointer-events-none" />

          {/* Top Brand Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-400 to-emerald-300 flex items-center justify-center shadow-lg shadow-teal-500/25">
                <Layers className="w-5 h-5 text-slate-950 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight leading-none">
                  Procure<span className="text-teal-400">X</span>
                </h1>
                <p className="text-[11px] text-slate-400 mt-1 font-medium">
                  Source-to-Pay Cloud
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-white/10 text-teal-200 backdrop-blur-md border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
              SSO & RBAC
            </span>
          </div>

          {/* Center 3D Illustration Hero */}
          <div className="relative z-10 my-8 flex flex-col items-center text-center">
            <div className="relative w-full max-w-[340px] group">
              {/* Soft 3D Pedestal Glow */}
              <div className="absolute -inset-2 bg-gradient-to-r from-teal-500/30 to-sky-500/30 rounded-[2rem] blur-xl opacity-75 group-hover:opacity-100 transition duration-500" />

              {/* Main 3D Image Frame */}
              <div className="relative rounded-[1.75rem] overflow-hidden border-2 border-white/15 bg-slate-900/90 shadow-2xl">
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="w-full h-64 object-cover object-center transform group-hover:scale-105 transition duration-700 ease-out"
                />

                {/* Top-Left Floating 3D Pill */}
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-teal-300">
                  <Sparkles className="w-3 h-3" />
                  {currentSlide.badge}
                </div>

                {/* Bottom Floating Stat Pill */}
                <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-white/95 text-slate-900 shadow-lg text-[11px] font-extrabold tracking-tight">
                  {currentSlide.floatingTag}
                </div>
              </div>
            </div>

            {/* Clean Typography Beneath Image */}
            <div className="mt-6 max-w-xs space-y-2">
              <h2 className="text-xl font-extrabold tracking-tight text-white">
                {currentSlide.title}
              </h2>
              <p className="text-xs text-slate-300/90 leading-relaxed">
                {currentSlide.subtitle}
              </p>
            </div>
          </div>

          {/* Single Clean Slide Switcher (One Menu Plan) */}
          <div className="relative z-10 flex items-center justify-between pt-4 border-t border-white/10">
            <div className="flex items-center gap-2">
              {SHOWCASE_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`View ${slide.badge}`}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${activeSlide === idx
                      ? "w-8 bg-teal-400"
                      : "w-2 bg-white/25 hover:bg-white/50"
                    }`}
                />
              ))}
            </div>
            <span className="text-[11px] text-slate-400 font-medium">
              Enterprise Edition v2.4
            </span>
          </div>
        </div>

        {/* RIGHT: Focused, Distraction-Free Login Form */}
        <div className="lg:col-span-6 p-8 sm:p-12 lg:p-14 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto">
            {/* Header */}
            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-600 mb-2">
                Welcome Back
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Sign in to workspace
              </h2>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Enter your corporate email and password to continue.
              </p>
            </div>

            {/* Status Alert */}
            {statusMessage.text && (
              <div
                className={`mb-6 p-3.5 rounded-2xl text-xs font-medium flex items-start gap-2.5 border ${statusMessage.type === "success"
                    ? "bg-emerald-50/80 text-emerald-800 border-emerald-200"
                    : "bg-rose-50/80 text-rose-800 border-rose-200"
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

            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Corporate Email
                </label>
                <div className="relative group">
                  <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-teal-600 transition-colors absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-11 pr-4 py-3.5 bg-slate-50/70 border border-slate-200 focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 rounded-2xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Password
                  </label>
                </div>
                <div className="relative group">
                  <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-teal-600 transition-colors absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-11 pr-12 py-3.5 bg-slate-50/70 border border-slate-200 focus:bg-white focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 rounded-2xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-6 rounded-2xl bg-slate-900 hover:bg-teal-600 text-white font-bold text-sm shadow-lg shadow-slate-900/10 hover:shadow-teal-600/25 flex items-center justify-center gap-2 transition-all duration-200 disabled:opacity-70 cursor-pointer mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer Link */}
            <div className="mt-8 pt-6 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-500">
                New employee requester?{" "}
                <Link
                  to="/register"
                  className="font-bold text-teal-600 hover:text-teal-700 hover:underline transition"
                >
                  Create an account →
                </Link>
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Login;