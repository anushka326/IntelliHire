import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Settings as SettingsIcon, Database, Activity, Shield,
  Cpu, RefreshCw, AlertTriangle, CheckCircle, Server,
  Zap, Globe, Info,
} from "lucide-react";
import { adminService } from "../services/api";
import GlassPanel from "../components/ui/GlassPanel";

// ─── Section Wrapper ──────────────────────────────────────────────────────────
function Section({ icon: Icon, title, description, children, iconColor = "text-secondary" }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <GlassPanel className="p-6 border-white/5">
        <div className="flex items-start gap-3 mb-5">
          <div className={`p-2.5 rounded-xl bg-white/5 ${iconColor}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-white font-bold text-lg">{title}</h2>
            {description && <p className="text-text-secondary text-sm mt-0.5">{description}</p>}
          </div>
        </div>
        {children}
      </GlassPanel>
    </motion.div>
  );
}

// ─── Metric Row ───────────────────────────────────────────────────────────────
function MetricRow({ label, value, status }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <div className="flex items-center gap-2">
        {status && (
          <span className={`h-2 w-2 rounded-full ${status === "ok" ? "bg-success" : "bg-danger"}`} aria-hidden="true" />
        )}
        <span className="text-sm font-semibold text-white">{value ?? "—"}</span>
      </div>
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ message, type }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold ${
        type === "success" ? "bg-success text-white" : "bg-danger text-white"
      }`}
    >
      {type === "success" ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
      {message}
    </motion.div>
  );
}

export default function Settings() {
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [toast, setToast] = useState(null);
  const [activeSection, setActiveSection] = useState("general");

  const sections = [
    { id: "general", label: "General", icon: Globe },
    { id: "security", label: "Security", icon: Shield },
    { id: "database", label: "Database & Diagnostics", icon: Database },
    { id: "platform", label: "Platform Info", icon: Info },
  ];

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchHealth = async () => {
    setHealthLoading(true);
    try {
      const h = await adminService.getSystemHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => { fetchHealth(); }, []);

  const handleRebuildFaiss = async () => {
    setRebuilding(true);
    try {
      await adminService.rebuildFaiss();
      showToast("FAISS rebuild triggered. Run the ingestion script to rebuild the index.");
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to trigger rebuild.", "error");
    } finally {
      setRebuilding(false);
    }
  };

  const mongo = health?.mongodb;
  const faiss = health?.faiss;
  const sys = health?.system;

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <SettingsIcon className="h-7 w-7 text-secondary" aria-hidden="true" /> Platform Settings
        </h1>
        <p className="text-text-secondary mt-1">System configuration, AI management, and operational monitoring.</p>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveSection(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeSection === id
                ? "bg-primary text-white"
                : "glass-panel border border-white/5 text-text-secondary hover:text-white hover:bg-white/5"
            }`}
            aria-pressed={activeSection === id}
          >
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      {/* ── General ─────────────────────────────────────────────────────────── */}
      {activeSection === "general" && (
        <Section icon={Globe} title="General Settings" description="Platform-wide configuration overview." iconColor="text-secondary">
          <div className="space-y-0">
            <MetricRow label="Platform Name" value="IntelliHire" />
            <MetricRow label="Version" value="1.0.0-RBAC" />
            <MetricRow label="RBAC System" value="Enabled" status="ok" />
            <MetricRow label="Self-Registration (Admin)" value={import.meta.env.VITE_ALLOW_ADMIN_SELF_REGISTER === "true" ? "Enabled" : "Disabled"} />
            <MetricRow label="Environment" value={import.meta.env.MODE || "production"} />
          </div>
        </Section>
      )}


      {/* ── Security ─────────────────────────────────────────────────────────── */}
      {activeSection === "security" && (
        <Section icon={Shield} title="Security Configuration" description="Account lockout policies and access control settings." iconColor="text-danger">
          <div className="space-y-0">
            <MetricRow label="Account Lockout Threshold" value="5 failed attempts" status="ok" />
            <MetricRow label="Lockout Window" value="15 minutes" status="ok" />
            <MetricRow label="JWT Token Expiry" value="60 minutes" status="ok" />
            <MetricRow label="Admin Self-Lock Protection" value="Enabled" status="ok" />
            <MetricRow label="PII Field-Level Masking" value="Enabled" status="ok" />
            <MetricRow label="Audit Logging" value="Enabled" status="ok" />
            <MetricRow label="Correlation ID Tracing" value="Enabled" status="ok" />
          </div>
          <p className="text-xs text-text-secondary mt-4">
            These values are configured in <code className="text-secondary bg-white/5 px-1.5 py-0.5 rounded">backend/security/rbac_config.py</code>.
            To change thresholds, update <code className="text-secondary bg-white/5 px-1.5 py-0.5 rounded">MAX_FAILED_LOGIN_ATTEMPTS</code> and redeploy.
          </p>
        </Section>
      )}

      {/* ── Database ─────────────────────────────────────────────────────────── */}
      {activeSection === "database" && (
        <Section icon={Database} title="Database Diagnostics & Health" description="Live database connection metrics, storage statistics, and runtime configurations." iconColor="text-success">
          <div className="flex items-center justify-between mb-5 border-b border-white/5 pb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-secondary">Health Status:</span>
              <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                mongo?.status === "connected"
                  ? "bg-success/10 text-success border-success/20"
                  : health?.status === "warning"
                    ? "bg-warning/10 text-warning border-warning/20"
                    : "bg-danger/10 text-danger border-danger/20"
              }`}>
                {mongo?.status === "connected" ? "Healthy" : health?.status === "warning" ? "Warning" : "Disconnected"}
              </span>
            </div>
            <button onClick={fetchHealth} disabled={healthLoading}
              className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border border-white/10 text-text-secondary hover:text-white hover:bg-white/5 transition-colors disabled:opacity-50">
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} /> Refresh Check
            </button>
          </div>

          {healthLoading ? (
            <div className="space-y-4 animate-pulse">
              {[...Array(6)].map((_, i) => <div key={i} className="h-10 bg-white/5 rounded-lg" />)}
            </div>
          ) : mongo ? (
            <div className="space-y-6">
              {/* Primary Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="glass-panel p-4 border-white/5 rounded-xl space-y-2">
                  <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">Database Runtime</h3>
                  <MetricRow label="Database Type" value={mongo.db_type} />
                  <MetricRow label="Connection Status" value={mongo.status === "connected" ? "Connected" : "Disconnected"} />
                  <MetricRow label="Latency" value={mongo.latency_ms ? `${mongo.latency_ms}ms` : "—"} />
                  <MetricRow label="Connection Pool" value={mongo.pool_status || "—"} />
                  <MetricRow label="Last Check" value={mongo.last_check_timestamp ? new Date(mongo.last_check_timestamp).toLocaleTimeString() : "—"} />
                </div>
                
                <div className="glass-panel p-4 border-white/5 rounded-xl space-y-2">
                  <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">System & Uptime</h3>
                  <MetricRow label="Uptime" value={health.server_uptime || "—"} />
                  <MetricRow label="Backend Version" value={health.backend_version || "—"} />
                  <MetricRow label="Last Backup" value={health.last_backup_time || "No backups available"} />
                  <MetricRow label="Database Size" value={mongo.db_size || "—"} />
                  <MetricRow label="Process Memory" value={sys?.memory?.process_used_mb ? `${sys.memory.process_used_mb} MB` : "—"} />
                </div>
              </div>

              {/* Storage usage visualization */}
              {mongo.storage_percent !== undefined && (
                <div className="glass-panel p-4 border-white/5 rounded-xl space-y-3">
                  <div className="flex justify-between text-xs font-semibold text-text-secondary">
                    <span>Database Storage Limit</span>
                    <span>{mongo.storage_used_mb}MB / {mongo.storage_total_mb}MB ({mongo.storage_percent}%)</span>
                  </div>
                  <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                    <div 
                      className={`h-full rounded-full ${mongo.storage_percent > 85 ? "bg-danger" : mongo.storage_percent > 50 ? "bg-warning" : "bg-success"}`}
                      style={{ width: `${mongo.storage_percent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Collection Counts */}
              {mongo.collections && (
                <div>
                  <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-3">Collection Statistics</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {Object.entries(mongo.collections).map(([col, count]) => (
                      <div key={col} className="p-3 rounded-xl bg-white/3 border border-white/5 text-center">
                        <div className="text-xl font-bold text-white">{count.toLocaleString()}</div>
                        <div className="text-[10px] text-text-secondary uppercase tracking-wide mt-0.5">{col.replace("_", " ")}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Role breakdown counts */}
              {mongo.role_counts && (
                <div>
                  <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-3">User Role Breakdown</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {Object.entries(mongo.role_counts).map(([r, count]) => (
                      <div key={r} className="p-3 rounded-xl bg-white/3 border border-white/5 text-center">
                        <div className="text-xl font-bold text-white">{count.toLocaleString()}</div>
                        <div className="text-[10px] text-text-secondary uppercase tracking-wide mt-0.5">{r}s</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-text-secondary text-sm">Could not retrieve database status. Check backend connectivity.</p>
          )}
        </Section>
      )}


      {/* ── Platform Info ─────────────────────────────────────────────────────── */}
      {activeSection === "platform" && (
        <Section icon={Info} title="Platform Information" description="System runtime and hardware metrics." iconColor="text-accent">
          {healthLoading ? (
            <div className="space-y-3 animate-pulse">{[...Array(5)].map((_, i) => <div key={i} className="h-10 bg-white/5 rounded-lg" />)}</div>
          ) : sys ? (
            <div className="space-y-0">
              <MetricRow label="CPU Usage" value={`${sys.cpu_percent}%`} status={sys.cpu_percent < 80 ? "ok" : "error"} />
              <MetricRow label="Memory Used" value={`${sys.memory?.used_gb}GB / ${sys.memory?.total_gb}GB (${sys.memory?.percent}%)`}
                status={sys.memory?.percent < 85 ? "ok" : "error"} />
              <MetricRow label="Platform" value={sys.platform} />
              <MetricRow label="Python Version" value={sys.python_version} />
            </div>
          ) : (
            <p className="text-text-secondary text-sm">System metrics unavailable. psutil may not be installed on the server.</p>
          )}

          <div className="mt-6 p-4 rounded-xl bg-primary/5 border border-primary/20">
            <div className="flex items-start gap-3">
              <Server className="h-5 w-5 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h4 className="text-sm font-semibold text-white">IntelliHire RBAC v1.0</h4>
                <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                  Enterprise-grade Role-Based Access Control with permission-based middleware, field-level PII masking, audit logging with correlation IDs, and account lockout protection.
                </p>
              </div>
            </div>
          </div>
        </Section>
      )}

      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}
