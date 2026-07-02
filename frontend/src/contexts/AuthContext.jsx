import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authService } from "../services/api";

const AuthContext = createContext(null);

/**
 * AuthProvider — wraps the app and provides user session, role, and
 * granular permissions. Permissions refresh automatically on login,
 * logout, and role change to prevent stale states.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  /**
   * refreshUser — validates the stored token against /auth/me.
   * - If no token → clears state, loading=false.
   * - If /auth/me succeeds → sets user + permissions.
   * - If /auth/me fails with 401/403 → clears token (expired/disabled).
   * - If /auth/me fails with any other error (network, 5xx) → falls back
   *   to localStorage values so a transient server error doesn't log the
   *   user out unexpectedly.
   */
  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      setPermissions([]);
      setLoading(false);
      return;
    }

    try {
      const me = await authService.getCurrentUser();
      setUser(me);
      setPermissions(me.permissions || []);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        // Token is genuinely expired or account disabled — clear everything
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        localStorage.removeItem("username");
        setUser(null);
        setPermissions([]);
      } else {
        // Network error or server error — keep token; build a minimal user
        // object from localStorage so the UI stays functional.
        const fallbackRole = localStorage.getItem("role") || "Viewer";
        const fallbackUsername = localStorage.getItem("username") || "";
        setUser({
          username: fallbackUsername,
          role: fallbackRole,
          _id: null,
        });
        // No permissions fetched — stay safe and grant empty list
        setPermissions([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Run once on mount to hydrate from a stored token
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  /**
   * login — calls authService.login (stores token), then immediately
   * refreshes context so isAuthenticated flips to true before the
   * calling component navigates.
   */
  const login = useCallback(async (username, password) => {
    const data = await authService.login(username, password);
    await refreshUser();
    return data;
  }, [refreshUser]);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("username");
    setUser(null);
    setPermissions([]);
    window.location.href = "/login";
  }, []);

  const hasPermission = useCallback((permission) => {
    return permissions.includes(permission);
  }, [permissions]);

  const hasRole = useCallback((roles) => {
    const currentRole = user?.role || localStorage.getItem("role") || "Viewer";
    return Array.isArray(roles) ? roles.includes(currentRole) : roles === currentRole;
  }, [user]);

  // isAuthenticated: true when we have a validated user object OR a token
  // in storage (covers the brief window between login and refreshUser completing).
  const isAuthenticated = !!user || !!localStorage.getItem("token");

  return (
    <AuthContext.Provider value={{
      user,
      role: user?.role || localStorage.getItem("role") || "Viewer",
      username: user?.username || localStorage.getItem("username") || "",
      permissions,
      isAuthenticated,
      loading,
      login,
      logout,
      hasPermission,
      hasRole,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
