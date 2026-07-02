import logging
from datetime import datetime

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("potential_score_engine")

class PotentialScoreEngine:
    REFERENCE_DATE = datetime(2026, 6, 1)

    @classmethod
    def calculate_potential_score(cls, candidate):
        """
        Calculates a Candidate Potential Score (0.0 to 100.0) reflecting:
        1. Skill Growth & Learning Velocity (30%)
        2. Career Progression (30%)
        3. Profile Completeness (20%)
        4. Activity Signals (20%)
        """
        profile = candidate.get("profile", {})
        career = candidate.get("career_history", [])
        skills = candidate.get("skills", [])
        certs = candidate.get("certifications", [])
        signals = candidate.get("redrob_signals", {})

        # --- 1. Skill Growth & Learning Velocity (30%) ---
        # Calculated from certifications, github activity, and skill acquisition rate
        cert_score = min(len(certs) * 20.0, 100.0) # Up to 5 certifications for max score
        
        git_activity = signals.get("github_activity_score", -1.0)
        git_score = max(0.0, git_activity) if git_activity != -1.0 else 20.0 # Default fallback if no GitHub linked

        # Skill count and proficiency profile
        expert_count = sum(1 for s in skills if s.get("proficiency") == "expert")
        advanced_count = sum(1 for s in skills if s.get("proficiency") == "advanced")
        skill_depth_score = min((expert_count * 25.0 + advanced_count * 10.0), 100.0)

        learning_velocity = (cert_score * 0.4) + (git_score * 0.3) + (skill_depth_score * 0.3)
        
        # --- 2. Career Progression (30%) ---
        # Calculates progression based on role promotions and company size growth
        progression_score = 50.0 # Baseline
        
        if len(career) >= 2:
            promotions = 0
            company_growths = 0
            
            # Helper maps for ranking company size
            size_map = {"1-10": 1, "11-50": 2, "51-200": 3, "201-500": 4, "501-1000": 5, "1001-5000": 6, "5001-10000": 7, "10001+": 8}
            
            # Analyze roles in chronological order (oldest to newest)
            sorted_career = sorted(
                career, 
                key=lambda x: x.get("start_date", "1970-01-01"),
                reverse=False
            )
            
            for i in range(1, len(sorted_career)):
                prev_role = sorted_career[i-1]
                curr_role = sorted_career[i]
                
                # Check for promotion keywords in title
                prev_title = prev_role.get("title", "").lower()
                curr_title = curr_role.get("title", "").lower()
                if "senior" in curr_title and "senior" not in prev_title:
                    promotions += 1
                elif "lead" in curr_title and "lead" not in prev_title:
                    promotions += 1
                elif "manager" in curr_title and "manager" not in prev_title:
                    promotions += 1
                elif "director" in curr_title or "principal" in curr_title:
                    promotions += 1
                    
                # Check if company size category increased
                prev_size = size_map.get(prev_role.get("company_size", ""), 0)
                curr_size = size_map.get(curr_role.get("company_size", ""), 0)
                if curr_size > prev_size and prev_size > 0:
                    company_growths += 1
            
            # Scale progression score based on signals
            progression_score += (promotions * 20.0) + (company_growths * 10.0)
            
            # Deduct for excessive job-hopping (average tenure < 12 months, excluding current short tenures)
            total_months = sum(r.get("duration_months", 0) for r in career)
            avg_tenure = total_months / len(career)
            if avg_tenure < 12.0:
                progression_score -= 20.0
                
            progression_score = max(0.0, min(100.0, progression_score))

        # --- 3. Profile Completeness (20%) ---
        profile_completeness = signals.get("profile_completeness_score", 0.0)

        # --- 4. Recent Activity Signals (20%) ---
        activity_score = 50.0 # Baseline
        
        # open to work boost
        if signals.get("open_to_work_flag", False):
            activity_score += 15.0
            
        # last active date decay
        last_active_str = signals.get("last_active_date")
        if last_active_str:
            try:
                last_active = datetime.strptime(last_active_str, "%Y-%m-%d")
                days_since = (cls.REFERENCE_DATE - last_active).days
                if days_since <= 30:
                    activity_score += 20.0
                elif days_since <= 90:
                    activity_score += 10.0
                elif days_since > 180:
                    activity_score -= 30.0 # Heavy deduction for inactivity
            except Exception:
                pass
                
        # recruiter saves and search appearances
        saves = signals.get("saved_by_recruiters_30d", 0)
        activity_score += min(saves * 3.0, 15.0)
        
        activity_score = max(0.0, min(100.0, activity_score))

        # --- Final Weighted Aggregation ---
        final_score = (
            (learning_velocity * 0.3) +
            (progression_score * 0.3) +
            (profile_completeness * 0.2) +
            (activity_score * 0.2)
        )

        return round(float(final_score), 2)
