import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, 
  Briefcase, 
  FileText, 
  Download, 
  Sparkles, 
  Compass,
  ArrowRight,
  Edit,
  Trash,
  CheckCircle,
  AlertTriangle,
  RefreshCw
} from "lucide-react";

// Work Mode Constants
const WORK_MODES = {
  REMOTE: "remote",
  HYBRID: "hybrid",
  ONSITE: "onsite"
};
import { jobService, exportService } from "../services/api";
import Button from "../components/ui/Button";
import GlassPanel from "../components/ui/GlassPanel";
import ScoreBadge from "../components/ui/ScoreBadge";
import ErrorState from "../components/ui/ErrorState";
import { useAuth } from "../contexts/AuthContext";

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

export default function JobIntelligence() {
  const { role } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [activeJobId, setActiveJobId] = useState("");
  const [activeJob, setActiveJob] = useState(null);
  const [matches, setMatches] = useState([]);
  
  // Loading and Error States
  const [jobsLoading, setJobsLoading] = useState(true);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [jobsError, setJobsError] = useState(false);
  const [matchingError, setMatchingError] = useState(false);

  // Form State
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [minExp, setMinExp] = useState(5);
  const [maxExp, setMaxExp] = useState(9);
  const [workMode, setWorkMode] = useState(WORK_MODES.REMOTE);
  const [location, setLocation] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMinExp, setEditMinExp] = useState(5);
  const [editMaxExp, setEditMaxExp] = useState(9);
  const [editWorkMode, setEditWorkMode] = useState(WORK_MODES.REMOTE);
  const [editLocation, setEditLocation] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const [matchStatus, setMatchStatus] = useState(null);
  const [pollingJobId, setPollingJobId] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalMatches, setTotalMatches] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  // Toast & Modal States
  const [toast, setToast] = useState(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    fetchJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let intervalId = null;
    if (pollingJobId) {
      intervalId = setInterval(async () => {
        try {
          const status = await jobService.getMatchStatus(pollingJobId);
          setMatchStatus(status);
          if (status.status === "completed") {
            setPollingJobId(null);
            setMatchingLoading(false);
            fetchMatches(pollingJobId, 1);
          } else if (status.status === "failed") {
            setPollingJobId(null);
            setMatchingLoading(false);
            setMatchingError(true);
          }
        } catch (err) {
          console.error("Error polling match status", err);
          setPollingJobId(null);
          setMatchingLoading(false);
          setMatchingError(true);
        }
      }, 1000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [pollingJobId]);

  const fetchJobs = async () => {
    setJobsLoading(true);
    setJobsError(false);
    try {
      const res = await jobService.getJobs();
      setJobs(res);
      if (res.length > 0 && !activeJobId) {
        handleSelectJob(res[0]._id);
      }
    } catch (err) {
      console.error("Failed to load jobs", err);
      setJobsError(true);
    } finally {
      setJobsLoading(false);
    }
  };

  const fetchMatches = async (jobId, pageNum) => {
    try {
      const res = await jobService.getMatches(jobId, pageNum, 20);
      setMatches(res.matches);
      setTotalMatches(res.total);
      setTotalPages(res.pages);
      setPage(res.page);
      setHasNext(res.has_next);
      setHasPrevious(res.has_previous);
    } catch (err) {
      console.error("Failed to load matches", err);
    }
  };

  const handlePageChange = async (pageNum) => {
    setMatchingLoading(true);
    await fetchMatches(activeJobId, pageNum);
    setMatchingLoading(false);
  };

  const handleSelectJob = async (jobId) => {
    setActiveJobId(jobId);
    setMatchingLoading(true);
    setMatchingError(false);
    setIsEditing(false); // Stop editing when switching jobs
    setMatchStatus(null);
    setPollingJobId(null);
    try {
      const jobDetails = await jobService.getJob(jobId);
      setActiveJob(jobDetails);
      
      const status = await jobService.getMatchStatus(jobId);
      setMatchStatus(status);
      
      if (status.status === "completed") {
        setMatchingLoading(false);
        await fetchMatches(jobId, 1);
      } else if (status.status === "pending" || status.status === "in_progress") {
        setPollingJobId(jobId);
      } else {
        if (role !== "Viewer") {
          await jobService.matchCandidates(jobId);
          setPollingJobId(jobId);
        } else {
          setMatchingLoading(false);
          setMatches([]);
        }
      }
    } catch (err) {
      console.error("Failed to load matches", err);
      setMatchingError(true);
      setMatchingLoading(false);
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (minExp < 0 || minExp > maxExp) {
      showToast("Invalid experience range. Minimum experience cannot exceed maximum experience.", "error");
      return;
    }
    setFormLoading(true);
    try {
      const res = await jobService.createJob(
        title, 
        company, 
        description, 
        minExp, 
        maxExp, 
        [], 
        [], 
        workMode, 
        workMode === WORK_MODES.REMOTE ? "" : location
      );
      showToast("Job role created and matching started.", "success");
      await fetchJobs();
      handleSelectJob(res.id);
      setShowAddForm(false);
      setTitle("");
      setCompany("");
      setDescription("");
      setMinExp(5);
      setMaxExp(9);
      setWorkMode(WORK_MODES.REMOTE);
      setLocation("");
      
      try {
        const syncChannel = new BroadcastChannel("dashboard_sync");
        syncChannel.postMessage("refresh");
        syncChannel.close();
      } catch (bcErr) {
        console.error("Failed to broadcast job change", bcErr);
      }
    } catch (err) {
      console.error("Failed to create job", err);
      showToast(err.response?.data?.detail || "Failed to create job due to validation errors.", "error");
    } finally {
      setFormLoading(false);
    }
  };

  const handleStartEdit = () => {
    if (!activeJob) return;
    setEditTitle(activeJob.title || "");
    setEditCompany(activeJob.company || "");
    setEditDescription(activeJob.description || "");
    setEditMinExp(activeJob.experience_min ?? 5);
    setEditMaxExp(activeJob.experience_max ?? 9);
    setEditWorkMode(activeJob.work_mode || WORK_MODES.REMOTE);
    setEditLocation(activeJob.location || "");
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const handleUpdateJob = async (e) => {
    e.preventDefault();
    if (editMinExp < 0 || editMinExp > editMaxExp) {
      showToast("Invalid experience range. Minimum experience cannot exceed maximum experience.", "error");
      return;
    }
    setEditLoading(true);
    try {
      await jobService.updateJob(
        activeJobId,
        editTitle,
        editCompany,
        editDescription,
        editMinExp,
        editMaxExp,
        [], // required_skills (empty triggers re-extraction)
        activeJob.preferred_skills || [],
        editWorkMode,
        editWorkMode === WORK_MODES.REMOTE ? "" : editLocation
      );
      showToast("Job role updated. Re-matching started.", "success");
      setIsEditing(false);
      setMatchingLoading(true);
      setMatchStatus({ status: "in_progress", progress: 0, step: "caching_check", message: "Starting re-matching..." });
      setPollingJobId(activeJobId);
      await fetchJobs();
      
      try {
        const syncChannel = new BroadcastChannel("dashboard_sync");
        syncChannel.postMessage("refresh");
        syncChannel.close();
      } catch (bcErr) {
        console.error("Failed to broadcast job change", bcErr);
      }
    } catch (err) {
      console.error("Failed to update job", err);
      showToast(err.response?.data?.detail || "Failed to update job due to validation errors.", "error");
    } finally {
      setEditLoading(false);
    }
  };

  const triggerDeleteJob = () => {
    setConfirmDeleteOpen(true);
  };

  const handleDeleteJob = async () => {
    setConfirmDeleteOpen(false);
    showToast("Deleting job role...", "info");
    try {
      await jobService.deleteJob(activeJobId);
      showToast("Job role deleted successfully.", "success");
      
      try {
        const syncChannel = new BroadcastChannel("dashboard_sync");
        syncChannel.postMessage("refresh");
        syncChannel.close();
      } catch (bcErr) {
        console.error("Failed to broadcast job change", bcErr);
      }
      
      setActiveJobId(null);
      setActiveJob(null);
      setMatches([]);
      await fetchJobs();
    } catch (err) {
      console.error("Failed to delete job", err);
      showToast(err.response?.data?.detail || "Failed to delete job.", "error");
    }
  };

  const handleExport = async () => {
    if (!activeJobId) return;
    try {
      await exportService.exportToCsv(activeJobId);
    } catch (err) {
      console.error("Failed to export candidates", err);
    }
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Job Intelligence & Semantic Matcher</h1>
          <p className="text-text-secondary mt-1">Configure role requirements, dynamically extract skills, and run vector search queries.</p>
        </div>
        {(role === "Admin" || role === "Recruiter") && (
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 shrink-0"
            ariaLabel="Add new job profile description"
          >
            <Plus className="h-5 w-5" aria-hidden="true" /> Add Job Profile
          </Button>
        )}
      </div>

      {/* Slide-out Form Overlay */}
      <AnimatePresence>
        {(role === "Admin" || role === "Recruiter") && showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="w-full overflow-hidden"
          >
            <GlassPanel className="p-6 border-primary/20">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Plus className="h-5 w-5 text-secondary" aria-hidden="true" /> Create New Job Description
              </h3>
              <form onSubmit={handleCreateJob} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Role Title</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="e.g. Senior AI Engineer"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Company Name</label>
                    <input
                      type="text"
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      placeholder="e.g. Redrob AI"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Minimum Experience (Yrs)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={minExp}
                      onChange={(e) => setMinExp(parseInt(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Maximum Experience (Yrs)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={maxExp}
                      onChange={(e) => setMaxExp(parseInt(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Work Mode</label>
                    <select
                      value={workMode}
                      onChange={(e) => setWorkMode(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                    >
                      <option value={WORK_MODES.REMOTE}>Remote</option>
                      <option value={WORK_MODES.HYBRID}>Hybrid</option>
                      <option value={WORK_MODES.ONSITE}>Onsite</option>
                    </select>
                  </div>
                  {(workMode === WORK_MODES.HYBRID || workMode === WORK_MODES.ONSITE) && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Location</label>
                      <input
                        type="text"
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        placeholder="e.g. Toronto, ON"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Paste Job Description Text</label>
                  <textarea
                    required
                    rows={6}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                    placeholder="Paste details of the role here... Skills and requirements will be parsed dynamically."
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    onClick={() => setShowAddForm(false)}
                    variant="secondary"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={formLoading}
                  >
                    Analyze & Create
                  </Button>
                </div>
              </form>
            </GlassPanel>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid Selector & Match Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Left Side: Job selector list */}
        <div className="lg:col-span-1 space-y-4">
          <div className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Active Job Postings</div>
          
          {jobsLoading ? (
            <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading jobs list">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-20 bg-white/5 border border-white/5 rounded-xl" />
              ))}
            </div>
          ) : jobsError ? (
            <div className="p-4 bg-danger/10 border border-danger/20 rounded-xl text-center text-xs text-danger">
              Failed to load jobs list.
            </div>
          ) : jobs.length > 0 ? (
            <div className="flex flex-col gap-3">
              {jobs.map((job) => {
                const isActive = job._id === activeJobId;
                return (
                  <button
                    key={job._id}
                    onClick={() => handleSelectJob(job._id)}
                    className={`p-4 text-left rounded-xl transition-all duration-200 border ${
                      isActive 
                        ? "bg-gradient-to-br from-primary/20 to-accent/5 border-primary shadow-glow/10 text-white" 
                        : "bg-surface/50 border-white/5 text-text-secondary hover:bg-surface hover:text-white"
                    }`}
                    aria-current={isActive ? "true" : undefined}
                  >
                    <div className="font-bold truncate text-sm">{job.title}</div>
                    <p className="text-xs text-text-secondary/70 line-clamp-2 mt-1 mb-1.5 leading-normal">
                      {job.description}
                    </p>
                    <div className="flex flex-col gap-1.5 items-start">
                      {/* Highlighted Company Name with Graceful Truncation and Tooltip */}
                      <span 
                        className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded bg-secondary/15 text-secondary border border-secondary/20 max-w-[150px] truncate"
                        title={job.company}
                      >
                        {job.company}
                      </span>
                      
                      {/* Work Mode & Location Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className={`px-1.5 py-0.5 rounded-[4px] text-[8px] font-bold uppercase tracking-wider ${
                          job.work_mode === WORK_MODES.REMOTE 
                            ? "bg-success/15 border border-success/20 text-success-light"
                            : job.work_mode === WORK_MODES.HYBRID
                              ? "bg-warning/15 border border-warning/20 text-warning-light"
                              : "bg-accent/15 border border-accent/20 text-primary-light"
                        }`}>
                          {job.work_mode || WORK_MODES.REMOTE}
                        </span>
                        {job.work_mode && job.work_mode !== WORK_MODES.REMOTE && job.location && (
                          <span 
                            className="text-[9px] text-text-secondary truncate max-w-[100px] font-medium" 
                            title={job.location}
                          >
                            ({job.location})
                          </span>
                        )}
                      </div>
                    </div>
                    {job.required_skills && job.required_skills.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2.5">
                        {job.required_skills.slice(0, 5).map((s) => (
                          <span 
                            key={s} 
                            className="px-1.5 py-0.5 rounded bg-white/5 border border-white/5 text-[9px] text-secondary font-semibold"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-6 bg-white/2 border border-white/5 rounded-xl text-center text-xs text-text-secondary">
              No active job profiles found.
            </div>
          )}
        </div>

        {/* Right Side: Matched results panel */}
        <div className="lg:col-span-3">
          {pollingJobId || (matchStatus && matchStatus.status !== "completed" && matchStatus.status !== "failed" && matchStatus.status !== "not_started") ? (
            <div className="glass-panel p-8 rounded-2xl border border-white/5 space-y-6 select-none text-left">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/5 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-ping"></span>
                    AI-Powered Candidate Matcher
                  </h3>
                  <p className="text-xs text-text-secondary mt-1">Analyzing top candidate pool against role requirements...</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold text-text-secondary bg-white/5 px-4 py-2 rounded-xl">
                  <div>Elapsed: <span className="text-white font-mono">{matchStatus?.elapsed_seconds || 0}s</span></div>
                  <div className="w-px h-3 bg-white/10"></div>
                  <div>Remaining: <span className="text-secondary font-mono">{matchStatus?.estimated_remaining_seconds !== undefined ? `${matchStatus.estimated_remaining_seconds}s` : "estimating..."}</span></div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold text-text-secondary">
                  <span>{matchStatus?.message || "Running..."}</span>
                  <span className="text-secondary font-mono">{matchStatus?.progress || 0}%</span>
                </div>
                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <motion.div 
                    className="h-full bg-gradient-to-r from-primary via-secondary to-accent shadow-glow"
                    initial={{ width: 0 }}
                    animate={{ width: `${matchStatus?.progress || 0}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
              </div>

              {/* Checklist Steps */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {[
                  { key: "caching_check", label: "Check job embedding cache" },
                  { key: "embedding_generation", label: "Generate job embedding representation" },
                  { key: "faiss_search", label: "Search FAISS index for candidate IDs" },
                  { key: "profile_fetching", label: "Retrieve candidate profiles in bulk" },
                  { key: "candidate_evaluation", label: "Evaluate candidates in parallel" },
                  { key: "ranking_update", label: "Update rankings database" }
                ].map((step, idx) => {
                  const stepsOrder = ["caching_check", "embedding_generation", "faiss_search", "profile_fetching", "candidate_evaluation", "ranking_update"];
                  const currentStepIdx = stepsOrder.indexOf(matchStatus?.step || "caching_check");
                  const stepIdx = stepsOrder.indexOf(step.key);
                  
                  let stepStatus = "waiting"; // waiting, active, completed
                  if (matchStatus?.status === "completed") {
                    stepStatus = "completed";
                  } else if (stepIdx < currentStepIdx) {
                    stepStatus = "completed";
                  } else if (stepIdx === currentStepIdx && matchStatus?.status !== "pending") {
                    stepStatus = "active";
                  }

                  return (
                    <div 
                      key={step.key} 
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 ${
                        stepStatus === "completed" 
                          ? "bg-success/5 border-success/10 text-success-light" 
                          : stepStatus === "active"
                            ? "bg-secondary/15 border-secondary/20 text-white font-semibold"
                            : "bg-white/2 border-white/5 text-text-secondary"
                      }`}
                    >
                      {stepStatus === "completed" ? (
                        <span className="w-5 h-5 rounded-full bg-success/20 text-success-light flex items-center justify-center font-bold">✓</span>
                      ) : stepStatus === "active" ? (
                        <span className="w-5 h-5 border-2 border-secondary/30 border-t-secondary rounded-full animate-spin"></span>
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-white/5 border border-white/10 text-text-secondary flex items-center justify-center font-bold font-mono">{idx + 1}</span>
                      )}
                      <span>{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : matchingLoading ? (
            <div className="glass-panel p-12 flex flex-col justify-center items-center gap-4 h-[400px]" aria-busy="true" aria-label="Searching semantic candidate matches">
              <span className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin"></span>
              <p className="text-xs text-text-secondary font-medium uppercase tracking-widest animate-pulse">Running semantic matching query...</p>
            </div>
          ) : matchingError ? (
            <div className="glass-panel p-12 h-[400px] flex items-center justify-center">
              <ErrorState 
                title="Match Service Error" 
                message="An error occurred while loading matches for this job profile. Check backend logs for vector computation."
                onRetry={() => handleSelectJob(activeJobId)}
              />
            </div>
          ) : activeJob ? (
            isEditing ? (
              <GlassPanel className="p-6 border-white/5 space-y-6">
                <div className="border-b border-white/5 pb-4">
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Edit className="h-6 w-6 text-secondary" aria-hidden="true" /> Edit Job Role
                  </h2>
                  <p className="text-xs text-text-secondary mt-0.5">Modify parameters for active role: {activeJob.title}</p>
                </div>
                
                <form onSubmit={handleUpdateJob} className="space-y-4 text-left">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Role Title</label>
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        placeholder="e.g. Senior AI Engineer"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Company Name</label>
                      <input
                        type="text"
                        required
                        value={editCompany}
                        onChange={(e) => setEditCompany(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        placeholder="e.g. Redrob AI"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Minimum Experience (Yrs)</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={editMinExp}
                        onChange={(e) => setEditMinExp(parseInt(e.target.value))}
                        className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Maximum Experience (Yrs)</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={editMaxExp}
                        onChange={(e) => setEditMaxExp(parseInt(e.target.value))}
                        className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Work Mode</label>
                      <select
                        value={editWorkMode}
                        onChange={(e) => setEditWorkMode(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                      >
                        <option value={WORK_MODES.REMOTE}>Remote</option>
                        <option value={WORK_MODES.HYBRID}>Hybrid</option>
                        <option value={WORK_MODES.ONSITE}>Onsite</option>
                      </select>
                    </div>
                    {(editWorkMode === WORK_MODES.HYBRID || editWorkMode === WORK_MODES.ONSITE) && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Location</label>
                        <input
                          type="text"
                          required
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                          placeholder="e.g. Toronto, ON"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">Paste Job Description Text</label>
                    <textarea
                      required
                      rows={8}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-sm leading-relaxed"
                      placeholder="Paste details of the role here..."
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <Button
                      onClick={handleCancelEdit}
                      variant="secondary"
                      type="button"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      loading={editLoading}
                    >
                      Save Changes
                    </Button>
                  </div>
                </form>
              </GlassPanel>
            ) : (
              <GlassPanel className="p-6 border-white/5 space-y-6">
                
                {/* Header Info */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-white/5 pb-4 gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                      <Briefcase className="h-6 w-6 text-secondary" aria-hidden="true" /> {activeJob.title}
                    </h2>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Matching candidates for <span className="font-semibold text-white">{activeJob.company}</span> • Experience sweetspot: {activeJob.experience_min}-{activeJob.experience_max} Yrs • <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ml-1.5 ${
                        activeJob.work_mode === WORK_MODES.REMOTE 
                          ? "bg-success/15 border border-success/20 text-success-light"
                          : activeJob.work_mode === WORK_MODES.HYBRID
                            ? "bg-warning/15 border border-warning/20 text-warning-light"
                            : "bg-accent/15 border border-accent/20 text-primary-light"
                      }`}>
                        {activeJob.work_mode || WORK_MODES.REMOTE}
                      </span>
                      {activeJob.work_mode && activeJob.work_mode !== WORK_MODES.REMOTE && activeJob.location && (
                        <span className="text-text-primary ml-1 text-[11px] font-medium">({activeJob.location})</span>
                      )}
                    </p>
                  </div>
                  
                  <div className="flex gap-2 shrink-0">
                    {activeJob.can_edit && (
                      <Button
                        onClick={handleStartEdit}
                        variant="secondary"
                        size="sm"
                        className="flex items-center gap-1.5"
                      >
                        <Edit className="h-4 w-4" aria-hidden="true" /> Edit Job Role
                      </Button>
                    )}
                    {activeJob.can_delete && (
                      <Button
                        onClick={triggerDeleteJob}
                        variant="secondary"
                        size="sm"
                        className="flex items-center gap-1.5 bg-danger/10 hover:bg-danger/25 text-danger border border-danger/20 hover:border-danger/35"
                      >
                        <Trash className="h-4 w-4" aria-hidden="true" /> Delete Job Role
                      </Button>
                    )}
                    {matches.length > 0 && (
                      <Button
                        onClick={handleExport}
                        variant="secondary"
                        size="sm"
                        className="flex items-center gap-1.5 shrink-0"
                        ariaLabel="Export candidate match details as CSV file"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" /> Export CSV Shortlist
                      </Button>
                    )}
                  </div>
                </div>

                {/* Job Description Info */}
                <div className="p-5 bg-white/5 border border-white/5 rounded-2xl text-left space-y-3 shadow-inner">
                  <div>
                    <h3 className="text-xs uppercase font-extrabold text-secondary tracking-wider">Job Description</h3>
                    <p className="text-sm text-text-secondary leading-relaxed mt-1.5 whitespace-pre-line">
                      {activeJob.description}
                    </p>
                  </div>
                  {(activeJob.required_skills?.length > 0 || activeJob.preferred_skills?.length > 0) && (
                    <div className="flex flex-col sm:flex-row flex-wrap gap-x-8 gap-y-2 pt-3 border-t border-white/5 text-xs">
                      {activeJob.required_skills?.length > 0 && (
                        <div className="text-left">
                          <span className="font-bold text-white mr-1.5">Required Skills:</span>
                          <span className="text-text-secondary">{activeJob.required_skills.join(", ")}</span>
                        </div>
                      )}
                      {activeJob.preferred_skills?.length > 0 && (
                        <div className="text-left">
                          <span className="font-bold text-white mr-1.5">Preferred Skills:</span>
                          <span className="text-text-secondary">{activeJob.preferred_skills.join(", ")}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Match Table */}
                {matches.length > 0 ? (
                  <div className="space-y-6">
                    <div className="overflow-x-auto select-text">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-xs font-bold text-text-secondary uppercase tracking-wider border-b border-white/5 pb-2">
                            <th className="py-3 px-4">Rank</th>
                            <th className="py-3 px-4">Candidate</th>
                            <th className="py-3 px-4">Location</th>
                            <th className="py-3 px-4 text-center">Match Score</th>
                            <th className="py-3 px-4 text-center">Potential</th>
                            <th className="py-3 px-4">Talent Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-sm">
                          {matches.map((match, idx) => {
                            const rank = (page - 1) * 20 + idx + 1;
                            return (
                              <tr key={match.candidate_id} className="hover:bg-white/2 transition-colors">
                                <td className="py-4 px-4 font-bold text-text-secondary">#{rank}</td>
                                <td className="py-4 px-4">
                                  <div className="font-semibold text-white">{match.anonymized_name}</div>
                                  <div className="text-xs text-text-secondary mt-0.5">{match.current_title}</div>
                                </td>
                                <td className="py-4 px-4 text-xs text-gray-300">{match.location}</td>
                                <td className="py-4 px-4 text-center">
                                  <ScoreBadge score={match.match_score} />
                                </td>
                                <td className="py-4 px-4 text-center font-bold text-secondary">
                                  {match.potential_score}
                                </td>
                                <td className="py-4 px-4">
                                  {match.is_hidden_talent ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent/15 border border-accent/20 text-[10px] font-bold text-primary-light uppercase tracking-wider animate-pulse">
                                      <Sparkles className="h-3 w-3" aria-hidden="true" /> Hidden Talent
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-white/5 text-[9px] text-text-secondary font-semibold uppercase">Standard Fit</span>
                                  )}
                                </td>
                                <td className="py-4 px-4 text-right">
                                  <Link
                                    to={`/dashboard/candidates/${match.candidate_id}?job_id=${activeJobId}`}
                                    className="inline-flex items-center gap-1 text-xs text-secondary hover:text-white font-bold"
                                  >
                                    View Profile <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                  </Link>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Server-side Pagination Controls */}
                    <div className="flex justify-center items-center gap-4 pt-4 border-t border-white/5 select-none">
                      <Button
                        onClick={() => handlePageChange(page - 1)}
                        disabled={!hasPrevious}
                        variant="secondary"
                        size="sm"
                      >
                        Previous Page
                      </Button>
                      <span className="px-4 py-2 font-semibold text-white bg-white/5 border border-white/5 rounded-lg text-sm">
                        Page {page} of {totalPages}
                      </span>
                      <Button
                        onClick={() => handlePageChange(page + 1)}
                        disabled={!hasNext}
                        variant="secondary"
                        size="sm"
                      >
                        Next Page
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-text-secondary">
                    <FileText className="h-12 w-12 text-text-secondary/60 mx-auto mb-3" aria-hidden="true" />
                    <p className="font-semibold text-white text-sm">No candidate matches found</p>
                    <p className="text-xs mt-1">
                      {role === "Viewer"
                        ? "Matching has not been started for this job. Contact a recruiter or admin to run semantic matching."
                        : "Review the job parameters and ensure candidate ingestion index is built."}
                    </p>
                  </div>
                )}
              </GlassPanel>
            )
          ) : (
            <GlassPanel className="p-12 text-center text-text-secondary h-[400px] flex flex-col justify-center items-center">
              <Compass className="h-12 w-12 text-text-secondary/50 mx-auto mb-3" aria-hidden="true" />
              <p className="font-semibold text-white">No Active Job Posting Selected</p>
              <p className="text-xs mt-1.5 max-w-sm leading-relaxed">Select an active job posting from the left sidebar or create a new job profile to generate candidate matches.</p>
            </GlassPanel>
          )}
        </div>

      </div>

      {/* Toast & Confirmation Modal */}
      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete Job Role?"
        message={`Are you sure you want to delete the '${activeJob?.title}' job role? This action cannot be undone, and will remove all associated candidate rankings and reports.`}
        onConfirm={handleDeleteJob}
        onCancel={() => setConfirmDeleteOpen(false)}
        danger
      />

      <AnimatePresence>
        {toast && <Toast message={toast.message} type={toast.type} />}
      </AnimatePresence>
    </div>
  );
}
