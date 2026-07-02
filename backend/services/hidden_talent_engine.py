import logging

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("hidden_talent_engine")

class HiddenTalentEngine:
    TRANSFERABLE_MAPPINGS = {
        "AI Engineer": {
            "title_excludes": ["ai", "ml", "machine learning", "deep learning", "nlp", "llm"],
            "transferable_titles": ["backend engineer", "data engineer", "software engineer", "developer", "systems engineer"],
            "transferable_skills": ["spark", "airflow", "kafka", "elasticsearch", "opensearch", "recommendation systems", "search", "database design", "pyspark", "data pipelines", "embeddings", "faiss"],
            "reason": "Possesses strong data infra and backend engineering foundations (e.g. Spark, search, databases) critical for scaling AI retrieval systems, despite a non-AI job title."
        },
        "Machine Learning": {
            "title_excludes": ["ml", "machine learning", "ai", "deep learning"],
            "transferable_titles": ["data scientist", "data engineer", "analytics engineer", "backend engineer", "researcher"],
            "transferable_skills": ["statistical modeling", "scikit-learn", "numpy", "pandas", "sql", "spark", "data pipelines"],
            "reason": "Strong quantitative and data processing capabilities with transferable analytical modeling skills."
        },
        "Computer Vision": {
            "title_excludes": ["vision", "cv", "image"],
            "transferable_titles": ["graphics engineer", "software engineer", "research assistant", "developer"],
            "transferable_skills": ["opencv", "cnn", "image processing", "tensorflow", "pytorch", "gan"],
            "reason": "Possesses mathematical foundations in matrix operations and image processing relevant for computer vision pipelines."
        }
    }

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
    def discover_hidden_talent(cls, candidate, job_title):
        """
        Evaluates a candidate for 'Hidden Talent' status based on transferable skills and non-matching titles.
        Returns a tuple: (is_hidden_talent, reasoning_string)
        """
        import re
        profile = candidate.get("profile", {})
        current_title = profile.get("current_title", "").lower()
        skills = [s.get("name", "").lower() for s in candidate.get("skills", [])]
        career_desc = " ".join([j.get("description", "").lower() for j in candidate.get("career_history", [])])
        
        # Check against our transferable mappings
        target_role = None
        for role_key in cls.TRANSFERABLE_MAPPINGS:
            if role_key.lower() in job_title.lower():
                target_role = role_key
                break
                
        # Default to "AI Engineer" mapping if no specific role matched
        if target_role is None:
            target_role = "AI Engineer"
            
        mapping = cls.TRANSFERABLE_MAPPINGS[target_role]
        
        # Condition 1: Candidate title does NOT contain core AI/ML keywords (so they are not already officially in this role)
        has_ai_title = any(kw in current_title for kw in mapping["title_excludes"])
        if has_ai_title:
            return False, ""

        # Condition 2: Candidate has worked in transferable titles or shows transferable skills
        is_transferable_title = any(t in current_title for t in mapping["transferable_titles"])
        
        # Check if they have ever held a transferable title in current or career history
        all_titles = [current_title] + [j.get("title", "").lower() for j in candidate.get("career_history", [])]
        has_transferable_title_ever = any(
            any(t in title for t in mapping["transferable_titles"])
            for title in all_titles
        )

        # Check if they have matching transferable skills in their skills list
        matching_skills = [s for s in mapping["transferable_skills"] if s in skills]
        
        # Check if they have a transferable skill in career history as a whole word
        has_career_match = False
        if any(s in career_desc for s in mapping["transferable_skills"]):
            for s in mapping["transferable_skills"]:
                pattern = r"\b" + re.escape(s) + r"\b"
                if re.search(pattern, career_desc):
                    has_career_match = True
                    break
        
        if has_transferable_title_ever and (is_transferable_title or has_career_match) and len(matching_skills) >= 2:
            skills_found = ", ".join([s.title() for s in matching_skills[:3]])
            custom_reason = f"{mapping['reason']} Demonstrates key hands-on skills in: {skills_found}."
            return True, custom_reason
            
        # Fallback check: Candidate has recommendation systems or search system experience in career history
        has_fallback_match = False
        if "recommendation" in career_desc or "search" in career_desc:
            has_fallback_match = (
                "recommendation" in career_desc or
                "vector search" in career_desc or
                re.search(r"\bsearch\b", career_desc) is not None
            )
        if has_fallback_match:
            # Still require that they have held some technical title ever, to avoid pure writers/non-techs
            has_tech_title_ever = any(
                cls.is_technical_title(title)
                for title in all_titles
            )
            if has_tech_title_ever and "ai" not in current_title and "ml" not in current_title:
                return True, "Has direct experience building complex recommendation or search engines, which represent highly transferable core skills for retrieval-augmented systems."
                
        return False, ""
