import { useEffect, useState } from "react";
import {
  getUsers,
  addUser,
  updateUser,
  deleteUser,
  getDepartments,
  createDepartment,
} from "../services/UserApi";
import { ROLE_LABELS, normalizeRoleClient } from "../lib/utils";
import { Users as UsersIcon, Plus, Search, Shield, Building, UserX, Edit3, CheckCircle2, AlertCircle } from "lucide-react";

const ROLE_OPTIONS = [
  { value: "super_admin", label: "Super Admin" },
  { value: "procurement_manager", label: "Procurement Manager" },
  { value: "department_manager", label: "Department Manager" },
  { value: "finance_manager", label: "Finance Manager" },
  { value: "employee", label: "Employee / Requester" },
];

const Users = ({ user: currentUser }) => {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    department: "Operations",
    age: 28,
    designation: "Procurement Specialist",
    phone: "",
    role: "employee",
    password: "",
    isActive: true,
  });
  const [deptForm, setDeptForm] = useState({ name: "", code: "", costCenter: "", description: "" });

  const isSuperAdmin = normalizeRoleClient(currentUser?.role) === "super_admin";

  const loadData = async () => {
    try {
      setLoading(true);
      const [uList, dRes] = await Promise.all([getUsers(), getDepartments()]);
      setUsers(Array.isArray(uList) ? uList : []);
      setDepartments(dRes.departments || []);
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load users." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [uList, dRes] = await Promise.all([getUsers(), getDepartments()]);
        if (active) {
          setUsers(Array.isArray(uList) ? uList : []);
          setDepartments(dRes.departments || []);
        }
      } catch (err) {
        if (active) {
          setBanner({ type: "error", text: err.response?.data?.message || "Failed to load users." });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditId(null);
    setFormData({
      name: "",
      email: "",
      department: "Operations",
      age: 28,
      designation: "Procurement Specialist",
      phone: "",
      role: "employee",
      password: "",
      isActive: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    try {
      const payload = { ...formData, age: Number(formData.age || 28) };
      if (editId && !payload.password) delete payload.password;

      if (editId) {
        await updateUser(editId, payload);
        setBanner({ type: "success", text: "User account & role updated successfully." });
      } else {
        await addUser(payload);
        setBanner({ type: "success", text: "Enterprise user created successfully." });
      }
      resetForm();
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Operation failed." });
    }
  };

  const handleDeactivate = async (id) => {
    if (!window.confirm("Deactivate this user account? Audit history will be preserved.")) return;
    try {
      await deleteUser(id);
      setBanner({ type: "success", text: "User deactivated safely." });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to deactivate user." });
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    try {
      await createDepartment(deptForm);
      setDeptForm({ name: "", code: "", costCenter: "", description: "" });
      setBanner({ type: "success", text: "Department added." });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Could not create department." });
    }
  };

  const filtered = users.filter((u) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.department?.toLowerCase().includes(search.toLowerCase());
    const matchesRole = !roleFilter || normalizeRoleClient(u.role) === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <UsersIcon className="w-5 h-5 text-teal-600" />
            User & Department Governance
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage enterprise roles, RBAC permissions, and organizational departments.
          </p>
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
            banner.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          {banner.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{banner.text}</span>
        </div>
      )}

      {isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-teal-600" />
              {editId ? "Edit User & Role Assignment" : "Create Enterprise User"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                required
                placeholder="Full Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Corporate Email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Department (e.g. Operations)"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <input
                placeholder="Designation"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <input
                type="password"
                required={!editId}
                placeholder={editId ? "New Password (optional)" : "Password (min 6 chars)"}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                />
                Account Active
              </label>
              <div className="flex gap-2">
                {editId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editId ? "Save Changes" : "Create User"}
                </button>
              </div>
            </div>
          </form>

          {/* Department Quick Add */}
          <form
            onSubmit={handleCreateDept}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building className="w-4 h-4 text-sky-600" />
              Departments ({departments.length})
            </h2>
            <div className="space-y-2">
              <input
                required
                placeholder="Department Name (e.g. Logistics)"
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Code (e.g. LOG)"
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs uppercase"
                />
                <input
                  placeholder="Cost Center"
                  value={deptForm.costCenter}
                  onChange={(e) => setDeptForm({ ...deptForm, costCenter: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                + Add Department
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {departments.map((d) => (
                <span
                  key={d._id}
                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                >
                  {d.code}: {d.name}
                </span>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search users by name, email, department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          >
            <option value="">All Roles</option>
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                {isSuperAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const normRole = normalizeRoleClient(u.role);
                  return (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{u.department}</p>
                        <p className="text-[11px] text-slate-400">{u.designation || "Staff"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                          {ROLE_LABELS[normRole] || normRole}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            u.isActive !== false
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {u.isActive !== false ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      {isSuperAdmin && (
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditId(u._id);
                              setFormData({
                                name: u.name,
                                email: u.email,
                                department: u.department,
                                age: u.age || 28,
                                designation: u.designation || "",
                                phone: u.phone || "",
                                role: normRole,
                                password: "",
                                isActive: u.isActive !== false,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          {u.isActive !== false && u._id !== currentUser?._id && (
                            <button
                              type="button"
                              onClick={() => handleDeactivate(u._id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                            >
                              <UserX className="w-3 h-3" /> Deactivate
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Users;
