import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// ─── Request Interceptor: inject JWT ──────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) config.headers["Authorization"] = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response Interceptor: handle 401 (expired/invalid token) ─────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Preserve the originally requested route for post-login redirect
      const currentPath = window.location.pathname + window.location.search;
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("username");
      if (window.location.pathname !== "/login") {
        // Store intended path so login can redirect back
        sessionStorage.setItem("redirectAfterLogin", currentPath);
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

// ==============================================================================
// AUTH SERVICE
// ==============================================================================
export const authService = {
  login: async (username, password) => {
    const formData = new FormData();
    formData.append("username", username);
    formData.append("password", password);
    const response = await api.post("/auth/login", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const { access_token, role, username: res_user } = response.data;
    localStorage.setItem("token", access_token);
    localStorage.setItem("role", role);
    localStorage.setItem("username", res_user);
    return response.data;
  },

  register: async (username, password, role = "Recruiter") => {
    const response = await api.post("/auth/register", { username, password, role });
    return response.data;
  },

  logout: () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("username");
    sessionStorage.removeItem("redirectAfterLogin");
    window.location.href = "/login";
  },

  getCurrentUser: async () => {
    const response = await api.get("/auth/me");
    return response.data;
  },

  isAuthenticated: () => !!localStorage.getItem("token"),
  getRole: () => localStorage.getItem("role") || "Viewer",
  getUsername: () => localStorage.getItem("username") || "",
};

// ==============================================================================
// JOB SERVICE
// ==============================================================================
export const jobService = {
  createJob: async (title, company, description, expMin = 0, expMax = 50, reqSkills = [], prefSkills = [], workMode = "remote", location = "") => {
    const response = await api.post("/jobs", { title, company, description, experience_min: expMin, experience_max: expMax, required_skills: reqSkills, preferred_skills: prefSkills, work_mode: workMode, location });
    return response.data;
  },

  updateJob: async (id, title, company, description, expMin, expMax, reqSkills = [], prefSkills = [], workMode = "remote", location = "") => {
    const response = await api.put(`/jobs/${id}`, { title, company, description, experience_min: expMin, experience_max: expMax, required_skills: reqSkills, preferred_skills: prefSkills, work_mode: workMode, location });
    return response.data;
  },

  deleteJob: async (id) => {
    const response = await api.delete(`/jobs/${id}`);
    return response.data;
  },

  cloneJob: async (id) => {
    const response = await api.post(`/jobs/${id}/clone`);
    return response.data;
  },

  getJobs: async () => {
    const response = await api.get("/jobs");
    return response.data;
  },

  getJob: async (id) => {
    const response = await api.get(`/jobs/${id}`);
    return response.data;
  },

  matchCandidates: async (jobId) => {
    const response = await api.post(`/jobs/${jobId}/match`);
    return response.data;
  },

  getMatchStatus: async (jobId) => {
    const response = await api.get(`/jobs/${jobId}/match-status`);
    return response.data;
  },

  getMatches: async (jobId, page = 1, limit = 20) => {
    const response = await api.get(`/jobs/${jobId}/matches?page=${page}&limit=${limit}`);
    return response.data;
  },
};

// ==============================================================================
// CANDIDATE SERVICE
// ==============================================================================
export const candidateService = {
  getCandidates: async (skip = 0, limit = 50, skills = "", expMin = null, expMax = null) => {
    let url = `/candidates?skip=${skip}&limit=${limit}`;
    if (skills) url += `&skills=${encodeURIComponent(skills)}`;
    if (expMin !== null) url += `&experience_min=${expMin}`;
    if (expMax !== null) url += `&experience_max=${expMax}`;
    const response = await api.get(url);
    return response.data;
  },

  getCandidate: async (id, jobId = null) => {
    let url = `/candidates/${id}`;
    if (jobId) url += `?job_id=${jobId}`;
    const response = await api.get(url);
    return response.data;
  },
};

// ==============================================================================
// ANALYTICS SERVICE
// ==============================================================================
export const analyticsService = {
  getDashboardAnalytics: async () => {
    const response = await api.get("/analytics");
    return response.data;
  },
};

// ==============================================================================
// EXPORT SERVICE
// ==============================================================================
export const exportService = {
  getExportUrl: (jobId, format = "csv") => {
    const token = localStorage.getItem("token");
    return `${API_BASE_URL}/jobs/${jobId}/export?format=${format}&token=${token}`;
  },

  exportToCsv: async (jobId) => {
    const response = await api.get(`/jobs/${jobId}/export?format=csv`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `shortlist_job_${jobId}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },
};

// ==============================================================================
// ADMIN SERVICE  (Admin-only operations)
// ==============================================================================
export const adminService = {
  // ── User Management ──────────────────────────────────────────────────────────
  getUsers: async ({ search = "", role = "", status = "", page = 1, limit = 20, sortBy = "created_at", sortOrder = "desc" } = {}) => {
    let url = `/admin/users?page=${page}&limit=${limit}&sort_by=${sortBy}&sort_order=${sortOrder}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (role) url += `&role_filter=${role}`;
    if (status) url += `&status_filter=${status}`;
    const response = await api.get(url);
    return response.data;
  },

  getUser: async (userId) => {
    const response = await api.get(`/admin/users/${userId}`);
    return response.data;
  },

  createUser: async (username, password, role) => {
    const response = await api.post("/admin/users", { username, password, role });
    return response.data;
  },

  updateUser: async (userId, { role, is_active } = {}) => {
    const response = await api.put(`/admin/users/${userId}`, { role, is_active });
    return response.data;
  },

  resetPassword: async (userId, newPassword) => {
    const response = await api.put(`/admin/users/${userId}/reset-password`, { new_password: newPassword });
    return response.data;
  },

  deleteUser: async (userId) => {
    const response = await api.delete(`/admin/users/${userId}`);
    return response.data;
  },

  // ── Audit & Security Logs ─────────────────────────────────────────────────
  getAuditLogs: async ({ page = 1, limit = 50, action = "", user = "", category = "" } = {}) => {
    let url = `/admin/audit-logs?page=${page}&limit=${limit}`;
    if (action) url += `&action_filter=${encodeURIComponent(action)}`;
    if (user) url += `&user_filter=${encodeURIComponent(user)}`;
    if (category) url += `&category_filter=${encodeURIComponent(category)}`;
    const response = await api.get(url);
    return response.data;
  },

  getSecurityLogs: async ({ page = 1, limit = 50, eventType = "", user = "" } = {}) => {
    let url = `/admin/security-logs?page=${page}&limit=${limit}`;
    if (eventType) url += `&event_type_filter=${encodeURIComponent(eventType)}`;
    if (user) url += `&user_filter=${encodeURIComponent(user)}`;
    const response = await api.get(url);
    return response.data;
  },

  // ── System & AI ───────────────────────────────────────────────────────────
  getSystemHealth: async () => {
    const response = await api.get("/admin/system/health");
    return response.data;
  },

  rebuildFaiss: async () => {
    const response = await api.post("/admin/faiss/rebuild");
    return response.data;
  },
};
