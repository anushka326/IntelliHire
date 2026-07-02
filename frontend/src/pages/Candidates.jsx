import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users,
  Search,
  SlidersHorizontal,
  ArrowRight,
  Award,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { candidateService } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
import GlassPanel from "../components/ui/GlassPanel";
import ErrorState from "../components/ui/ErrorState";

export default function Candidates() {
  const { role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  
  // Search/Filter State
  const [skillsQuery, setSkillsQuery] = useState(searchParams.get("skills") || "");
  const [expMin, setExpMin] = useState(searchParams.get("experience_min") || "");
  const [expMax, setExpMax] = useState(searchParams.get("experience_max") || "");
  
  const pageParam = parseInt(searchParams.get("page") || "1", 10) - 1;
  const [page, setPage] = useState(pageParam >= 0 ? pageParam : 0);
  const limit = 30;

  useEffect(() => {
    const qSkills = searchParams.get("skills") || "";
    const qExpMin = searchParams.get("experience_min") || "";
    const qExpMax = searchParams.get("experience_max") || "";
    const qPage = parseInt(searchParams.get("page") || "1", 10) - 1;
    const pageVal = qPage >= 0 ? qPage : 0;
    
    setSkillsQuery(qSkills);
    setExpMin(qExpMin);
    setExpMax(qExpMax);
    setPage(pageVal);
    
    fetchCandidates(qSkills, qExpMin, qExpMax, pageVal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const fetchCandidates = async (skillsVal, expMinVal, expMaxVal, pageVal) => {
    setLoading(true);
    setError(false);
    try {
      const min_exp = expMinVal !== "" ? parseFloat(expMinVal) : null;
      const max_exp = expMaxVal !== "" ? parseFloat(expMaxVal) : null;
      
      const res = await candidateService.getCandidates(pageVal * limit, limit, skillsVal, min_exp, max_exp);
      setCandidates(res);
    } catch (err) {
      console.error("Failed to load candidates pool", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const params = {};
    if (skillsQuery) params.skills = skillsQuery;
    if (expMin) params.experience_min = expMin;
    if (expMax) params.experience_max = expMax;
    params.page = 1;
    setSearchParams(params);
  };

  const handleReset = () => {
    setSkillsQuery("");
    setExpMin("");
    setExpMax("");
    setSearchParams({});
  };

  const handlePageChange = (newPage) => {
    const params = {};
    if (skillsQuery) params.skills = skillsQuery;
    if (expMin) params.experience_min = expMin;
    if (expMax) params.experience_max = expMax;
    params.page = newPage + 1;
    setSearchParams(params);
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Top Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Candidates Database Pool</h1>
        <p className="text-text-secondary mt-1">
          {role === "Viewer"
            ? "Read-only access — explore verified candidate profiles in the dataset."
            : "Explore all verified candidate profiles in the Redrob challenge dataset."}
        </p>
      </div>

      {/* Filter and Search Bar */}
      <form onSubmit={handleSearch} className="glass-panel p-6 rounded-2xl border border-white/5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white mb-2">
          <SlidersHorizontal className="h-4 w-4 text-secondary" aria-hidden="true" /> Filter Candidate Pool
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2 relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-text-secondary" aria-hidden="true" />
            <input
              type="text"
              value={skillsQuery}
              onChange={(e) => setSkillsQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              placeholder="Search skills (e.g. Python, NLP, SQL)..."
              aria-label="Search skills"
            />
          </div>
          <div>
            <input
              type="number"
              step="0.1"
              value={expMin}
              onChange={(e) => setExpMin(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              placeholder="Min Experience (Yrs)"
              aria-label="Minimum years of experience filter"
            />
          </div>
          <div>
            <input
              type="number"
              step="0.1"
              value={expMax}
              onChange={(e) => setExpMax(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-white/10 bg-black/35 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              placeholder="Max Experience (Yrs)"
              aria-label="Maximum years of experience filter"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between gap-3 border-t border-white/5 pt-4 items-center">

          <div className="flex gap-3 ml-auto">
            <Button onClick={handleReset} variant="secondary" size="sm" ariaLabel="Reset search query and experience filters">
              Reset Filters
            </Button>
            <Button type="submit" size="sm" ariaLabel="Submit search query and experience filters">
              Apply Search
            </Button>
          </div>
        </div>
      </form>

      {/* Grid candidates pool */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse" aria-busy="true" aria-label="Loading candidate profiles">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 bg-white/5 border border-white/5 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState 
          title="Connection Failure"
          message="Failed to load candidates. Verify that the backend API server is online and MongoDB is running."
          onRetry={fetchCandidates}
        />
      ) : candidates.length > 0 ? (
        <div className="space-y-6 select-text">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {candidates.map((c, idx) => {
              const profile = c.profile || {};
              const skills = c.skills || [];
              const signals = c.redrob_signals || {};
              return (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.02 }}
                  key={c.candidate_id}
                >
                  <GlassPanel className="p-6 border-white/5 flex flex-col justify-between h-full hover:border-primary/20 transition-all duration-300">
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-bold text-white text-base truncate">{profile.anonymized_name}</h3>
                        <span className="text-[10px] text-secondary font-bold bg-secondary/10 border border-secondary/20 px-2 py-0.5 rounded">
                          {profile.years_of_experience} Yrs
                        </span>
                      </div>
                      <p className="text-xs text-secondary font-medium mt-0.5 truncate">{profile.headline}</p>
                      <div className="text-[11px] text-text-secondary mt-2 truncate">{profile.current_title} @ {profile.current_company}</div>
                      
                      {/* Skills list */}
                      <div className="flex flex-wrap gap-1 mt-4">
                        {skills.slice(0, 4).map((s) => (
                          <span 
                            key={s.name} 
                            className="px-1.5 py-0.5 rounded bg-white/5 border border-white/5 text-[9px] text-text-secondary"
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-white/5 mt-6 pt-4 flex justify-between items-center text-xs">
                      <div className="text-[10px] text-text-secondary font-semibold uppercase tracking-wider flex items-center gap-1">
                        <Award className="h-4 w-4 text-secondary" aria-hidden="true" /> Potential: <span className="text-secondary font-bold">{c.potential_score}</span>
                      </div>
                      <Link
                        to={`/dashboard/candidates/${c.candidate_id}`}
                        className="inline-flex items-center gap-1 text-secondary hover:text-white font-bold"
                      >
                        View Profile <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </GlassPanel>
                </motion.div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex justify-center items-center gap-4 pt-4 select-none">
            <Button
              onClick={() => handlePageChange(page - 1)}
              disabled={page === 0}
              variant="secondary"
              size="sm"
              ariaLabel="Navigate to previous page of candidates"
            >
              Previous Page
            </Button>
            <span className="px-4 py-2 font-semibold text-white bg-white/5 border border-white/5 rounded-lg text-sm">
              Page {page + 1}
            </span>
            <Button
              onClick={() => handlePageChange(page + 1)}
              disabled={candidates.length < limit}
              variant="secondary"
              size="sm"
              ariaLabel="Navigate to next page of candidates"
            >
              Next Page
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-text-secondary">
          <Users className="h-12 w-12 text-text-secondary/50 mx-auto mb-3" aria-hidden="true" />
          <p className="font-semibold text-white text-sm">No Candidates Found</p>
          <p className="text-xs mt-1">Try resetting the filters or modifying your skills search term.</p>
        </div>
      )}
    </div>
  );
}
