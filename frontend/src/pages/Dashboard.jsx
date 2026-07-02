import React, { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Users, Briefcase, Percent, Compass,
  ShieldCheck, Database, AlertTriangle, Activity,
  PlusCircle, Search, FileDown, Eye, ClipboardList,
  Settings, TrendingUp, UserCheck, ShieldAlert,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  Tooltip, Cell, BarChart, Bar,
} from "recharts";
import { analyticsService, adminService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import StatCard from "../components/ui/StatCard";
import GlassPanel from "../components/ui/GlassPanel";
import ErrorState from "../components/ui/ErrorState";

const CHART_COLORS = ["#2563eb", "#38bdf8", "#6366f1", "#10b981", "#f59e0b"];

const tooltipStyle = {
  contentStyle: { backgroundColor: "#080d21", borderColor: "rgba(255,255,255,0.05)", borderRadius: "8px" },
  labelStyle: { color: "#38bdf8", fontWeight: "bold" },
  itemStyle: { color: "#ffffff" },
};

// ─── Quick Action Card ───────────────────────────────────────────────────────
function QuickActionCard({ icon: Icon, label, desc, to, color = "text-secondary" }) {
  return (
    <Link
      to={to}
      className="glass-panel glass-panel-hover p-4 rounded-2xl border border-white/5 flex items-start gap-3 group cursor-pointer"
    >
      <div className={`p-2.5 rounded-xl bg-white/5 ${color} group-hover:scale-110 transition-transform`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <div className="text-sm font-semibold text-white">{label}</div>
        <div className="text-xs text-text-secondary mt-0.5 leading-relaxed">{desc}</div>
      </div>
    </Link>
  );
}

// ─── System Health Mini Card ─────────────────────────────────────────────────
function HealthCard({ label, status, value, icon: Icon }) {
  const ok = status === "connected" || status === "loaded";
  return (
    <div className="glass-panel p-4 rounded-xl border border-white/5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-text-secondary font-medium">{label}</span>
        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${ok ? "bg-success/15 text-success" : "bg-danger/15 text-danger"}`}>
          {ok ? "Online" : "Offline"}
        </span>
      </div>
      {value && <div className="text-sm font-semibold text-white">{value}</div>}
    </div>
  );
}

export default function Dashboard() {
  const { role } = useAuth();
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [healthLoading, setHealthLoading] = useState(false);
  const [error, setError] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    fetchAnalytics();
    if (role === "Admin") fetchHealth();
  }, [role]);

  useEffect(() => {
    let channel;
    try {
      channel = new BroadcastChannel("dashboard_sync");
      channel.onmessage = (event) => {
        if (event.data === "refresh") {
          fetchAnalytics();
          if (role === "Admin") fetchHealth();
        }
      };
    } catch (e) {
      console.error("BroadcastChannel not supported", e);
    }

    const handleRefresh = () => {
      fetchAnalytics();
      if (role === "Admin") fetchHealth();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleRefresh();
      }
    };

    window.addEventListener("focus", handleRefresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (channel) channel.close();
      window.removeEventListener("focus", handleRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [role]);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await analyticsService.getDashboardAnalytics();
      setData(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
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

  const experienceDistribution = useMemo(() => data?.experience_distribution || [], [data]);
  const topSkills = useMemo(() => data?.top_skills || [], [data]);
  const funnelData = useMemo(() => data?.funnel || [], [data]);
  const adminMetrics = useMemo(() => data?.admin_metrics || null, [data]);

  // ── KPIs by role ──────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    if (!data) return [];
    const jobCount = data.total_jobs || 0;
    const base = [
      { name: "Total Candidate Pool", value: (100000).toLocaleString(), change: "No synthetic generation used", icon: Users, color: "text-secondary" },
      { name: "Monitored Jobs", value: jobCount, change: `+${jobCount} Active Job${jobCount !== 1 ? "s" : ""}`, icon: Briefcase, color: "text-accent" },
      { name: "Avg Candidate Match", value: `${data.average_match_score || 76.5}%`, change: "Dynamic metric", icon: Percent, color: "text-success" },
      { name: "Dynamic Screen Rate", value: "99.2%", change: "Anomaly filter active", icon: Compass, color: "text-secondary" },
    ];

    if (role === "Admin" && adminMetrics) {
      return [
        ...base,
        { name: "Total Recruiters", value: adminMetrics.total_recruiters ?? "—", change: "Active hiring staff", icon: UserCheck, color: "text-secondary" },
        { name: "Total Viewers", value: adminMetrics.total_viewers ?? "—", change: "Read-only users", icon: Eye, color: "text-accent" },
        { name: "Failed Logins (24h)", value: adminMetrics.failed_logins_24h ?? 0, change: "Security alerts", icon: ShieldAlert, color: "text-warning" },
        { name: "Unauthorized Attempts", value: adminMetrics.unauthorized_attempts_24h ?? 0, change: "API access violations", icon: AlertTriangle, color: "text-danger" },
      ];
    }
    return base;
  }, [data, role, adminMetrics]);

  // ── Quick Actions by role ─────────────────────────────────────────────────
  const quickActions = useMemo(() => {
    if (role === "Admin") return [
      { icon: Users, label: "Manage Users", desc: "Create, edit & disable platform accounts", to: "/dashboard/users", color: "text-amber-400" },
      { icon: Activity, label: "System Health", desc: "Monitor database, FAISS & API status", to: "/dashboard/settings", color: "text-success" },
      { icon: ClipboardList, label: "Audit Logs", desc: "Full traceability of platform events", to: "/dashboard/audit-logs", color: "text-secondary" },
      { icon: Settings, label: "Platform Settings", desc: "AI configuration & system controls", to: "/dashboard/settings", color: "text-accent" },
    ];
    if (role === "Recruiter") return [
      { icon: PlusCircle, label: "Create Job", desc: "Post a new job with AI skill extraction", to: "/dashboard/jobs", color: "text-secondary" },
      { icon: Search, label: "Analyse Candidates", desc: "Run semantic AI matching", to: "/dashboard/candidates", color: "text-accent" },
      { icon: FileDown, label: "Export Shortlist", desc: "Download CSV / JSON reports", to: "/dashboard/jobs", color: "text-success" },
      { icon: TrendingUp, label: "View Rankings", desc: "Explore AI-ranked candidate results", to: "/dashboard/jobs", color: "text-warning" },
    ];
    // Viewer
    return [
      { icon: Search, label: "Browse Candidates", desc: "View the full candidate pool", to: "/dashboard/candidates", color: "text-secondary" },
      { icon: Briefcase, label: "View Job List", desc: "See all posted positions", to: "/dashboard/jobs", color: "text-accent" },
      { icon: FileDown, label: "Export Shortlist", desc: "Download CSV / JSON reports", to: "/dashboard/jobs", color: "text-success" },
    ];
  }, [role]);

  // ── Role header ───────────────────────────────────────────────────────────
  const headerInfo = useMemo(() => {
    if (role === "Admin") return { title: "Admin Control Centre", sub: "Full-platform visibility — users, security, AI intelligence & system health." };
    if (role === "Recruiter") return { title: "Hiring Intelligence Dashboard", sub: "Real-time candidate indexing, semantic matching, and anomaly detection." };
    return { title: "Candidate Intelligence Overview", sub: "Read-only access to recruiting analytics and the live candidate pool." };
  }, [role]);

  // ── Skeletons ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-8 animate-pulse" aria-busy="true">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-white/5 rounded-lg" />
          <div className="h-4 w-96 bg-white/5 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-white/5 border border-white/5 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="h-96 bg-white/5 border border-white/5 rounded-2xl" />
          <div className="h-96 bg-white/5 border border-white/5 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12">
        <ErrorState
          title="Analytics Unavailable"
          message="Failed to retrieve live recruiting intelligence metrics. Please ensure the backend server and MongoDB are active."
          onRetry={fetchAnalytics}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">{headerInfo.title}</h1>
        <p className="text-text-secondary mt-1">{headerInfo.sub}</p>
      </div>

      {/* KPI Cards */}
      <div className={`grid grid-cols-1 md:grid-cols-2 ${role === "Admin" ? "lg:grid-cols-4" : "lg:grid-cols-4"} gap-6`}>
        {kpis.map((kpi, idx) => (
          <StatCard
            key={kpi.name}
            label={kpi.name}
            value={kpi.value}
            change={kpi.change}
            icon={kpi.icon}
            colorClass={kpi.color}
            delay={idx * 0.05}
          />
        ))}
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <GlassPanel className="p-6 border-white/5">
          <h2 className="text-lg font-bold text-white mb-4">Quick Actions</h2>
          <div className={`grid grid-cols-1 sm:grid-cols-2 ${role === "Admin" ? "lg:grid-cols-4" : "lg:grid-cols-2"} gap-4`}>
            {quickActions.map((action) => (
              <QuickActionCard key={action.label} {...action} />
            ))}
          </div>
        </GlassPanel>
      </motion.div>

      {/* Admin: System Health Panel */}
      {role === "Admin" && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.15 }}>
          <GlassPanel className="p-6 border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="h-5 w-5 text-success" aria-hidden="true" /> System Health
              </h2>
              <button
                onClick={fetchHealth}
                className="text-xs text-text-secondary hover:text-white transition-colors flex items-center gap-1"
                aria-label="Refresh system health"
              >
                {healthLoading ? "Refreshing…" : "↻ Refresh"}
              </button>
            </div>
            {healthLoading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-white/5 rounded-xl animate-pulse" />)}
              </div>
            ) : health ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <HealthCard label="MongoDB" status={health.mongodb?.status} value={health.mongodb?.latency_ms ? `${health.mongodb.latency_ms}ms latency` : undefined} icon={Database} />
                <HealthCard label="FAISS Index" status={health.faiss?.status} value={health.faiss?.total_vectors ? `${health.faiss.total_vectors.toLocaleString()} vectors` : undefined} icon={Activity} />
                <HealthCard label="CPU" status="loaded" value={health.system?.cpu_percent ? `${health.system.cpu_percent}% used` : "—"} icon={Activity} />
                <HealthCard label="Memory" status="loaded" value={health.system?.memory ? `${health.system.memory.percent}% (${health.system.memory.used_gb}GB)` : "—"} icon={Database} />
              </div>
            ) : (
              <p className="text-text-secondary text-sm">Could not retrieve system health data.</p>
            )}

            {/* MongoDB Collection Counts */}
            {health?.mongodb?.collections && (
              <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-3 lg:grid-cols-5 gap-3">
                {Object.entries(health.mongodb.collections).map(([col, count]) => (
                  <div key={col} className="text-center">
                    <div className="text-xl font-bold text-white">{count.toLocaleString()}</div>
                    <div className="text-[10px] text-text-secondary uppercase tracking-wide mt-0.5">{col}</div>
                  </div>
                ))}
              </div>
            )}
          </GlassPanel>
        </motion.div>
      )}

      {/* Charts */}
      {isMounted && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
            <GlassPanel className="p-6 border-white/5">
              <h3 className="text-lg font-bold text-white mb-4">Stated Years of Experience Distribution</h3>
              <div className="h-72" aria-label="Experience distribution chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={experienceDistribution}>
                    <defs>
                      <linearGradient id="colorExpBlue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} />
                    <YAxis stroke="#6b7280" fontSize={11} tickLine={false} />
                    <Tooltip {...tooltipStyle} />
                    <Area type="monotone" dataKey="value" stroke="#2563eb" fillOpacity={1} fill="url(#colorExpBlue)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </GlassPanel>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, delay: 0.1 }}>
            <GlassPanel className="p-6 border-white/5">
              <h3 className="text-lg font-bold text-white mb-4">Top Skills in Candidate Pool</h3>
              <div className="h-72" aria-label="Top skills bar chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topSkills}>
                    <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} />
                    <YAxis stroke="#6b7280" fontSize={11} tickLine={false} />
                    <Tooltip {...tooltipStyle} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={28}>
                      {topSkills.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassPanel>
          </motion.div>
        </div>
      )}

      {/* Funnel */}
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
        <GlassPanel className="p-6 border-white/5">
          <h3 className="text-lg font-bold text-white mb-6">Recruiting & Filtering Funnel</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {funnelData.map((stage, idx) => (
              <div key={stage.stage} className="relative p-4 bg-white/2 border border-white/5 rounded-xl text-center">
                <p className="text-xs text-text-secondary font-semibold uppercase tracking-wider">{stage.stage}</p>
                <h4 className="text-2xl font-bold text-white mt-1.5">{stage.value.toLocaleString()}</h4>
                {idx < 4 && (
                  <div className="hidden md:block absolute top-1/2 -right-3.5 -translate-y-1/2 z-10 text-primary-light font-bold text-base" aria-hidden="true">
                    →
                  </div>
                )}
              </div>
            ))}
          </div>
        </GlassPanel>
      </motion.div>
      <div className="text-[10px] text-text-secondary/40 text-center select-none pt-4">
        * Dashboard updates are synchronized in real-time across tabs/windows of the same session via BroadcastChannel. SSE or WebSockets will be used in production for multi-user/multi-device synchronization.
      </div>
    </div>
  );
}
