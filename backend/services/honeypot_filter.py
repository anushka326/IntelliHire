from datetime import datetime

def parse_date(date_str):
    if not date_str:
        return None
    try:
        return datetime.strptime(date_str, "%Y-%m-%d")
    except Exception:
        return None

class HoneypotFilter:
    # Standard reference date for "current" jobs in the dataset
    REFERENCE_DATE = datetime(2026, 6, 1)

    @classmethod
    def analyze_candidate(cls, candidate):
        """
        Dynamically analyzes a candidate profile for structural anomalies and inconsistencies.
        Returns a tuple: (is_honeypot, list of anomaly reasons)
        """
        reasons = []
        profile = candidate.get("profile", {})
        career = candidate.get("career_history", [])
        skills = candidate.get("skills", [])
        
        # Rule 1: Expert skills with 0 duration
        # Count how many expert-level skills have 0 duration_months. 
        # A high count (>= 3) is a strong indicator of keyword stuffing / artificial generation.
        expert_zero_skills = [
            s.get("name") for s in skills 
            if s.get("proficiency") == "expert" and s.get("duration_months", 0) == 0
        ]
        if len(expert_zero_skills) >= 3:
            reasons.append(f"Expert-level skills with zero duration (count: {len(expert_zero_skills)})")

        # Rule 2: Job duration and calendar date mismatch
        # Validates if the stated duration_months corresponds to the elapsed calendar time.
        for idx, job in enumerate(career):
            s_date = parse_date(job.get("start_date"))
            e_date = parse_date(job.get("end_date"))
            stated_dur = job.get("duration_months", 0)
            
            if s_date:
                # If current job, compute elapsed months relative to the REFERENCE_DATE (June 1, 2026)
                target_end = e_date if e_date else cls.REFERENCE_DATE
                if target_end >= s_date:
                    elapsed_months = (target_end.year - s_date.year) * 12 + (target_end.month - s_date.month)
                    # Rounding errors of 1-3 months are acceptable, but >= 4 months mismatch indicates an anomaly.
                    if abs(elapsed_months - stated_dur) >= 4:
                        comp_name = job.get("company", f"Company #{idx}")
                        reasons.append(
                            f"Job duration mismatch at {comp_name}: stated {stated_dur} months, "
                            f"but calendar elapsed is {elapsed_months} months."
                        )
                else:
                    reasons.append(f"Job end date is before start date at {job.get('company')}.")

        # Rule 3: Stated experience vs sum of career history durations
        # Checks if the stated years_of_experience in profile aligns with actual career history.
        total_career_months = sum(job.get("duration_months", 0) for job in career)
        total_career_years = total_career_months / 12.0
        stated_exp = profile.get("years_of_experience", 0.0)

        # Inconsistency: sum of jobs exceeds stated profile experience by more than 1.0 year
        if total_career_years > stated_exp + 1.0:
            reasons.append(
                f"Sum of job durations ({total_career_years:.1f} years) exceeds stated "
                f"profile experience ({stated_exp:.1f} years)."
            )

        # Inconsistency: stated experience is senior (> 5.0 years) but has almost no career history (< 1.0 year)
        if stated_exp > 5.0 and total_career_years < 1.0:
            reasons.append(
                f"Senior stated experience ({stated_exp:.1f} years) but career history "
                f"only details {total_career_years:.1f} years of work."
            )

        is_honeypot = len(reasons) > 0
        return is_honeypot, reasons

    @classmethod
    def is_honeypot(cls, candidate):
        is_hp, _ = cls.analyze_candidate(candidate)
        return is_hp
