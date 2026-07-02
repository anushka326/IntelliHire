import logging
from datetime import datetime
from backend.services.honeypot_filter import HoneypotFilter
from backend.services.potential_score_engine import PotentialScoreEngine
from backend.services.hidden_talent_engine import HiddenTalentEngine

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ranking_engine")

class RankingEngine:
    REFERENCE_DATE = datetime(2026, 6, 1)

    @classmethod
    def is_technical_title(cls, title):
        if not title:
            return False
        title = title.lower()
        non_tech_keywords = [
            "marketing", "hr", "human resources", "sales", "operations", "recruiter", 
            "talent acquisition", "writer", "content", "accountant", "accounting", 
            "finance", "financial", "legal", "scrum master", "project manager", 
            "product manager", "business analyst", "mechanical", "civil", "electrical", 
            "chemical", "industrial", "aerospace", "hardware", "designer", 
            "customer support", "customer service", "customer success", "helpdesk", 
            "office manager", "administrative", "admin", "executive", "assistant"
        ]
        if any(kw in title for kw in non_tech_keywords):
            return False
            
        tech_keywords = ["engineer", "developer", "programmer", "scientist", "architect", "tech lead", "member of technical staff", "systems analyst", "data analyst", "coder"]
        return any(tk in title for tk in tech_keywords)

    @classmethod
    def calculate_skills_relevance(cls, candidate_skills, required_skills, preferred_skills):
        """
        Calculates Skills Relevance Score (0.0 to 1.0) based on required and preferred skills.
        Considers proficiency and duration of experience for each skill.
        """
        if not required_skills:
            return 1.0

        proficiency_weights = {
            "expert": 1.0,
            "advanced": 0.8,
            "intermediate": 0.6,
            "beginner": 0.3
        }

        candidate_skills_dict = {
            s.get("name", "").lower(): s for s in candidate_skills
        }

        # Calculate score for required skills
        req_score_sum = 0.0
        for req in required_skills:
            req_lower = req.lower()
            if req_lower in candidate_skills_dict:
                c_skill = candidate_skills_dict[req_lower]
                prof = c_skill.get("proficiency", "beginner")
                dur = c_skill.get("duration_months", 0)
                
                # Weight by proficiency
                prof_weight = proficiency_weights.get(prof, 0.3)
                
                # Weight by duration (cap at 24 months for max weight)
                dur_weight = min(dur / 24.0, 1.0) if dur > 0 else 0.5
                
                req_score_sum += (prof_weight * 0.7 + dur_weight * 0.3)
            else:
                # Deduct or keep at 0
                pass
                
        avg_req_score = req_score_sum / len(required_skills)

        # Calculate score for preferred skills (bonus up to 20%)
        pref_bonus = 0.0
        if preferred_skills:
            pref_matched = 0
            for pref in preferred_skills:
                if pref.lower() in candidate_skills_dict:
                    pref_matched += 1
            pref_bonus = min((pref_matched / len(preferred_skills)) * 0.20, 0.20)

        total_skills_score = min(avg_req_score + pref_bonus, 1.0)
        return total_skills_score

    @classmethod
    def calculate_experience_match(cls, candidate_exp, job_min_exp, job_max_exp):
        """
        Calculates Experience Match Score (0.0 to 1.0) based on required years range.
        Uses a smooth decay curve for candidates outside the desired range.
        """
        # Sweet spot check (typically job_min_exp to job_max_exp)
        if job_min_exp <= candidate_exp <= job_max_exp:
            return 1.0
            
        # Under-experienced: linear decay
        if candidate_exp < job_min_exp:
            if job_min_exp == 0:
                return 1.0
            return max(0.0, candidate_exp / job_min_exp)
            
        # Over-experienced: gentle exponential/linear decay
        if candidate_exp > job_max_exp:
            diff = candidate_exp - job_max_exp
            # Deduct 5% per year over the limit, cap at 0.0
            return max(0.0, 1.0 - (diff * 0.05))

    @classmethod
    def calculate_career_progression_score(cls, career):
        """
        Calculates Career Progression Score (0.0 to 1.0) based on promotions and stability.
        """
        if not career:
            return 0.0
            
        score = 0.5 # Baseline
        
        # Chronological sort
        sorted_career = sorted(
            career, 
            key=lambda x: x.get("start_date", "1970-01-01"),
            reverse=False
        )
        
        promotions = 0
        for i in range(1, len(sorted_career)):
            prev_title = sorted_career[i-1].get("title", "").lower()
            curr_title = sorted_career[i].get("title", "").lower()
            
            # Simple keyword checks for career promotion
            if "senior" in curr_title and "senior" not in prev_title:
                promotions += 1
            elif "lead" in curr_title and "lead" not in prev_title:
                promotions += 1
            elif "manager" in curr_title and "manager" not in prev_title:
                promotions += 1
                
        score += promotions * 0.15
        
        # Stability check: average tenure
        total_months = sum(j.get("duration_months", 0) for j in career)
        avg_tenure = (total_months / len(career)) if career else 0.0
        
        if avg_tenure >= 24.0: # Healthy 2+ year average tenure
            score += 0.20
        elif avg_tenure >= 12.0:
            score += 0.10
        else:
            score -= 0.15 # Job-hopping deduction
            
        return max(0.0, min(1.0, score))

    @classmethod
    def calculate_behavioral_signals_score(cls, signals):
        """
        Calculates Behavioral Signals Score (0.0 to 1.0) based on platform engagement.
        """
        score_sum = 0.0
        
        # 1. Open to work flag
        otw = 1.0 if signals.get("open_to_work_flag", False) else 0.5
        score_sum += otw * 0.20

        # 2. Recruiter response rate
        resp_rate = signals.get("recruiter_response_rate", 0.0)
        score_sum += resp_rate * 0.20

        # 3. Interview completion rate
        comp_rate = signals.get("interview_completion_rate", 0.0)
        score_sum += comp_rate * 0.20

        # 4. Notice period score (prefer shorter notice periods)
        notice_days = signals.get("notice_period_days", 90)
        if notice_days <= 15:
            notice_score = 1.0
        elif notice_days <= 30:
            notice_score = 0.9
        elif notice_days <= 60:
            notice_score = 0.7
        elif notice_days <= 90:
            notice_score = 0.5
        else:
            notice_score = 0.2
        score_sum += notice_score * 0.20

        # 5. Last active date score
        last_active_str = signals.get("last_active_date")
        act_score = 0.5
        if last_active_str:
            try:
                last_active = datetime.strptime(last_active_str, "%Y-%m-%d")
                days_since = (cls.REFERENCE_DATE - last_active).days
                if days_since <= 15:
                    act_score = 1.0
                elif days_since <= 45:
                    act_score = 0.8
                elif days_since <= 90:
                    act_score = 0.6
                elif days_since <= 180:
                    act_score = 0.3
                else:
                    act_score = 0.0
            except Exception:
                pass
        score_sum += act_score * 0.20

        return score_sum

    @classmethod
    def _calculate_single_location_match(cls, cand_location, cand_country, candidate_signals, job_work_mode, job_location):
        """
        Calculates location match score for a single specific job location part.
        """
        # Parse states/regions
        def get_state(loc_str):
            parts = [p.strip() for p in loc_str.split(",") if p.strip()]
            if len(parts) > 1:
                return parts[-1]
            words = loc_str.split()
            for w in words:
                if w in ["ca", "california", "ny", "new york", "tx", "texas", "wa", "washington", "on", "ontario", "bc", "british columbia", "ab", "alberta", "mh", "maharashtra", "ka", "karnataka", "dl", "delhi", "hr", "haryana", "up", "uttar pradesh"]:
                    return w
            return ""

        NEIGHBORING_STATES = {
            "ca": ["nv", "or", "az", "california", "nevada", "oregon", "arizona"],
            "ny": ["nj", "ct", "pa", "ma", "vt", "new york", "new jersey", "connecticut", "pennsylvania", "massachusetts", "vermont"],
            "tx": ["nm", "ok", "ar", "la", "texas", "new mexico", "oklahoma", "arkansas", "louisiana"],
            "wa": ["or", "id", "washington", "oregon", "idaho"],
            "mh": ["gj", "mp", "cg", "ts", "ka", "ga", "maharashtra", "gujarat", "madhya pradesh", "chhattisgarh", "telangana", "karnataka", "goa"],
            "ka": ["mh", "ga", "kl", "tn", "ap", "ts", "karnataka", "maharashtra", "goa", "kerala", "tamil nadu", "andhra pradesh", "telangana"],
            "dl": ["hr", "up", "delhi", "haryana", "uttar pradesh"],
            "hr": ["dl", "pb", "hp", "up", "rj", "haryana", "delhi", "punjab", "himachal pradesh", "uttar pradesh", "rajasthan"],
            "on": ["qc", "mb", "ontario", "quebec", "manitoba"],
            "bc": ["ab", "yt", "nwt", "british columbia", "alberta", "yukon"],
            "ab": ["bc", "sk", "nt", "alberta", "british columbia", "saskatchewan"]
        }

        cand_state = get_state(cand_location)
        job_state = get_state(job_location)

        is_same_city = cand_location == job_location or cand_location in job_location or job_location in cand_location
        is_same_state = False
        is_neighboring_state = False
        
        if cand_state and job_state:
            if cand_state == job_state:
                is_same_state = True
            else:
                neighbors = NEIGHBORING_STATES.get(job_state, [])
                if cand_state in neighbors:
                    is_neighboring_state = True
        
        # Check same country fallback (Toronto, Canada and Vancouver, Canada share country)
        is_same_country = False
        if cand_country:
            if cand_country in job_location:
                is_same_country = True
        else:
            # check common countries
            for c in ["canada", "india", "usa", "united states"]:
                if c in cand_location and c in job_location:
                    is_same_country = True
                    break

        # 2. HYBRID JOB
        if job_work_mode == "hybrid":
            if is_same_city or is_same_state:
                return 1.0
            elif is_neighboring_state or is_same_country:
                return 0.8
            else:
                return 0.6

        # 3. ONSITE JOB
        if job_work_mode == "onsite":
            if is_same_city:
                return 1.0
            elif is_same_state:
                return 0.8
            elif is_neighboring_state:
                return 0.5
            else:
                return 0.3

        return 1.0

    @classmethod
    def calculate_location_match(cls, candidate_profile, candidate_signals, job_work_mode, job_location):
        """
        Calculates a location match score (0.0 to 1.0) based on job location/work mode
        and candidate location/preferred work mode.
        Supports composite job locations (e.g., 'Pune/Noida, India').
        """
        if not job_work_mode:
            return 1.0
            
        job_work_mode = job_work_mode.lower()
        if job_work_mode == "remote":
            return 1.0
            
        cand_location = candidate_profile.get("location", "").strip().lower()
        cand_country = candidate_profile.get("country", "").strip().lower()
        
        if not cand_location or not job_location:
            return 1.0

        # Split job locations (e.g., 'Pune/Noida, India' -> ['pune', 'noida'])
        import re
        job_loc_parts = re.split(r'[/,;]', job_location.lower())
        job_locs = [p.strip() for p in job_loc_parts if p.strip() and p.strip() != "india"]
        if not job_locs:
            job_locs = [job_location.lower()]

        scores = []
        for single_job_loc in job_locs:
            score = cls._calculate_single_location_match(cand_location, cand_country, candidate_signals, job_work_mode, single_job_loc)
            scores.append(score)
            
        return max(scores) if scores else 1.0

    @classmethod
    def evaluate_candidate(cls, candidate, job, semantic_score):
        """
        Applies the hybrid ranking framework to a single candidate.
        Returns a dict containing:
          - candidate_id
          - is_honeypot: bool (if True, should be filtered from rankings)
          - is_disqualified: bool
          - disqualification_reasons: list of str
          - is_hidden_talent: bool
          - match_score: float (0.0 to 1.0, representing the hybrid rank score)
          - potential_score: float (0.0 to 100.0)
          - breakdown: dict of subscores
          - hidden_talent_reason: str
        """
        cid = candidate["candidate_id"]
        
        # 1. Anomaly check (Honeypot Filter)
        is_hp, reasons = HoneypotFilter.analyze_candidate(candidate)
        if is_hp:
            return {
                "candidate_id": cid,
                "is_honeypot": True,
                "is_disqualified": False,
                "disqualification_reasons": reasons,
                "match_score": 0.0,
                "potential_score": 0.0,
                "is_hidden_talent": False,
                "hidden_talent_reason": ""
            }

        profile = candidate.get("profile", {})
        career = candidate.get("career_history", [])
        skills = candidate.get("skills", [])
        signals = candidate.get("redrob_signals", {})
        education = candidate.get("education", [])

        # Job requirements
        req_skills = job.get("required_skills", [])
        pref_skills = job.get("preferred_skills", [])
        min_exp = job.get("experience_min", 0.0)
        max_exp = job.get("experience_max", 50.0)
        job_work_mode = job.get("work_mode")
        job_location = job.get("location")

        # Fallbacks for job fields
        target_work_mode = job_work_mode or "hybrid"
        target_location = job_location or "Pune/Noida, India"

        # --- Hard Disqualifications ---
        disqualification_reasons = []

        # A. Location Mismatch (for Hybrid/Onsite role)
        cand_location = profile.get("location", "").strip().lower()
        cand_country = profile.get("country", "").strip().lower()
        willing_to_relocate = signals.get("willing_to_relocate", False)

        if target_work_mode.lower() in ["hybrid", "onsite"] and cand_location:
            # Check if outside India
            is_outside_india = False
            if cand_country and cand_country != "india":
                is_outside_india = True
            elif "india" not in cand_location and any(c in cand_location for c in ["canada", "germany", "usa", "united states", "berlin", "toronto", "vancouver", "london", "sf", "san francisco", "new york"]):
                is_outside_india = True

            if is_outside_india:
                disqualification_reasons.append(
                    f"Candidate is located outside India ({profile.get('location')}) and is ineligible for this hybrid role without visa sponsorship."
                )
            else:
                # Local cities
                local_keywords = ["pune", "noida", "delhi", "new delhi", "gurgaon", "gurugram", "ghaziabad", "faridabad", "ncr"]
                is_local = any(kw in cand_location for kw in local_keywords)
                if not is_local and not willing_to_relocate:
                    disqualification_reasons.append(
                        f"Candidate is located in {profile.get('location')} and is unwilling to relocate to Pune/Noida."
                    )

        # B. Non-Technical Career Track
        current_title = profile.get("current_title", "").lower()
        is_curr_non_tech = not cls.is_technical_title(current_title)

        # Check Hidden Talent Engine before disqualifying
        is_hidden, hidden_reason = HiddenTalentEngine.discover_hidden_talent(candidate, job.get("title", ""))

        if is_curr_non_tech and not is_hidden:
            disqualification_reasons.append(
                f"Candidate has a non-technical current title ({profile.get('current_title')}) and is not recognized as a transferable hidden talent."
            )

        if disqualification_reasons:
            return {
                "candidate_id": cid,
                "is_honeypot": False,
                "is_disqualified": True,
                "disqualification_reasons": disqualification_reasons,
                "match_score": 0.0,
                "potential_score": 0.0,
                "is_hidden_talent": False,
                "hidden_talent_reason": ""
            }

        # 2. Compute Hybrid Formula Scores (0.0 to 1.0)
        scaled_semantic = max(0.0, min(1.0, semantic_score))
        skills_relevance = cls.calculate_skills_relevance(skills, req_skills, pref_skills)
        exp_years = profile.get("years_of_experience", 0.0)
        experience_match = cls.calculate_experience_match(exp_years, min_exp, max_exp)
        career_progression = cls.calculate_career_progression_score(career)
        profile_completeness = signals.get("profile_completeness_score", 0.0) / 100.0
        behavioral_signals = cls.calculate_behavioral_signals_score(signals)
        potential_score = PotentialScoreEngine.calculate_potential_score(candidate)
        potential_fraction = potential_score / 100.0

        # Calculate location match score
        location_match = cls.calculate_location_match(profile, signals, target_work_mode, target_location)

        # Base score calculation using target weights
        base_score = (
            (scaled_semantic * 0.40) +
            (skills_relevance * 0.20) +
            (experience_match * 0.15) +
            (career_progression * 0.10) +
            (profile_completeness * 0.05) +
            (behavioral_signals * 0.05) +
            (potential_fraction * 0.05)
        )

        # --- Soft Penalties & Adjustments ---
        consulting_penalty = 0.0
        academic_penalty = 0.0
        recent_llm_penalty = 0.0
        activity_penalty = 0.0

        # 1. Consulting-Only Career
        consulting_firms = ["tcs", "tata consultancy", "infosys", "wipro", "accenture", "cognizant", "capgemini"]
        if career:
            is_consulting_only = True
            for job_entry in career:
                comp = job_entry.get("company", "").lower()
                if not any(fc in comp for fc in consulting_firms):
                    is_consulting_only = False
                    break
            if is_consulting_only:
                consulting_penalty = 0.15

        # 2. Academic/Research-Only Career
        academic_keywords = ["researcher", "research assistant", "phd scholar", "phd candidate", "intern", "fellow", "postdoc", "professor", "academic", "lecturer", "student", "scholar"]
        if career:
            is_academic_only = True
            for job_entry in career:
                past_title = job_entry.get("title", "").lower()
                if not any(kw in past_title for kw in academic_keywords):
                    is_academic_only = False
                    break
            if is_academic_only:
                academic_penalty = 0.10

        # 3. LangChain/OpenAI Only (under 12 months, no other ML experience)
        modern_llm_keywords = ["langchain", "openai", "llm", "rag", "gpt", "claude", "vector search", "pinecone", "chroma", "weaviate", "milvus", "qdrant", "embeddings"]
        traditional_ml_keywords = ["scikit", "tensorflow", "pytorch", "keras", "nlp", "machine learning", "data science", "regression", "classification", "xgboost", "random forest", "svm", "pandas", "numpy", "information retrieval", "search", "ranking"]
        
        has_modern_llm = False
        modern_llm_short = True
        for s in skills:
            s_name = s.get("name", "").lower()
            dur = s.get("duration_months", 0)
            if any(k in s_name for k in modern_llm_keywords):
                has_modern_llm = True
                if dur >= 12:
                    modern_llm_short = False

        has_traditional_ml = False
        for s in skills:
            s_name = s.get("name", "").lower()
            dur = s.get("duration_months", 0)
            if any(k in s_name for k in traditional_ml_keywords) and dur >= 12:
                has_traditional_ml = True
                break

        if has_modern_llm and modern_llm_short and not has_traditional_ml:
            recent_llm_penalty = 0.15

        # 4. Activity Penalties
        resp_rate = signals.get("recruiter_response_rate", 1.0)
        if resp_rate < 0.30:
            activity_penalty += 0.05
        
        last_active_str = signals.get("last_active_date")
        if last_active_str:
            try:
                last_active = datetime.strptime(last_active_str, "%Y-%m-%d")
                days_since = (cls.REFERENCE_DATE - last_active).days
                if days_since > 180:
                    activity_penalty += 0.05
            except Exception:
                pass

        # Final Score Adjustment
        final_score = base_score - consulting_penalty - academic_penalty - recent_llm_penalty - activity_penalty

        # --- Hidden Talent Boosting ---
        hidden_boost = 0.0
        if is_hidden:
            hidden_boost = 0.08
            final_score += hidden_boost

        final_score = max(0.0, min(1.0, final_score))
        final_score = round(final_score, 4)

        breakdown = {
            "semantic_match": round(scaled_semantic, 4),
            "skills_relevance": round(skills_relevance, 4),
            "experience_match": round(experience_match, 4),
            "location_match": round(location_match, 4),
            "career_progression": round(career_progression, 4),
            "profile_completeness": round(profile_completeness, 4),
            "behavioral_signals": round(behavioral_signals, 4),
            "candidate_potential": round(potential_fraction, 4),
            "consulting_only_penalty": round(consulting_penalty, 4),
            "academic_only_penalty": round(academic_penalty, 4),
            "recent_llm_only_penalty": round(recent_llm_penalty, 4),
            "activity_penalty": round(activity_penalty, 4),
            "hidden_talent_boost": round(hidden_boost, 4),
            "base_score": round(base_score, 4)
        }

        return {
            "candidate_id": cid,
            "is_honeypot": False,
            "is_disqualified": False,
            "is_hidden_talent": is_hidden,
            "hidden_talent_reason": hidden_reason if is_hidden else "",
            "match_score": final_score,
            "potential_score": potential_score,
            "breakdown": breakdown
        }
