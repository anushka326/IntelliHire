import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Search, Plus, Shield, Eye, Briefcase,
  ToggleLeft, ToggleRight, Trash2, KeyRound, Edit2,
  ChevronLeft, ChevronRight, X, AlertTriangle, CheckCircle,
  ShieldCheck, Filter, RefreshCw,
} from "lucide-react";
import { adminService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import GlassPanel from "../components/ui/GlassPanel";

// ─── Role Badge ───────────────────────────────────────────────────────────────
const ROLE_CONFIG = {
  Admin: { icon: ShieldCheck, className: "bg-amber-500/15 text-amber-400 border-amber-500/25" },
  Recruiter: { icon: Briefcase, className: "bg-primary/15 text-secondary border-primary/25" },
  Viewer: { icon: Eye, className: "bg-white/5 text-text-secondary border-white/10" },
};

function RoleBadge({ role }) {
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG["Viewer"];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cfg.className}`}>
      <Icon className="h-3 w-3" aria-hidden="true" /> {role}
    </span>
  );
}

// ─── Confirmation Modal ────────────────────────────────────────────────────────
function ConfirmModal({ open, title, message, onConfirm, onCancel, danger = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md mx-4">
        <GlassPanel className="p-6 border-white/10">
          <div className="flex items-start gap-3 mb-4">
            <div className={`p-2 rounded-xl ${danger ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning"}`}>
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-white font-bold text-lg">{title}</h2>
              <p className="text-text-secondary text-sm mt-1 leading-relaxed">{message}</p>
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button onClick={onCancel} className="px-4 py-2 rounded-lg text-text-secondary hover:text-white hover:bg-white/5 transition-colors text-sm">
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className={`px-4 py-2 rounded-lg text-white font-semibold text-sm transition-colors ${danger ? "bg-danger hover:bg-danger/80" : "bg-warning hover:bg-warning/80"}`}
            >
              Confirm
            </button>
          </div>
        </GlassPanel>
      </motion.div>
    </div>
  );
}

// ─── Create / Edit User Modal ─────────────────────────────────────────────────
function UserFormModal({ open, editUser, onClose, onSave, isSelf }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Recruiter");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editUser) {
      setUsername(editUser.username || "");
      setRole(editUser.role || "Recruiter");
      setPassword("");
    } else {
      setUsername(""); setPassword(""); setRole("Recruiter");
    }
    setError("");
  }, [editUser, open]);

  const handleSave = async () => {
    setError("");
    if (!editUser && !username.trim()) return setError("Username is required.");
    if (!editUser && password.length < 5) return setError("Password must be at least 5 characters.");
    setSaving(true);
    try {
      await onSave({ username: username.trim(), password, role });
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save user.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md mx-4">
        <GlassPanel className="p-6 border-white/10">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-bold text-lg">{editUser ? "Edit User" : "Create New User"}</h2>
            <button onClick={onClose} className="text-text-secondary hover:text-white transition-colors" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <div className="space-y-4">
            {!editUser && (
              <div>
                <label htmlFor="um-username" className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Username</label>
                <input id="um-username" type="text" value={username} onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-all"
                  placeholder="e.g. jane_recruiter" />
              </div>
            )}

            {!editUser && (
              <div>
                <label htmlFor="um-password" className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Password</label>
                <input id="um-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-all"
                  placeholder="Min. 5 characters" />
              </div>
            )}

            <div>
              <label htmlFor="um-role" className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Role</label>
              {isSelf && editUser ? (
                <div className="text-xs text-warning/80 p-3 rounded-lg bg-warning/5 border border-warning/20">
                  You cannot change your own role. Another Admin must do this to prevent lockout.
                </div>
              ) : (
                <select id="um-role" value={role} onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-white/10 bg-surface text-white focus:outline-none focus:border-primary transition-all">
                  <option value="Recruiter">Recruiter — Read &amp; Write</option>
                  <option value="Viewer">Viewer — Read Only</option>
                  <option value="Admin">Admin — All Permissions</option>
                </select>
              )}
            </div>
          </div>

          <div className="flex gap-3 justify-end mt-6">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-text-secondary hover:text-white hover:bg-white/5 transition-colors text-sm">Cancel</button>
            <button onClick={handleSave} disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold text-sm transition-colors disabled:opacity-50">
              {saving ? "Saving…" : editUser ? "Save Changes" : "Create User"}
            </button>
          </div>
        </GlassPanel>
      </motion.div>
    </div>
  );
}

// ─── Reset Password Modal ─────────────────────────────────────────────────────
function ResetPasswordModal({ open, targetUser, onClose, onSave }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { setPassword(""); setError(""); }, [open]);

  const handleSave = async () => {
    if (password.length < 5) return setError("Password must be at least 5 characters.");
    setSaving(true);
    try {
      await onSave(password);
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to reset password.");
    } finally { setSaving(false); }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md mx-4">
        <GlassPanel className="p-6 border-white/10">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-bold text-lg">Reset Password — {targetUser?.username}</h2>
            <button onClick={onClose} aria-label="Close"><X className="h-5 w-5 text-text-secondary hover:text-white" /></button>
          </div>
          {error && <div className="mb-4 p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-all"
            placeholder="New password (min. 5 characters)" />
          <div className="flex gap-3 justify-end mt-5">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-text-secondary hover:text-white hover:bg-white/5 text-sm">Cancel</button>
            <button onClick={handleSave} disabled={saving}
              className="px-5 py-2 rounded-lg bg-warning hover:bg-warning/80 text-black font-semibold text-sm disabled:opacity-50">
              {saving ? "Resetting…" : "Reset Password"}
            </button>
          </div>
        </GlassPanel>
      </motion.div>
    </div>
  );
}

// ─── Toast Notification ────────────────────────────────────────────────────────
function Toast({ message, type = "success" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold ${
        type === "success" ? "bg-success text-white" : type === "info" ? "bg-primary text-white" : "bg-danger text-white"
      }`}
    >
      {type === "success" && <CheckCircle className="h-4 w-4" />}
      {type === "info" && <RefreshCw className="h-4 w-4 animate-spin" />}
      {type === "error" && <AlertTriangle className="h-4 w-4" />}
      {message}
    </motion.div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmToggle, setConfirmToggle] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getUsers({ search, role: roleFilter, status: statusFilter, page, limit: 20, sortBy, sortOrder });
      setUsers(res.users || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch { showToast("Failed to load users.", "error"); }
    finally { setLoading(false); }
  }, [search, roleFilter, statusFilter, page, sortBy, sortOrder]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [search, roleFilter, statusFilter]);

  const handleCreate = async ({ username, password, role }) => {
    showToast("Creating user...", "info");
    try {
      await adminService.createUser(username, password, role);
      showToast(`${role} created successfully.`, "success");
      fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to create user.", "error");
    }
  };

  const handleEdit = async ({ role }) => {
    showToast("Updating user role...", "info");
    try {
      await adminService.updateUser(editUser._id, { role });
      showToast(`User role updated to ${role} successfully.`, "success");
      setEditUser(null);
      fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to update user role.", "error");
    }
  };

  const handleToggleActive = async () => {
    const u = confirmToggle;
    const actionText = u.is_active ? "Disabling" : "Enabling";
    showToast(`${actionText} user account...`, "info");
    try {
      await adminService.updateUser(u._id, { is_active: !u.is_active });
      const roleName = u.role || "User";
      showToast(
        u.is_active
          ? `${roleName} account disabled.`
          : `${roleName} account enabled.`,
        "success"
      );
      setConfirmToggle(null);
      fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to change user status.", "error");
      setConfirmToggle(null);
    }
  };

  const handleDelete = async () => {
    const roleName = confirmDelete.role || "User";
    showToast(`Deleting user...`, "info");
    try {
      await adminService.deleteUser(confirmDelete._id);
      showToast(`${roleName} deleted successfully.`, "success");
      setConfirmDelete(null);
      fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to delete user.", "error");
      setConfirmDelete(null);
    }
  };

  const handleResetPassword = async (newPassword) => {
    showToast("Resetting password...", "info");
    try {
      await adminService.resetPassword(resetTarget._id, newPassword);
      showToast("Password reset email sent.", "success");
      setResetTarget(null);
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to reset password.", "error");
      setResetTarget(null);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">User Management</h1>
          <p className="text-text-secondary mt-1">
            {total} user{total !== 1 ? "s" : ""} on the platform
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-dark rounded-xl text-white font-semibold text-sm transition-colors self-start sm:self-auto"
          id="create-user-btn"
        >
          <Plus className="h-4 w-4" /> Create User
        </button>
      </div>

      {/* Filters */}
      <GlassPanel className="p-4 border-white/5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-secondary" aria-hidden="true" />
            <input
              type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by username…"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-white/10 bg-black/30 text-white placeholder-gray-500 focus:outline-none focus:border-primary text-sm transition-all"
              aria-label="Search users by username"
            />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-white/10 bg-surface text-sm text-white focus:outline-none focus:border-primary"
            aria-label="Filter by role">
            <option value="">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Recruiter">Recruiter</option>
            <option value="Viewer">Viewer</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-white/10 bg-surface text-sm text-white focus:outline-none focus:border-primary"
            aria-label="Filter by status">
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      </GlassPanel>

      {/* Table or Empty State Card */}
      {users.length === 0 && !loading ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <GlassPanel className="p-12 text-center border-white/5 flex flex-col items-center justify-center gap-4">
            <div className="p-4 rounded-full bg-white/5 text-text-secondary">
              <Users className="h-12 w-12" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-white font-bold text-lg">No Users Found</h3>
              <p className="text-text-secondary text-sm mt-1 max-w-sm">
                No users matched your search query or role/status filters. Try clearing some filters.
              </p>
            </div>
            {(search || roleFilter || statusFilter) && (
              <button
                onClick={() => { setSearch(""); setRoleFilter(""); setStatusFilter(""); }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-semibold border border-white/10 transition-colors"
              >
                Reset All Filters
              </button>
            )}
          </GlassPanel>
        </motion.div>
      ) : (
        <GlassPanel className="p-0 border-white/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm" role="table" aria-label="Platform Users">
              <thead>
                <tr className="border-b border-white/5">
                  {[
                    { label: "Username", key: "username" },
                    { label: "Role", key: "role" },
                    { label: "Status", key: null },
                    { label: "Created", key: "created_at" },
                    { label: "Last Login", key: "last_login" },
                    { label: "Actions", key: null },
                  ].map(({ label, key }) => (
                    <th
                      key={label}
                      className={`px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider ${key ? "cursor-pointer hover:text-white transition-colors" : ""}`}
                      onClick={key ? () => { setSortBy(key); setSortOrder(s => s === "asc" ? "desc" : "asc"); } : undefined}
                      aria-sort={key && sortBy === key ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
                    >
                      {label} {key && sortBy === key && (sortOrder === "asc" ? "↑" : "↓")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i} className="border-b border-white/5">
                      {[...Array(6)].map((__, j) => (
                        <td key={j} className="px-5 py-4"><div className="h-4 bg-white/5 rounded animate-pulse" /></td>
                      ))}
                    </tr>
                  ))
                ) : users.map((u) => {
                  const isSelf = u._id === currentUser?._id || u.username === currentUser?.username;
                  const isActive = u.is_active !== false;
                  return (
                    <tr key={u._id} className={`border-b border-white/5 transition-colors ${isActive ? "hover:bg-white/2" : "opacity-50"}`}>
                      <td className="px-5 py-4 font-medium text-white">
                        {u.username}
                        {isSelf && <span className="ml-2 text-[9px] text-secondary border border-secondary/30 rounded-full px-1.5 py-0.5">You</span>}
                      </td>
                      <td className="px-5 py-4"><RoleBadge role={u.role} /></td>
                      <td className="px-5 py-4">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${isActive ? "bg-success/10 text-success" : "bg-white/5 text-text-secondary"}`}>
                          {isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-text-secondary text-xs">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-5 py-4 text-text-secondary text-xs">
                        {u.last_login ? new Date(u.last_login).toLocaleString() : "Never"}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          {/* Edit Role */}
                          <button onClick={() => setEditUser(u)} title="Edit role"
                            className="p-1.5 rounded-lg hover:bg-primary/10 text-text-secondary hover:text-secondary transition-colors">
                            <Edit2 className="h-4 w-4" />
                          </button>
                          {/* Reset Password */}
                          <button onClick={() => setResetTarget(u)} title="Reset password"
                            className="p-1.5 rounded-lg hover:bg-warning/10 text-text-secondary hover:text-warning transition-colors">
                            <KeyRound className="h-4 w-4" />
                          </button>
                          {/* Toggle Active (not for self) */}
                          {!isSelf && (
                            <button onClick={() => setConfirmToggle(u)} title={isActive ? "Disable user" : "Enable user"}
                              className={`p-1.5 rounded-lg transition-colors ${isActive ? "hover:bg-warning/10 text-text-secondary hover:text-warning" : "hover:bg-success/10 text-text-secondary hover:text-success"}`}>
                              {isActive ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
                            </button>
                          )}
                          {/* Delete (not for self) */}
                          {!isSelf && (
                            <button onClick={() => setConfirmDelete(u)} title="Delete user"
                              className="p-1.5 rounded-lg hover:bg-danger/10 text-text-secondary hover:text-danger transition-colors">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-white/5">
              <span className="text-xs text-text-secondary">Page {page} of {pages}</span>
              <div className="flex gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white transition-colors disabled:opacity-40">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages}
                  className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white transition-colors disabled:opacity-40">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </GlassPanel>
      )}

      {/* Modals */}
      <UserFormModal open={createOpen} editUser={null} onClose={() => setCreateOpen(false)} onSave={handleCreate} isSelf={false} />
      <UserFormModal open={!!editUser} editUser={editUser} onClose={() => setEditUser(null)} onSave={handleEdit}
        isSelf={editUser?.username === currentUser?.username} />
      <ResetPasswordModal open={!!resetTarget} targetUser={resetTarget} onClose={() => setResetTarget(null)} onSave={handleResetPassword} />
      <ConfirmModal
        open={!!confirmToggle}
        title={confirmToggle?.is_active ? "Disable User?" : "Enable User?"}
        message={`This will ${confirmToggle?.is_active ? "prevent" : "allow"} '${confirmToggle?.username}' from logging in.`}
        onConfirm={handleToggleActive}
        onCancel={() => setConfirmToggle(null)}
        danger={confirmToggle?.is_active}
      />
      <ConfirmModal
        open={!!confirmDelete}
        title="Delete User?"
        message={`This will permanently disable '${confirmDelete?.username}'. This action cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
        danger
      />

      {/* Toast */}
      <AnimatePresence>
        {toast && <Toast message={toast.message} type={toast.type} />}
      </AnimatePresence>
    </div>
  );
}
