import React, { useState, useEffect } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  User,
  Briefcase,
  MapPin,
  GraduationCap,
  Award,
  MessageSquare,
  Sparkles,
  CheckCircle,
  HelpCircle,
  Clock,
  ArrowLeft,
  Lock,
  ShieldAlert,
  Eye,
} from "lucide-react";
import { candidateService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import GlassPanel from "../components/ui/GlassPanel";
import ScoreBadge from "../components/ui/ScoreBadge";
import ErrorState from "../components/ui/ErrorState";

/** Shows a 'Restricted by your role' indicator for PII-masked fields */
function RestrictedField({ value, label }) {
  const isRestricted =
    typeof value === "string" && value.includes("Restricted");
  if (isRestricted) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs text-warning/70 bg-warning/5 border border-warning/15 px-2 py-0.5 rounded-full"
        title={`${label} — Restricted by your role`}
        aria-label={`${label}: Restricted by your role`}
      >
        <Lock className="h-3 w-3" aria-hidden="true" />
        Restricted by your role
      </span>
    );
  }
  return <span>{value}</span>;
}

export default function CandidateDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get("job_id");
  const { role } = useAuth();
  const canViewInterviewQuestions = role === "Admin" || role === "Recruiter";

  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");

  useEffect(() => {
    fetchCandidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, jobId]);

  const fetchCandidate = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await candidateService.getCandidate(id, jobId);
      setCandidate(res);
    } catch (err) {
      console.error("Failed to load candidate details", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading candidate profile details">
        {/* Back Link Skeleton */}
        <div className="h-4 w-32 bg-white/5 rounded" />
        
        {/* Header Card Skeleton */}
        <div className="h-48 bg-white/5 border border-white/5 rounded-2xl" />
        
        {/* Content Tabs Skeleton */}
        <div className="flex gap-4">
          <div className="h-10 w-28 bg-white/5 rounded-lg" />
          <div className="h-10 w-28 bg-white/5 rounded-lg" />
        </div>

        {/* Content Body Skeletons */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-96 bg-white/5 border border-white/5 rounded-2xl" />
          <div className="lg:col-span-1 h-96 bg-white/5 border border-white/5 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !candidate) {
    return (
      <div className="py-12">
        <ErrorState 
          title="Candidate Profile Unavailable" 
          message="Failed to retrieve candidate profile details. Verify candidate index and database connectivity."
          onRetry={fetchCandidate}
        />
        <div className="text-center mt-4">
          <Link to="/dashboard/candidates" className="text-secondary hover:text-white font-semibold text-sm">
            Back to Candidates Database
          </Link>
        </div>
      </div>
    );
  }

  const profile = candidate.profile || {};
  const career = candidate.career_history || [];
  const education = candidate.education || [];
  const skills = candidate.skills || [];
  const certifications = candidate.certifications || [];

  return (
    <div className="space-y-8 font-sans select-text">
      {/* Back Button */}
      <Link 
        to={jobId ? `/dashboard/jobs` : `/dashboard/candidates`}
        className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-white transition-colors"
        aria-label={jobId ? "Return to job matching candidate list" : "Return to all candidates list"}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {jobId ? "Back to Job Matches" : "Back to Candidates Pool"}
      </Link>

      {/* Top Header Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <GlassPanel className="p-8 border-white/5 relative overflow-hidden">
          <div className="flex flex-col md:flex-row justify-between items-start gap-6">
            <div className="flex items-start gap-4">
              <div className="p-4 bg-primary/10 border border-primary/20 rounded-2xl shadow-glow/10" aria-hidden="true">
                <User className="h-8 w-8 text-secondary" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-3xl font-extrabold text-white">{profile.anonymized_name}</h1>
                  {candidate.is_hidden_talent && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent/15 border border-accent/20 text-[9px] font-bold text-primary-light uppercase tracking-wider animate-pulse">
                      <Sparkles className="h-3 w-3" aria-hidden="true" /> Hidden Talent
                    </span>
                  )}
                </div>
                <p className="text-lg text-secondary font-medium mt-1">{profile.headline}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary mt-2.5">
                  <span className="flex items-center gap-1"><Briefcase className="h-4 w-4 text-text-secondary/60" aria-hidden="true" /> {profile.current_title} @ {profile.current_company}</span>
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4 text-text-secondary/60" aria-hidden="true" /> {profile.location}, {profile.country}</span>
                  <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-text-secondary/60" aria-hidden="true" /> {profile.years_of_experience} Years Exp</span>
                </div>
              </div>
            </div>

            {/* Scores Panel */}
            <div className="flex gap-4">
              {jobId && (
                <div className="text-center p-4 bg-primary/10 border border-primary/20 rounded-xl min-w-[100px]">
                  <div className="text-[10px] uppercase font-bold text-primary-light tracking-wider">Match Score</div>
                  <div className="mt-1">
                    <ScoreBadge score={candidate.match_score} />
                  </div>
                </div>
              )}
              <div className="text-center p-4 bg-secondary/10 border border-secondary/20 rounded-xl min-w-[100px]">
                <div className="text-[10px] uppercase font-bold text-secondary tracking-wider">Potential Score</div>
                <div className="text-3xl font-black text-white mt-1">
                  {candidate.potential_score}
                </div>
              </div>
            </div>
          </div>

          {/* Hidden Talent Reason */}
          {candidate.is_hidden_talent && candidate.hidden_talent_reason && (
            <div className="mt-6 p-4 bg-accent/10 border border-accent/20 rounded-xl text-sm text-primary-light">
              <span className="font-bold uppercase text-white block mb-1">Transferable Capabilities Match:</span>
              {candidate.hidden_talent_reason}
            </div>
          )}
        </GlassPanel>
      </motion.div>

      {/* Tabs */}
      <div className="flex border-b border-white/10 gap-6" role="tablist" aria-label="Candidate details tabs">
        <button
          onClick={() => setActiveTab("profile")}
          role="tab"
          aria-selected={activeTab === "profile"}
          aria-controls="profile-panel"
          id="tab-profile"
          className={`pb-3 text-sm font-bold transition-all focus:outline-none ${
            activeTab === "profile" ? "border-b-2 border-primary text-white" : "text-text-secondary hover:text-white"
          }`}
        >
          Candidate Profile
        </button>
        {/* Interview tab — Admin + Recruiter only */}
        {jobId && canViewInterviewQuestions && (
          <button
            onClick={() => setActiveTab("questions")}
            role="tab"
            aria-selected={activeTab === "questions"}
            aria-controls="questions-panel"
            id="tab-questions"
            className={`pb-3 text-sm font-bold transition-all focus:outline-none ${
              activeTab === "questions" ? "border-b-2 border-primary text-white" : "text-text-secondary hover:text-white"
            }`}
          >
            AI Interview Questions
          </button>
        )}
        {/* Viewer: show locked tab label */}
        {jobId && !canViewInterviewQuestions && (
          <span
            className="pb-3 text-sm font-bold text-text-secondary/40 flex items-center gap-1.5 cursor-not-allowed"
            title="Interview questions require Recruiter or Admin access"
            aria-disabled="true"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" /> AI Interview Questions
            <span className="text-[9px] border border-warning/25 text-warning/60 px-1.5 py-0.5 rounded-full ml-1">Restricted by your role</span>
          </span>
        )}
      </div>

      {/* Tab Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {activeTab === "profile" ? (
          <div 
            id="profile-panel" 
            role="tabpanel" 
            aria-labelledby="tab-profile"
            className="lg:col-span-3 grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            {/* Left/Middle Column (Profile detail) */}
            <div className="lg:col-span-2 space-y-8">
              {/* AI Explanation & Match Rationale */}
              {jobId && candidate.ai_explanation && (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <GlassPanel className="p-6 border-primary/20 space-y-3">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-secondary" aria-hidden="true" /> Recruiter Matching Rationale
                    </h3>
                    <p className="text-sm text-text-primary leading-relaxed bg-primary/5 p-4 border border-primary/10 rounded-xl">
                      {candidate.ai_explanation}
                    </p>
                  </GlassPanel>
                </motion.div>
              )}

              {/* Resume summary */}
              {candidate.resume_summary && (
                <GlassPanel className="p-6 border-white/5 space-y-3">
                  <h3 className="text-lg font-bold text-white">Candidate Resume Summary</h3>
                  <div className="text-sm text-text-secondary leading-relaxed whitespace-pre-line p-4 bg-white/2 border border-white/5 rounded-xl">
                    {candidate.resume_summary}
                  </div>
                </GlassPanel>
              )}

              {/* Career History timeline */}
              <GlassPanel className="p-6 border-white/5 space-y-6">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-text-secondary/60" aria-hidden="true" /> Professional Career Timeline
                </h3>
                <div className="relative border-l border-white/10 pl-6 ml-2 space-y-8">
                  {career.map((job, idx) => (
                    <div key={idx} className="relative">
                      {/* Timeline dot */}
                      <div className="absolute -left-[31px] top-1.5 p-1 bg-background border border-primary/40 rounded-full" aria-hidden="true">
                        <div className="w-2.5 h-2.5 bg-primary rounded-full"></div>
                      </div>
                      <div className="text-left">
                        <div className="flex justify-between items-start flex-wrap gap-2">
                          <h4 className="font-bold text-white text-base">{job.title}</h4>
                          <span className="text-xs text-secondary font-medium px-2 py-0.5 rounded bg-secondary/15 border border-secondary/20">
                            {job.duration_months} Months
                          </span>
                        </div>
                        <div className="text-sm text-text-secondary mt-0.5">{job.company} • {job.industry} ({job.company_size} Employees)</div>
                        <p className="text-xs text-text-secondary/80 mt-1">{job.start_date} to {job.end_date || "Current"}</p>
                        <p className="text-sm text-text-secondary mt-3 leading-relaxed p-3 bg-white/2 border border-white/5 rounded-lg">{job.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassPanel>
            </div>

            {/* Right Column (Sidebar metrics, skills, ed) */}
            <div className="lg:col-span-1 space-y-8">
              {/* Skills list */}
              <GlassPanel className="p-6 border-white/5 space-y-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-success" aria-hidden="true" /> Platform Verified Skills
                </h3>
                <div className="flex flex-col gap-3">
                  {skills.map((s) => (
                    <div key={s.name} className="flex justify-between items-center p-2.5 bg-white/2 border border-white/5 rounded-xl">
                      <div className="text-left">
                        <div className="text-sm font-semibold text-white">{s.name}</div>
                        <div className="text-[10px] text-text-secondary mt-0.5">{s.duration_months} Months experience</div>
                      </div>
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                        s.proficiency === "expert" ? "bg-success/15 border border-success/20 text-success" :
                        s.proficiency === "advanced" ? "bg-accent/15 border border-accent/20 text-primary-light" :
                        "bg-white/5 border border-white/5 text-text-secondary"
                      }`}>
                        {s.proficiency}
                      </span>
                    </div>
                  ))}
                </div>
              </GlassPanel>

              {/* Education */}
              {education.length > 0 && (
                <GlassPanel className="p-6 border-white/5 space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-secondary" aria-hidden="true" /> Education
                  </h3>
                  <div className="space-y-4">
                    {education.map((edu, idx) => (
                      <div key={idx} className="border-b border-white/5 last:border-b-0 pb-3 last:pb-0 text-left">
                        <h4 className="text-sm font-bold text-white">{edu.degree} in {edu.field_of_study}</h4>
                        <p className="text-xs text-text-secondary mt-0.5">{edu.institution}</p>
                        <div className="flex justify-between items-center text-[10px] mt-1.5">
                          <span className="text-text-secondary">{edu.start_year}-{edu.end_year}</span>
                          <span className="text-secondary font-bold uppercase">{edu.tier}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </GlassPanel>
              )}

              {/* Certifications */}
              {certifications.length > 0 && (
                <GlassPanel className="p-6 border-white/5 space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Award className="h-5 w-5 text-accent" aria-hidden="true" /> Certifications
                  </h3>
                  <div className="space-y-3">
                    {certifications.map((cert, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 p-2 bg-white/2 rounded-lg border border-white/5 text-left">
                        <Award className="h-4 w-4 text-accent mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="text-xs font-bold text-white">{cert.name}</div>
                          <div className="text-[10px] text-text-secondary">{cert.issuer} • {cert.year}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </GlassPanel>
              )}
            </div>
          </div>
        ) : (
          /* Interview Questions Panel */
          <div 
            id="questions-panel" 
            role="tabpanel" 
            aria-labelledby="tab-questions"
            className="lg:col-span-3"
          >
            <GlassPanel className="p-6 border-white/5 space-y-6">
              <div className="flex items-center gap-2 text-left">
                <MessageSquare className="h-6 w-6 text-secondary" aria-hidden="true" />
                <div>
                  <h3 className="text-lg font-bold text-white">AI-Generated Interview Questions</h3>
                  <p className="text-xs text-text-secondary">Tailored to candidate's skills, qualifications, and role gaps using Gemini AI.</p>
                </div>
              </div>

              {candidate.interview_questions ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                  {Object.entries(candidate.interview_questions).map(([category, questions]) => (
                    <div key={category} className="p-5 bg-white/2 border border-white/5 rounded-xl space-y-3 text-left">
                      <h4 className="font-bold text-white border-b border-white/10 pb-1.5 flex justify-between items-center">
                        <span>{category}</span>
                        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-primary/20 text-secondary font-bold tracking-wider">Category</span>
                      </h4>
                      <ul className="list-disc pl-4 space-y-3 text-sm text-text-secondary">
                        {questions.map((q, idx) => (
                          <li key={idx} className="leading-relaxed">{q}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-text-secondary">
                  <HelpCircle className="h-12 w-12 text-text-secondary/50 mx-auto mb-3" aria-hidden="true" />
                  <p className="font-semibold text-white">Failed to generate interview questions</p>
                  <p className="text-xs mt-1">Provide active Gemini API key in backend configurations to run live reasoning generation.</p>
                </div>
              )}
            </GlassPanel>
          </div>
        )}
      </div>
    </div>
  );
}
