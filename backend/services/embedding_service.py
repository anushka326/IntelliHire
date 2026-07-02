import logging
# pyrefly: ignore [missing-import]
from sentence_transformers import SentenceTransformer

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("embedding_service")

class EmbeddingService:
    _model = None

    @classmethod
    def get_model(cls):
        if cls._model is None:
            logger.info("Loading sentence-transformers/all-MiniLM-L6-v2 on CPU...")
            # Load model and explicitly place on CPU (per rules, CPU only, no GPU during ranking)
            cls._model = SentenceTransformer("all-MiniLM-L6-v2", device="cpu")
            logger.info("Model loaded successfully!")
        return cls._model

    @classmethod
    def generate_candidate_text(cls, candidate):
        """
        Creates a rich, unified textual representation of a candidate profile for embedding generation.
        Includes title, experience, headline, summary, skills, and detailed career history.
        """
        profile = candidate.get("profile", {})
        headline = profile.get("headline", "")
        summary = profile.get("summary", "")
        current_title = profile.get("current_title", "")
        years_exp = profile.get("years_of_experience", 0.0)
        
        # Add basic info
        parts = [
            f"Title: {current_title}",
            f"Experience: {years_exp} years",
            f"Headline: {headline}",
            f"Summary: {summary}"
        ]

        # Add skills
        skills = candidate.get("skills", [])
        if skills:
            skills_str = ", ".join([f"{s.get('name')} ({s.get('proficiency')})" for s in skills])
            parts.append(f"Skills: {skills_str}")

        # Add career history
        career = candidate.get("career_history", [])
        for idx, job in enumerate(career):
            parts.append(
                f"Role: {job.get('title')} at {job.get('company')}. "
                f"Duration: {job.get('duration_months')} months. "
                f"Description: {job.get('description')}"
            )

        # Add education
        education = candidate.get("education", [])
        for edu in education:
            parts.append(
                f"Degree: {edu.get('degree')} in {edu.get('field_of_study')} from {edu.get('institution')}"
            )

        return " | ".join(parts)

    @classmethod
    def generate_job_text(cls, job):
        """
        Creates a unified textual representation of a job description for embedding generation.
        """
        title = job.get("title", "")
        company = job.get("company", "")
        description = job.get("description", "")
        skills = job.get("required_skills", [])
        preferred = job.get("preferred_skills", [])
        
        parts = [
            f"Role Title: {title}",
            f"Company: {company}",
            f"Job Description: {description}"
        ]
        
        if skills:
            parts.append(f"Required Skills: {', '.join(skills)}")
        if preferred:
            parts.append(f"Preferred Skills: {', '.join(preferred)}")
            
        return " | ".join(parts)

    @classmethod
    def get_embedding(cls, text):
        """
        Generates a 384-dimensional embedding vector for a given string of text.
        """
        model = cls.get_model()
        embedding = model.encode(text, convert_to_numpy=True)
        return embedding.tolist()

    @classmethod
    def get_embeddings(cls, texts):
        """
        Generates embeddings for a list of texts in batches (highly optimized for CPU).
        """
        model = cls.get_model()
        # use batch_size=64 to maximize CPU utilization
        embeddings = model.encode(texts, batch_size=64, show_progress_bar=False, convert_to_numpy=True)
        return embeddings.tolist()
