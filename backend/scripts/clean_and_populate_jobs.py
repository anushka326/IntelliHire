import os
import sys
import json
import sqlite3
import hashlib
import logging
from datetime import datetime

# Add root folder to python path so we can import services
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from backend.services.mongodb_service import MongoDBService, SQLiteFallbackService
from backend.services.embedding_service import EmbeddingService

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("clean_and_populate_jobs")

def clean_and_populate_sqlite(db_path, new_jobs):
    if not os.path.exists(db_path):
        logger.info(f"SQLite database not found at {db_path}, skipping SQLite populate.")
        return
        
    logger.info(f"Populating local SQLite database at {db_path}...")
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    
    # 1. Clean SQLite
    try:
        conn.execute("CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, doc TEXT)")
        cursor = conn.execute("SELECT id, doc FROM jobs")
        rows = cursor.fetchall()
        deleted = 0
        titles_to_seed = {(j["title"], j["company"]) for j in new_jobs}
        for r in rows:
            doc = json.loads(r["doc"])
            title = doc.get("title", "")
            company = doc.get("company", "")
            
            is_stress_job = "Stress Test Job" in title or "Stress" in company
            is_bench_job = title == "Temporary Test Engineer" or company == "Benchmark Corp"
            is_new_job = (title, company) in titles_to_seed
            
            if is_stress_job or is_bench_job or is_new_job:
                conn.execute("DELETE FROM jobs WHERE id = ?", (r["id"],))
                deleted += 1
        conn.commit()
        logger.info(f"Deleted {deleted} test/duplicate jobs from SQLite.")
    except Exception as e:
        logger.error(f"Failed to clean SQLite jobs: {e}")
        
    # 2. Populate SQLite
    try:
        for job in new_jobs:
            # Generate a stable _id or uuid for SQLite
            job_copy = dict(job)
            import uuid
            job_copy["_id"] = str(uuid.uuid4())
            conn.execute(
                "INSERT INTO jobs (id, doc) VALUES (?, ?)",
                (job_copy["_id"], json.dumps(job_copy, default=str))
            )
        conn.commit()
        logger.info(f"Seeded {len(new_jobs)} technical jobs into SQLite.")
    except Exception as e:
        logger.error(f"Failed to populate SQLite jobs: {e}")
    finally:
        conn.close()

def main():
    # 1. Define 10 new technical job roles first
    new_jobs = [
        {
            "title": "Senior Site Reliability Engineer (SRE)",
            "company": "Netflix",
            "description": "Scale and maintain our high-performance global streaming network. Focus on chaos engineering, multi-region failovers, and automated capacity provisioning.",
            "experience_min": 5,
            "experience_max": 10,
            "required_skills": ["Python", "Kubernetes", "AWS", "Terraform"],
            "preferred_skills": ["Go", "Spinnaker", "Prometheus"],
            "work_mode": "REMOTE",
            "location": "Los Gatos, CA"
        },
        {
            "title": "Lead Machine Learning Scientist",
            "company": "Anthropic",
            "description": "Train and align next-generation large language models. Research efficient fine-tuning techniques, reinforcement learning with human feedback, and safety benchmarks.",
            "experience_min": 4,
            "experience_max": 8,
            "required_skills": ["Python", "PyTorch", "Transformers", "CUDA"],
            "preferred_skills": ["JAX", "Distributed Training", "Kubernetes"],
            "work_mode": "REMOTE",
            "location": "San Francisco, CA"
        },
        {
            "title": "Principal Golang Backend Developer",
            "company": "Stripe",
            "description": "Build high-throughput, low-latency financial ledger services. Architect secure transactional APIs processing millions of global API requests per minute.",
            "experience_min": 7,
            "experience_max": 12,
            "required_skills": ["Go", "SQL", "gRPC", "Docker"],
            "preferred_skills": ["Kafka", "PostgreSQL", "Kubernetes"],
            "work_mode": "HYBRID",
            "location": "San Francisco, CA"
        },
        {
            "title": "Staff Frontend Engineer",
            "company": "Vercel",
            "description": "Pioneer new web rendering paradigms. Author open-source developer tooling, build high-performance web vitals monitoring components, and optimize bundler execution.",
            "experience_min": 6,
            "experience_max": 10,
            "required_skills": ["React", "Next.js", "TypeScript", "TailwindCSS"],
            "preferred_skills": ["Vite", "Node.js", "GraphQL"],
            "work_mode": "REMOTE",
            "location": "New York, NY"
        },
        {
            "title": "Cybersecurity Security Engineer",
            "company": "Cloudflare",
            "description": "Secure edge endpoints handling 20% of global web traffic. Design DDoS mitigation algorithms in Rust, secure transit protocols, and audit WebAssembly worker sandboxing.",
            "experience_min": 3,
            "experience_max": 8,
            "required_skills": ["Rust", "Linux Kernel", "Wireshark", "Cryptography"],
            "preferred_skills": ["C++", "eBPF", "Kubernetes"],
            "work_mode": "HYBRID",
            "location": "Austin, TX"
        },
        {
            "title": "Lead Data Architect",
            "company": "Snowflake",
            "description": "Create analytical data pipelines. Model complex datasets for corporate data sharing, automate data governance compliance, and optimize query latency.",
            "experience_min": 5,
            "experience_max": 9,
            "required_skills": ["Python", "SQL", "Apache Spark", "dbt"],
            "preferred_skills": ["Snowflake", "Airflow", "AWS"],
            "work_mode": "REMOTE",
            "location": "San Mateo, CA"
        },
        {
            "title": "Senior Android Platform Engineer",
            "company": "Google",
            "description": "Shape the future of Android UI and system frameworks. Design core layout APIs, optimize system responsiveness under thermal throttling, and author Compose libraries.",
            "experience_min": 4,
            "experience_max": 8,
            "required_skills": ["Kotlin", "Java", "Jetpack Compose", "Coroutines"],
            "preferred_skills": ["Android NDK", "C++", "Clean Architecture"],
            "work_mode": "ONSITE",
            "location": "Mountain View, CA"
        },
        {
            "title": "Senior Full Stack Engineer",
            "company": "Supabase",
            "description": "Develop open-source Firebase alternatives. Code real-time web-socket sync engines, integrate edge functions, and manage multi-tenant database clusters.",
            "experience_min": 4,
            "experience_max": 8,
            "required_skills": ["TypeScript", "React", "PostgreSQL", "Node.js"],
            "preferred_skills": ["Supabase", "Prisma", "Docker"],
            "work_mode": "REMOTE",
            "location": "Singapore"
        },
        {
            "title": "Cloud DevOps Specialist",
            "company": "HashiCorp",
            "description": "Automate infrastructure provisioning and configuration management. Standardize cloud security policy-as-code, and build declarative continuous deployment pipelines.",
            "experience_min": 3,
            "experience_max": 7,
            "required_skills": ["Terraform", "Kubernetes", "AWS", "Bash"],
            "preferred_skills": ["Consul", "Vault", "Go"],
            "work_mode": "REMOTE",
            "location": "Seattle, WA"
        },
        {
            "title": "QA Automation Architect",
            "company": "Datadog",
            "description": "Design reliable end-to-end automation frameworks for telemetry dash boarding. Eliminate test flakiness, build containerized test runners, and optimize CI test parallelization.",
            "experience_min": 5,
            "experience_max": 8,
            "required_skills": ["Playwright", "Python", "Docker", "CI/CD"],
            "preferred_skills": ["TypeScript", "Selenium", "Kubernetes"],
            "work_mode": "REMOTE",
            "location": "Boston, MA"
        }
    ]
    
    titles_to_seed = {(j["title"], j["company"]) for j in new_jobs}

    logger.info("Cleaning up old test jobs from MongoDB Atlas...")
    
    # 2. Fetch all jobs to do database-agnostic deletion (MongoDB)
    all_jobs = MongoDBService.find_all("jobs", limit=1000)
    deleted_count = 0
    
    for job in all_jobs:
        title = job.get("title", "")
        company = job.get("company", "")
        
        # Check if it was a stress test job, benchmark job, or one of the new jobs to be seeded
        is_stress_job = "Stress Test Job" in title or "Stress" in company
        is_bench_job = title == "Temporary Test Engineer" or company == "Benchmark Corp"
        is_new_job = (title, company) in titles_to_seed
        
        if is_stress_job or is_bench_job or is_new_job:
            MongoDBService.delete_one("jobs", {"_id": job["_id"]})
            deleted_count += 1
            
    logger.info(f"Successfully deleted {deleted_count} temporary/duplicate jobs from MongoDB.")
    
    logger.info("Computing embeddings and hashing inputs for new jobs...")
    
    # Pre-warm model
    EmbeddingService.get_model()
    
    for job in new_jobs:
        # 1. Format text representation of the job description
        job_text = EmbeddingService.generate_job_text(job)
        
        # 2. Get embedding vector
        job["embedding"] = EmbeddingService.get_embedding(job_text)
        
        # 3. Create SHA-256 hash of normalized title + description
        norm_title = "".join(job["title"].lower().split())
        norm_desc = "".join(job["description"].lower().split())
        hash_input = f"{norm_title}|{norm_desc}".encode("utf-8")
        job["embedding_hash"] = hashlib.sha256(hash_input).hexdigest()
        
        # 4. Add timestamp
        job["created_at"] = datetime.utcnow().isoformat() + "Z"
        
        # 5. Insert to MongoDB Atlas
        MongoDBService.insert_one("jobs", job)
        logger.info(f"Seeded job in MongoDB: {job['title']} at {job['company']}")
        
    # Populate SQLite Fallback DB
    db_path = SQLiteFallbackService.DB_PATH
    clean_and_populate_sqlite(db_path, new_jobs)
    
    logger.info("Seeding process completed successfully!")

if __name__ == "__main__":
    main()
