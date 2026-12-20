import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { registerUser } from "../services/UserApi";
import { Layers, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";

function Register() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();
  const [status, setStatus] = useState({ type: "", text: "" });
  const navigate = useNavigate();

  const onSubmit = async (formData) => {
    setStatus({ type: "", text: "" });
    try {
      await registerUser(formData);
      setStatus({
        type: "success",
        text: "Registration successful! Redirecting to sign in...",
      });
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setStatus({
        type: "error",
        text: err.response?.data?.message || "Registration failed. Please verify your details.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-sky-50 to-teal-50 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-lg w-full bg-white rounded-3xl shadow-xl border border-slate-200/80 p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-sky-500 flex items-center justify-center text-white">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">ProcureX Registration</h1>
              <p className="text-xs text-slate-500">Create Employee / Requester Access</p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Sign In
          </Link>
        </div>

        {status.text && (
          <div
            className={`mb-5 p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
              status.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            {status.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{status.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
            <input
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-500"
              {...register("name", { required: "Full name is required" })}
              placeholder="e.g. Ananya Rao"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Work Email</label>
            <input
              type="email"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-500"
              {...register("email", { required: "Corporate email is required" })}
              placeholder="name@company.com"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Department</label>
              <select
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-500"
                {...register("department", { required: "Department is required" })}
              >
                <option value="">Select Department</option>
                <option value="Operations">Operations</option>
                <option value="IT & Infrastructure">IT & Infrastructure</option>
                <option value="Finance">Finance</option>
                <option value="Procurement">Procurement</option>
                <option value="Facilities">Facilities</option>
                <option value="Human Resources">Human Resources</option>
              </select>
              {errors.department && (
                <p className="text-xs text-rose-600 mt-1">{errors.department.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Age</label>
              <input
                type="number"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-500"
                {...register("age", {
                  required: "Age is required",
                  valueAsNumber: true,
                  min: { value: 18, message: "Minimum age is 18" },
                  max: { value: 100, message: "Maximum age is 100" },
                })}
                placeholder="28"
              />
              {errors.age && <p className="text-xs text-rose-600 mt-1">{errors.age.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Designation</label>
            <input
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-500"
              {...register("designation")}
              placeholder="e.g. Operations Analyst"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-500"
              {...register("password", {
                required: "Password is required",
                minLength: { value: 6, message: "Minimum 6 characters required" },
              })}
              placeholder="Minimum 6 characters"
            />
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition cursor-pointer disabled:opacity-70"
          >
            {isSubmitting ? "Creating Account..." : "Register Employee Account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Register;
