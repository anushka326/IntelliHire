import React, { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  ClipboardList, Search, Filter, ChevronLeft, ChevronRight,
  Shield, User, Database, Activity, RefreshCw,
} from "lucide-react";
import { adminService } from "../services/api";
import GlassPanel from "../components/ui/GlassPanel";

// ─── Category Badge ───────────────────────────────────────────────────────────
const CATEGORY_COLORS = {
  authentication: "bg-primary/15 text-secondary border-primary/25",
  user_management: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  job_management: "bg-accent/15 text-accent border-accent/25",
  candidate_access: "bg-success/15 text-success border-success/25",
  ai_management: "bg-warning/15 text-warning border-warning/25",
  data_export: "bg-secondary/15 text-secondary border-secondary/25",
  general: "bg-white/5 text-text-secondary border-white/10",
};

function CategoryBadge({ category }) {
  const cls = CATEGORY_COLORS[category] || CATEGORY_COLORS["general"];
  return (
    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${cls}`}>
      {(category || "general").replace("_", " ")}
    </span>
  );
}

// ─── Role Badge ───────────────────────────────────────────────────────────────
const ROLE_COLORS = {
  Admin: "text-amber-400",
  Recruiter: "text-secondary",
  Viewer: "text-text-secondary",
};

export default function AuditLogs() {
  // Comment: Record all job and user management actions in the Audit Logs with timestamp, acting user, action performed, and affected resource.
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("audit"); // "audit" | "security"

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [page, setPage] = useState(1);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (activeTab === "audit") {
        res = await adminService.getAuditLogs({ page, limit: 50, action: search, category: categoryFilter });
      } else {
        res = await adminService.getSecurityLogs({ page, limit: 50, user: search, eventType: eventTypeFilter });
      }
      setLogs(res.logs || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } catch {
      setLogs([]); setTotal(0); setPages(1);
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, categoryFilter, eventTypeFilter, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => { setPage(1); }, [activeTab, search, categoryFilter, eventTypeFilter]);

  const formatDate = (ts) => {
    if (!ts) return "—";
    try { return new Date(ts).toLocaleString(); } catch { return ts; }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <ClipboardList className="h-7 w-7 text-secondary" aria-hidden="true" /> Audit &amp; Security Logs
          </h1>
          <p className="text-text-secondary mt-1">{total.toLocaleString()} entries — full platform traceability with correlation IDs.</p>
        </div>
        <button onClick={fetchLogs}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-text-secondary hover:text-white hover:bg-white/5 text-sm transition-colors self-start"
          aria-label="Refresh logs">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 glass-panel rounded-xl border border-white/5 w-fit">
        {["audit", "security"].map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === tab ? "bg-primary text-white" : "text-text-secondary hover:text-white"}`}
            aria-pressed={activeTab === tab}>
            {tab === "audit" ? "Audit Log" : "Security Events"}
          </button>
        ))}
      </div>

      {/* Filters */}
      <GlassPanel className="p-4 border-white/5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-secondary" />
            <input
              type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === "audit" ? "Filter by action…" : "Filter by username…"}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-white/10 bg-black/30 text-white placeholder-gray-500 focus:outline-none focus:border-primary text-sm"
            />
          </div>
          {activeTab === "audit" && (
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-white/10 bg-surface text-sm text-white focus:outline-none focus:border-primary">
              <option value="">All Categories</option>
              <option value="authentication">Authentication</option>
              <option value="user_management">User Management</option>
              <option value="job_management">Job Management</option>
              <option value="candidate_access">Candidate Access</option>
              <option value="ai_management">AI Management</option>
              <option value="data_export">Data Export</option>
            </select>
          )}
          {activeTab === "security" && (
            <select value={eventTypeFilter} onChange={(e) => setEventTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-white/10 bg-surface text-sm text-white focus:outline-none focus:border-primary">
              <option value="">All Event Types</option>
              <option value="failed_login">Failed Login</option>
              <option value="unauthorized_access">Unauthorized Access</option>
              <option value="login_blocked_lockout">Account Lockout</option>
              <option value="disabled_account_login">Disabled Account Login</option>
            </select>
          )}
        </div>
      </GlassPanel>

      {/* Table */}
      <GlassPanel className="p-0 border-white/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" role="table">
            <thead>
              <tr className="border-b border-white/5">
                {activeTab === "audit" ? (
                  <>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Timestamp</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">User</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Role</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Action</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Category</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Details</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Correlation ID</th>
                  </>
                ) : (
                  <>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Timestamp</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Username</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Event Type</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Details</th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-text-secondary uppercase tracking-wider">Correlation ID</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i} className="border-b border-white/5">
                    {[...Array(activeTab === "audit" ? 7 : 5)].map((__, j) => (
                      <td key={j} className="px-5 py-4"><div className="h-4 bg-white/5 rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-text-secondary">No log entries found.</td></tr>
              ) : logs.map((log, i) => (
                <motion.tr
                  key={log._id || i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.02 }}
                  className="border-b border-white/5 hover:bg-white/2 transition-colors"
                >
                  <td className="px-5 py-3.5 text-text-secondary text-xs whitespace-nowrap">{formatDate(log.timestamp)}</td>
                  <td className="px-5 py-3.5 text-white font-medium text-xs">{log.username || "—"}</td>
                  {activeTab === "audit" && (
                    <td className="px-5 py-3.5 text-xs">
                      <span className={`font-semibold ${ROLE_COLORS[log.role] || "text-text-secondary"}`}>{log.role || "—"}</span>
                    </td>
                  )}
                  <td className="px-5 py-3.5 text-xs font-mono text-secondary/90">{activeTab === "audit" ? log.action : log.event_type}</td>
                  {activeTab === "audit" && (
                    <td className="px-5 py-3.5"><CategoryBadge category={log.category} /></td>
                  )}
                  <td className="px-5 py-3.5 text-text-secondary text-xs max-w-xs truncate" title={log.details}>{log.details || "—"}</td>
                  <td className="px-5 py-3.5 text-[10px] font-mono text-text-secondary/60 max-w-[120px] truncate" title={log.correlation_id}>
                    {log.correlation_id?.slice(0, 8) || "—"}…
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-white/5">
            <span className="text-xs text-text-secondary">Page {page} of {pages} · {total.toLocaleString()} total entries</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages}
                className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white disabled:opacity-40">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
