import os
import logging
import json
import google.generativeai as genai
from backend.services.reasoning_generator import ReasoningGenerator

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("gemini_service")

from dotenv import load_dotenv

# Find .env inside the backend folder relative to this file
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env_path = os.path.join(backend_dir, ".env")
load_dotenv(dotenv_path=env_path)

class GeminiService:
    _configured = False

    @classmethod
    def configure(cls):
        if cls._configured:
            return True
            
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            logger.warning("GEMINI_API_KEY is not set in the environment. Falling back to local template generators.")
            return False
            
        try:
            genai.configure(api_key=api_key)
            cls._configured = True
            logger.info("Gemini API successfully configured.")
            return True
        except Exception as e:
            logger.error(f"Error configuring Gemini API: {e}")
            return False

    @classmethod
    def get_model_name(cls):
        return os.getenv("GEMINI_MODEL", "gemini-3.5-flash")

    @classmethod
    def generate_explanation(cls, candidate, job):
        """
        Generates a rich, recruiter-friendly explanation describing why the candidate matches the job.
        Uses Gemini API when available, otherwise falls back to local reasoning generator.
        """
        if not cls.configure():
            # Fallback to local rule-based reasoning
            return ReasoningGenerator.generate_reasoning(
                candidate, rank=5, score=0.85, job_title=job.get("title", "Job")
            )

        try:
            profile = candidate.get("profile", {})
            skills = ", ".join([s.get("name", "") for s in candidate.get("skills", [])])
            career_desc = " | ".join([
                f"{j.get('title')} at {j.get('company')}: {j.get('description')}" 
                for j in candidate.get("career_history", [])
            ])
            
            prompt = (
                f"You are an expert technical recruiter analyzing a candidate-job match.\n"
                f"Job Title: {job.get('title')}\n"
                f"Job Requirements: {job.get('description')}\n\n"
                f"Candidate Name: {profile.get('anonymized_name')}\n"
                f"Current Title: {profile.get('current_title')} @ {profile.get('current_company')}\n"
                f"Years of Experience: {profile.get('years_of_experience')}\n"
                f"Candidate Skills: {skills}\n"
                f"Career History: {career_desc}\n\n"
                f"Stated Notice Period: {candidate.get('redrob_signals', {}).get('notice_period_days')} days\n\n"
                f"Provide a recruiter-friendly, 2-3 sentence explanation describing why this candidate is a good match "
                f"for the role, referencing specific skills or experiences, and noting any minor concerns (such as notice period or location)."
            )

            model = genai.GenerativeModel(cls.get_model_name())
            response = model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            logger.error(f"Error calling Gemini API for explanation: {e}")
            return ReasoningGenerator.generate_reasoning(
                candidate, rank=10, score=0.75, job_title=job.get("title", "Job")
            )

    @classmethod
    def generate_resume_summary(cls, candidate):
        """
        Generates a structured candidate summary using Gemini API, or falls back to profile data.
        """
        profile = candidate.get("profile", {})
        if not cls.configure():
            # Fallback summary
            return (
                f"Professional with {profile.get('years_of_experience')} years of experience. "
                f"Currently working as {profile.get('current_title')} at {profile.get('current_company')}. "
                f"Stated summary: {profile.get('summary')}"
            )

        try:
            skills = ", ".join([s.get("name", "") for s in candidate.get("skills", [])])
            career_desc = " | ".join([
                f"{j.get('title')} at {j.get('company')}: {j.get('description')}" 
                for j in candidate.get("career_history", [])
            ])
            
            prompt = (
                f"Summarize the following candidate's resume in a concise, bulleted professional format (2-3 bullets maximum).\n"
                f"Focus on key achievements and technical capabilities.\n\n"
                f"Current Role: {profile.get('current_title')} @ {profile.get('current_company')}\n"
                f"Stated Summary: {profile.get('summary')}\n"
                f"Skills: {skills}\n"
                f"History: {career_desc}"
            )

            model = genai.GenerativeModel(cls.get_model_name())
            response = model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            logger.error(f"Error calling Gemini API for summary: {e}")
            return profile.get("summary", "No summary available.")

    @classmethod
    def generate_interview_questions(cls, candidate, job):
        """
        Generates customized interview questions tailored to the candidate and job requirements.
        Returns a dict with four categories: Technical, Behavioral, Project-Based, and Scenario.
        """
        fallback_questions = {
            "Technical": [
                f"Can you explain your experience working with {', '.join([s.get('name') for s in candidate.get('skills', [])[:2]])}?",
                "What is the most complex system design challenge you have worked on?"
            ],
            "Behavioral": [
                "Tell me about a time you had to deliver a critical project under tight timelines.",
                "How do you handle technical disagreements within a development team?"
            ],
            "Project-Based": [
                "Describe a project in your resume where you had to collaborate across multiple domains.",
                "What was your individual contribution to the streaming pipelines or models mentioned in your resume?"
            ],
            "Scenario": [
                "If our retrieval system latency spikes by 500ms after a model update, how would you debug it?",
                "How would you approach designing an evaluation metric for candidate searches on our platform?"
            ]
        }

        if not cls.configure():
            return fallback_questions

        try:
            profile = candidate.get("profile", {})
            skills = ", ".join([s.get("name", "") for s in candidate.get("skills", [])])
            
            prompt = (
                f"You are an expert technical interviewer hiring for a {job.get('title')} role.\n"
                f"Job Requirements: {job.get('description')}\n\n"
                f"Candidate Profile:\n"
                f"- Name: {profile.get('anonymized_name')}\n"
                f"- Experience: {profile.get('years_of_experience')} years\n"
                f"- Skills: {skills}\n\n"
                f"Generate exactly 4 customized interview questions for this candidate. "
                f"Return the response in JSON format matching this EXACT structure (no markdown boxes, just JSON):\n"
                f"{{\n"
                f"  \"Technical\": [\"question 1\", \"question 2\"],\n"
                f"  \"Behavioral\": [\"question 1\", \"question 2\"],\n"
                f"  \"Project-Based\": [\"question 1\", \"question 2\"],\n"
                f"  \"Scenario\": [\"question 1\", \"question 2\"]\n"
                f"}}\n"
                f"Make sure questions are specifically tailored to the gaps between candidate's profile and the job requirements."
            )

            model = genai.GenerativeModel(cls.get_model_name())
            response = model.generate_content(prompt)
            clean_text = response.text.strip()
            
            # Extract JSON from potential markdown code fences
            if "```json" in clean_text:
                clean_text = clean_text.split("```json")[1].split("```")[0].strip()
            elif "```" in clean_text:
                clean_text = clean_text.split("```")[1].split("```")[0].strip()
                
            return json.loads(clean_text)
        except Exception as e:
            logger.error(f"Error calling Gemini API for interview questions: {e}")
            return fallback_questions

    @classmethod
    def extract_skills(cls, description: str, title: str = "") -> list:
        """
        Extracts key professional skills from the job description using Gemini.
        Returns a list of extracted skill strings matching the database's canonical skills.
        Ensures at least 4 skills are returned, prioritizing cloud/infrastructure skills
        if the title or description indicates a cloud-related role.
        """
        canonical_skills = [
            'ASR', 'AWS', 'Accounting', 'Agile', 'Airflow', 'Angular', 'Apache Beam', 'Apache Flink', 'Azure', 'BM25', 'BentoML', 'BigQuery', 'CI/CD', 'CNN', 'CSS', 'Computer Vision', 'Content Matching', 'Content Writing', 'Data Pipelines', 'Data Science', 'Databricks', 'Deep Learning', 'Diffusion Models', 'Django', 'Docker', 'Document Processing', 'ETL', 'Elasticsearch', 'Embeddings', 'Excel', 'FAISS', 'FastAPI', 'Feature Engineering', 'Figma', 'Fine-tuning LLMs', 'Flask', 'Forecasting', 'GANs', 'GCP', 'Go', 'GraphQL', 'HTML', 'Hadoop', 'Haystack', 'Hugging Face Transformers', 'Illustrator', 'Image Classification', 'Indexing Algorithms', 'Information Retrieval', 'Information Retrieval Systems', 'Java', 'JavaScript', 'Kafka', 'Kubeflow', 'Kubernetes', 'LLMs', 'LangChain', 'Learning to Rank', 'LlamaIndex', 'LoRA', 'MLOps', 'MLflow', 'Machine Learning', 'Marketing', 'Microservices', 'Milvus', 'Model Adaptation', 'MongoDB', 'NLP', 'Natural Language Processing', 'Next.js', 'Node.js', 'Object Detection', 'Open-source ML libraries', 'OpenCV', 'OpenSearch', 'PEFT', 'Photoshop', 'Pinecone', 'PostgreSQL', 'PowerPoint', 'Project Management', 'Prompt Engineering', 'PyTorch', 'Python', 'QLoRA', 'Qdrant', 'RAG', 'REST APIs', 'Ranking Systems', 'React', 'Recommendation Systems', 'Redis', 'Redux', 'Reinforcement Learning', 'Rust', 'SAP', 'SEO', 'SQL', 'Sales', 'Salesforce CRM', 'Scrum', 'Search & Discovery', 'Search Backend', 'Search Infrastructure', 'Semantic Search', 'Sentence Transformers', 'Six Sigma', 'Snowflake', 'Spark', 'Speech Recognition', 'Spring Boot', 'Statistical Modeling', 'TTS', 'Tailwind', 'Tally', 'TensorFlow', 'Terraform', 'Text Encoders', 'Time Series', 'TypeScript', 'Vector Representations', 'Vector Search', 'Vue.js', 'Weaviate', 'Webpack', 'Weights & Biases', 'Workflow Orchestration', 'YOLO', 'dbt', 'gRPC', 'pgvector', 'scikit-learn'
        ]

        title_lower = title.lower()
        desc_lower = description.lower()
        is_cloud = any(k in title_lower or k in desc_lower for k in ["cloud", "devops", "aws", "azure", "gcp", "solutions architect", "infrastructure", "sre", "kubernetes", "terraform"])

        if not cls.configure():
            # Fallback keyword matching
            extracted = []
            for skill in canonical_skills:
                skill_lower = skill.lower()
                if skill_lower in desc_lower:
                    extracted.append(skill)
            
            # If cloud role, prioritize cloud skills
            if is_cloud:
                cloud_skills = ["AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD"]
                for cs in cloud_skills:
                    if cs not in extracted and cs.lower() in desc_lower:
                        extracted.append(cs)
            
            if len(extracted) < 4:
                default_skills = ["AWS", "Docker", "Kubernetes", "Terraform", "Python", "CI/CD"] if is_cloud else ["Python", "SQL", "Docker", "REST APIs"]
                for ds in default_skills:
                    if len(extracted) >= 4:
                        break
                    if ds not in extracted:
                        extracted.append(ds)
            return extracted[:10]

        try:
            prompt = (
                f"You are a technical recruiter. Extract the key technical skills required for the job role from the title and description below.\n"
                f"Job Title: {title}\n"
                f"You MUST select and return only skills that are present in the following list of canonical skills:\n"
                f"{json.dumps(canonical_skills)}\n\n"
                f"Job Description:\n"
                f"{description}\n\n"
                f"CRITICAL REQUIREMENTS:\n"
                f"1. Extract at least 4 skills, and up to 10 skills.\n"
                f"2. If the role title is related to Cloud, DevOps, or Infrastructure (e.g. Cloud Engineer, DevOps, Solutions Architect, SRE, etc.), you MUST include relevant cloud and infrastructure skills from the list if they are mentioned or highly relevant (e.g., 'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Git', etc.).\n"
                f"3. Return the results as a clean JSON list of strings, for example: [\"Python\", \"AWS\", \"Docker\", \"Kubernetes\"]. Do NOT wrap the JSON in markdown code blocks, and do not add any additional explanation."
            )

            model_name = cls.get_model_name()
            model = genai.GenerativeModel(model_name)
            
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
                future = executor.submit(model.generate_content, prompt)
                try:
                    response = future.result(timeout=2.0)
                    clean_text = response.text.strip()
                except concurrent.futures.TimeoutError:
                    logger.warning("Gemini API call timed out after 2.0 seconds during skill extraction. Falling back to keyword extraction.")
                    raise TimeoutError("Gemini API call timed out")

            if "```json" in clean_text:
                clean_text = clean_text.split("```json")[1].split("```")[0].strip()
            elif "```" in clean_text:
                clean_text = clean_text.split("```")[1].split("```")[0].strip()
                
            skills = json.loads(clean_text)
            if isinstance(skills, list):
                valid_skills = [s for s in skills if s in canonical_skills]
                if len(valid_skills) >= 4:
                    return valid_skills
                else:
                    # Fallback to append some additional keyword-matched ones
                    for skill in canonical_skills:
                        if skill not in valid_skills and skill.lower() in desc_lower:
                            valid_skills.append(skill)
                    
                    if is_cloud:
                        cloud_skills = ["AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD"]
                        for cs in cloud_skills:
                            if len(valid_skills) >= 4:
                                break
                            if cs not in valid_skills:
                                valid_skills.append(cs)
                                
                    default_skills = ["AWS", "Docker", "Kubernetes", "Terraform", "Python", "CI/CD"] if is_cloud else ["Python", "SQL", "Docker", "REST APIs"]
                    for ds in default_skills:
                        if len(valid_skills) >= 4:
                            break
                        if ds not in valid_skills:
                            valid_skills.append(ds)
                    return valid_skills[:10]
            return canonical_skills[:4]
        except Exception as e:
            logger.error(f"Error calling Gemini API for skill extraction: {e}")
            extracted = []
            for skill in canonical_skills:
                if skill.lower() in desc_lower:
                    extracted.append(skill)
            if is_cloud:
                cloud_skills = ["AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "CI/CD"]
                for cs in cloud_skills:
                    if cs not in extracted and cs.lower() in desc_lower:
                        extracted.append(cs)
            if len(extracted) < 4:
                default_skills = ["AWS", "Docker", "Kubernetes", "Terraform", "Python", "CI/CD"] if is_cloud else ["Python", "SQL", "Docker", "REST APIs"]
                for ds in default_skills:
                    if len(extracted) >= 4:
                        break
                    if ds not in extracted:
                        extracted.append(ds)
            return extracted[:10]

ClassObj = GeminiService
cls = GeminiService
