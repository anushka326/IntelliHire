import React, { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Layout from "./layouts/Layout";
import Dashboard from "./pages/Dashboard";
import JobIntelligence from "./pages/JobIntelligence";
import Candidates from "./pages/Candidates";
import CandidateDetail from "./pages/CandidateDetail";
import Login from "./pages/Login";
import Home from "./pages/Home";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ShieldX, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

// Admin-only pages (lazy-loaded to keep initial bundle small)
const UserManagement = lazy(() => import("./pages/UserManagement"));
const AuditLogs = lazy(() => import("./pages/AuditLogs"));
const Settings = lazy(() => import("./pages/Settings"));

// ─── Loading Spinner ──────────────────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="flex-1 flex items-center justify-center min-h-screen bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-text-secondary text-sm">Loading…</p>
      </div>
    </div>
  );
}

// ─── 403 Unauthorized Page ────────────────────────────────────────────────────
function UnauthorizedPage() {
  return (
    <div className="flex-1 flex items-center justify-center min-h-screen bg-background px-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-full bg-danger/10 border border-danger/20 flex items-center justify-center mx-auto mb-6">
          <ShieldX className="w-10 h-10 text-danger" />
        </div>
        <h1 className="text-3xl font-extrabold text-white mb-2">Access Denied</h1>
        <p className="text-text-secondary mb-8 leading-relaxed">
          You don't have the required permissions to view this page.
          Contact your administrator if you believe this is a mistake.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-dark rounded-xl text-white font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

// ─── Protected Route (any authenticated user) ────────────────────────────────
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!isAuthenticated) {
    sessionStorage.setItem("redirectAfterLogin", location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  return children ? children : <Layout />;
}

// ─── Role Route (restricted to specific roles) ───────────────────────────────
function RoleRoute({ children, allowedRoles }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!isAuthenticated) {
    sessionStorage.setItem("redirectAfterLogin", location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(role)) {
    return <UnauthorizedPage />;
  }
  return children;
}

// ─── Scroll To Top on Route Change ───────────────────────────────────────────
function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Login />} />

            {/* Protected Dashboard Suite (Nested Routing) */}
            <Route path="/dashboard" element={<ProtectedRoute />}>
              <Route index element={<Dashboard />} />
              <Route path="jobs" element={<JobIntelligence />} />
              <Route path="candidates" element={<Candidates />} />
              <Route path="candidates/:id" element={<CandidateDetail />} />

              {/* Admin-only Routes */}
              <Route
                path="users"
                element={
                  <RoleRoute allowedRoles={["Admin"]}>
                    <UserManagement />
                  </RoleRoute>
                }
              />
              <Route
                path="audit-logs"
                element={
                  <RoleRoute allowedRoles={["Admin"]}>
                    <AuditLogs />
                  </RoleRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <RoleRoute allowedRoles={["Admin"]}>
                    <Settings />
                  </RoleRoute>
                }
              />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
