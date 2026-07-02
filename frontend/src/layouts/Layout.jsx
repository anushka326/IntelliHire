import React from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  LogOut,
  User,
  ShieldCheck,
  ClipboardList,
  Settings,
  Eye,
  ChevronRight,
} from "lucide-react";

// ─── Role Badge Config ────────────────────────────────────────────────────────
const ROLE_BADGE = {
  Admin: {
    label: "Admin",
    className: "bg-amber-500/15 text-amber-400 border border-amber-500/25",
    icon: ShieldCheck,
  },
  Recruiter: {
    label: "Recruiter",
    className: "bg-primary/15 text-secondary border border-primary/25",
    icon: User,
  },
  Viewer: {
    label: "Viewer",
    className: "bg-white/5 text-text-secondary border border-white/10",
    icon: Eye,
  },
};

// ─── Navigation Config ────────────────────────────────────────────────────────
const RECRUITING_SUITE = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard, roles: ["Admin", "Recruiter", "Viewer"] },
  { name: "Job Intelligence", path: "/dashboard/jobs", icon: BookOpen, roles: ["Admin", "Recruiter", "Viewer"] },
  { name: "Candidates", path: "/dashboard/candidates", icon: Users, roles: ["Admin", "Recruiter", "Viewer"] },
];

const ADMIN_SECTION = [
  { name: "User Management", path: "/dashboard/users", icon: Users, roles: ["Admin"] },
  { name: "Audit Logs", path: "/dashboard/audit-logs", icon: ClipboardList, roles: ["Admin"] },
  { name: "Settings", path: "/dashboard/settings", icon: Settings, roles: ["Admin"] },
];

export default function Layout({ children }) {
  const location = useLocation();
  const { username, role, logout } = useAuth();

  const badge = ROLE_BADGE[role] || ROLE_BADGE["Viewer"];
  const BadgeIcon = badge.icon;

  const recruitingItems = RECRUITING_SUITE.filter((item) => item.roles.includes(role));
  const adminItems = ADMIN_SECTION.filter((item) => item.roles.includes(role));

  const isActive = (path) =>
    path === "/dashboard"
      ? location.pathname === "/dashboard"
      : location.pathname.startsWith(path);

  return (
    <div className="h-screen relative bg-background text-text-primary flex flex-col overflow-hidden">
      {/* Background Blobs */}
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 glass-panel border-b border-white/5 py-4 px-6 flex justify-between items-center shrink-0">
        <Link to="/dashboard" className="flex flex-col text-left group">
          <div className="flex items-center gap-2">
            <img src="/assets/logo.svg" alt="IntelliHire logo" className="h-6 w-6" />
            <span className="text-xl font-bold tracking-tight text-white font-serif group-hover:text-secondary transition-colors">
              IntelliHire
            </span>
          </div>
          <span className="text-[9px] text-text-secondary font-medium tracking-wide mt-0.5">
            Not Just Matching Skills, Discovering Potential.
          </span>
        </Link>

        {/* User Controls */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 border-r border-white/10 pr-4">
            <div className="p-1.5 bg-white/5 rounded-full border border-white/10" aria-hidden="true">
              <BadgeIcon className="h-4 w-4 text-secondary" />
            </div>
            <div className="text-left">
              <div className="text-xs font-semibold text-white">{username}</div>
              {/* Role badge */}
              <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full mt-0.5 ${badge.className}`}>
                {badge.label}
              </span>
            </div>
          </div>

          <button
            onClick={logout}
            className="p-2 hover:bg-danger/10 hover:text-danger rounded-lg text-text-secondary transition-colors focus:ring-2 focus:ring-danger"
            title="Log Out"
            aria-label="Log Out from Platform"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Body: Sidebar + Main */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Sidebar */}
        <aside className="w-full md:w-64 glass-panel border-r border-white/5 p-4 flex flex-col gap-4 shrink-0 overflow-y-auto">

          {/* Recruiting Suite Section */}
          <div>
            <div className="text-[10px] uppercase font-bold text-text-secondary tracking-wider px-3 mb-2">
              Recruiting Suite
            </div>
            <nav className="flex flex-col gap-1" aria-label="Recruiting Suite Navigation">
              {recruitingItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={`group flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${
                      active
                        ? "bg-gradient-to-r from-primary/30 to-accent/10 border border-primary/35 text-white font-medium shadow-glow/15"
                        : "text-text-secondary hover:text-white hover:bg-white/5"
                    }`}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? "text-secondary" : "text-text-secondary group-hover:text-white"}`} aria-hidden="true" />
                    <span className="flex-1 text-sm">{item.name}</span>
                    {active && <ChevronRight className="h-3.5 w-3.5 text-secondary/60" aria-hidden="true" />}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Administration Section (Admin only) */}
          {adminItems.length > 0 && (
            <div>
              <div className="text-[10px] uppercase font-bold text-amber-400/70 tracking-wider px-3 mb-2 flex items-center gap-1.5">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" /> Administration
              </div>
              <nav className="flex flex-col gap-1" aria-label="Administration Navigation">
                {adminItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path);
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      className={`group flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${
                        active
                          ? "bg-gradient-to-r from-amber-500/20 to-amber-500/5 border border-amber-500/30 text-amber-300 font-medium"
                          : "text-text-secondary hover:text-amber-300 hover:bg-amber-500/5"
                      }`}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? "text-amber-400" : "text-text-secondary group-hover:text-amber-400"}`} aria-hidden="true" />
                      <span className="flex-1 text-sm">{item.name}</span>
                      {active && <ChevronRight className="h-3.5 w-3.5 text-amber-400/60" aria-hidden="true" />}
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
}
