import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { authService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
import GlassPanel from "../components/ui/GlassPanel";
import {
  Lock,
  User,
  Briefcase,
  UserPlus,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle
} from "lucide-react";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  // Use context login — this calls refreshUser() so AuthContext state
  // is fully updated BEFORE navigate() is called.
  const { login: contextLogin, isAuthenticated } = useAuth();

  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Recruiter");

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);

  // If the user is already authenticated, redirect away from login
  useEffect(() => {
    if (isAuthenticated) {
      const redirect = sessionStorage.getItem("redirectAfterLogin") || "/dashboard";
      sessionStorage.removeItem("redirectAfterLogin");
      navigate(redirect, { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Sync state based on route path
  useEffect(() => {
    if (location.pathname === "/signup") {
      setIsRegister(true);
    } else {
      setIsRegister(false);
    }
    // Clear inputs and errors on route change
    setUsername("");
    setPassword("");
    setErrors({});
    setApiError("");
  }, [location.pathname]);

  const validateForm = () => {
    const newErrors = {};
    if (!username.trim()) {
      newErrors.username = "Username is required";
    } else if (username.length < 3) {
      newErrors.username = "Username must be at least 3 characters";
    }

    if (!password) {
      newErrors.password = "Password is required";
    } else if (password.length < 5) {
      newErrors.password = "Password must be at least 5 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");

    if (!validateForm()) return;

    setLoading(true);
    try {
      if (isRegister) {
        await authService.register(username, password, role);
        navigate("/login");
        setApiError("Registration successful! Please login.");
      } else {
        // Use context login — refreshes user state in AuthContext so
        // ProtectedRoute sees isAuthenticated=true before navigate fires.
        await contextLogin(username, password);
        // Navigation is handled by the isAuthenticated useEffect above.
        // (No explicit navigate call needed here — context update triggers it.)
      }
    } catch (err) {
      setApiError(err.response?.data?.detail || "Authentication request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen relative flex items-center justify-center bg-background px-4 font-sans">
      {/* Background Blobs */}
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
        <div className="blob blob-3"></div>
      </div>

      {/* Floating Home Link */}
      <div className="absolute top-6 left-6 z-10">
        <Link 
          to="/" 
          className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-white transition-colors"
          aria-label="Back to Homepage"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Homepage
        </Link>
      </div>

      <div
        className="w-full max-w-md animate-fade-in-up"
      >
        <GlassPanel className="p-8 border-white/5 shadow-glass">
          
          {/* Header Brand */}
          <div className="flex flex-col items-center mb-8">
            <img src="/assets/logo.svg" alt="IntelliHire logo" className="h-14 w-14 mb-3" />
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              {isRegister ? "Create Account" : "Access Platform"}
            </h1>
            <p className="text-xs text-text-secondary mt-1.5 text-center px-4 leading-relaxed">
              Not Just Matching Skills, Discovering Potential.
            </p>
          </div>

          {/* Form Actions */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {apiError && (
              <div 
                className={`p-3 rounded-lg text-xs font-semibold flex items-start gap-2 ${
                  apiError.includes("successful") 
                    ? "bg-success/10 border border-success/20 text-success" 
                    : "bg-danger/10 border border-danger/20 text-danger"
                }`}
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{apiError}</span>
              </div>
            )}

            {/* Username Input */}
            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Username</label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-text-secondary" aria-hidden="true" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-lg border bg-black/35 text-white placeholder-gray-500 focus:outline-none transition-all ${
                    errors.username 
                      ? "border-danger focus:ring-1 focus:ring-danger" 
                      : "border-white/10 focus:border-primary focus:ring-1 focus:ring-primary"
                  }`}
                  placeholder="recruiter_name"
                  aria-invalid={!!errors.username}
                  aria-describedby={errors.username ? "username-error" : undefined}
                />
              </div>
              {errors.username && (
                <div id="username-error" className="text-xs text-danger font-medium flex items-center gap-1.5 pt-0.5">
                  <AlertCircle className="h-3.5 w-3.5" /> {errors.username}
                </div>
              )}
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-text-secondary" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full pl-10 pr-10 py-2.5 rounded-lg border bg-black/35 text-white placeholder-gray-500 focus:outline-none transition-all ${
                    errors.password 
                      ? "border-danger focus:ring-1 focus:ring-danger" 
                      : "border-white/10 focus:border-primary focus:ring-1 focus:ring-primary"
                  }`}
                  placeholder="••••••••"
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "password-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-text-secondary hover:text-white transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <div id="password-error" className="text-xs text-danger font-medium flex items-center gap-1.5 pt-0.5">
                  <AlertCircle className="h-3.5 w-3.5" /> {errors.password}
                </div>
              )}
            </div>

            {/* Role selection — Admin excluded from public signup */}
            {isRegister && (
              <div className="space-y-1.5">
                <label htmlFor="role" className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Assign Platform Role</label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-3 h-4 w-4 text-text-secondary" aria-hidden="true" />
                  <select
                    id="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-white/10 bg-surface text-white focus:outline-none focus:border-primary transition-all appearance-none"
                    aria-label="Assign Platform Role"
                  >
                    <option value="Recruiter" className="bg-surface">Recruiter — Read &amp; Write</option>
                    <option value="Viewer" className="bg-surface">Viewer — Read Only</option>
                  </select>
                </div>
                {/* Admin note */}
                <p className="text-[11px] text-text-secondary leading-relaxed pt-0.5">
                  🔒 <span className="text-warning/80">Need admin access?</span> Contact your system administrator — Admin accounts are provisioned by an existing Admin.
                </p>
              </div>
            )}

            {/* Submission Button */}
            <Button
              type="submit"
              loading={loading}
              className="w-full py-3 font-bold uppercase tracking-wider text-xs"
              ariaLabel={isRegister ? "Submit registration" : "Authenticate credentials"}
            >
              {isRegister ? "Sign Up" : "Access Platform"}
            </Button>
          </form>


          {/* Toggle Tab */}
          <div className="mt-6 text-center">
            <button
              onClick={() => {
                if (isRegister) {
                  navigate("/login");
                } else {
                  navigate("/signup");
                }
              }}
              className="text-sm text-text-secondary hover:text-white transition-colors inline-flex items-center gap-1.5 focus:outline-none"
              aria-label={isRegister ? "Switch to Login screen" : "Switch to Signup screen"}
            >
              {isRegister ? (
                <>
                  Already have an account? <span className="text-secondary font-bold hover:underline">Sign In</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" /> Need access? <span className="text-secondary font-bold hover:underline">Create Account</span>
                </>
              )}
            </button>
          </div>

        </GlassPanel>
      </div>
    </div>
  );
}
