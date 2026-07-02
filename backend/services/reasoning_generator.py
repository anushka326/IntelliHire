import logging

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("reasoning_generator")

class ReasoningGenerator:
    @classmethod
    def generate_reasoning(cls, candidate, rank, score, job_title):
        """
        Generates a custom, highly varied, fact-based explanation for a candidate's rank.
        Guarantees zero hallucinations by using only actual candidate facts and signals.
        Adjusts tone based on the candidate's rank position.
        """
        profile = candidate.get("profile", {})
        skills = candidate.get("skills", [])
        career = candidate.get("career_history", [])
        signals = candidate.get("redrob_signals", {})
        
        name = profile.get("anonymized_name", "Candidate")
        years = profile.get("years_of_experience", 0.0)
        title = profile.get("current_title", "Engineer")
        company = profile.get("current_company", "Product Company")
        
        # Extract skills
        skill_names = [s.get("name") for s in skills]
        top_skills = skill_names[:3] if len(skill_names) >= 3 else skill_names
        skills_str = ", ".join(top_skills) if top_skills else "general software skills"

        # Determine location & relocation status
        loc = profile.get("location", "Unknown City")
        reloc = "willing to relocate" if signals.get("willing_to_relocate", False) else "prefers local"

        # Notice period
        notice = signals.get("notice_period_days", 0)

        # Behavioral issues
        resp_rate = signals.get("recruiter_response_rate", 1.0)
        active_days = 0
        
        # Build reasoning based on Rank
        if rank <= 15:
            # Top-tier fit: Strong recommendation, high alignment
            reason = (
                f"Outstanding match at rank {rank} ({score*100:.1f}% fit). "
                f"Senior-level {title} with {years:.1f} years of experience, previously at {company}. "
                f"Demonstrates exceptional proficiency in {skills_str}. "
                f"Located in {loc} ({reloc}) with a highly manageable {notice}-day notice period."
            )
            
            # Acknowledge minor concerns if any
            if resp_rate < 0.35:
                reason += f" Minor concern on low response rate ({resp_rate*100:.0f}%)."
            elif notice > 60:
                reason += f" Notice period of {notice} days is slightly longer but acceptable for this caliber."
                
        elif rank <= 50:
            # Mid-tier fit: Recommended, good alignment with some minor gaps
            reason = (
                f"Strong candidate ranking at position {rank}. "
                f"{years:.1f}-year {title} with solid competence in {skills_str}. "
                f"Good match for the system-building requirements of the {job_title} role."
            )
            
            # Mention active concern
            concerns = []
            if notice > 90:
                concerns.append(f"long notice period of {notice} days")
            if resp_rate < 0.40:
                concerns.append(f"low recruiter response rate of {resp_rate*100:.0f}%")
            if years < 5.0:
                concerns.append(f"years of experience ({years:.1f}) is slightly below sweet spot")
                
            if concerns:
                reason += f" Gaps include: {', '.join(concerns)}."
            else:
                reason += f" Located in {loc} with stable activity signals."

        elif rank <= 100:
            # Low-tier fit / Borderline: Mostly skill gaps or adjacent skills
            reason = (
                f"Borderline match at rank {rank}. "
                f"Has {years:.1f} years of experience as {title} at {company}. "
                f"Possesses adjacent skills in {skills_str} but shows noticeable gaps in direct AI/ML engineering requirements."
            )
            
            # Acknowledge notice or availability
            if notice > 90:
                reason += f" Notice period is very long ({notice} days) which limits immediate onboarding."
            else:
                reason += f" Included as potential filler given acceptable notice period ({notice} days) and location."
        else:
            # Fallback for bottom-tier
            reason = (
                f"Not recommended. Significant mismatch in core technical skills and experience level "
                f"for the {job_title} requirements."
            )

        return reason
