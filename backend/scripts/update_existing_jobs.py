import os
import sys
import argparse
import logging
from datetime import datetime

# Add root folder to python path so we can import services
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from backend.services.mongodb_service import MongoDBService
from backend.services.gemini_service import GeminiService
from backend.services.embedding_service import EmbeddingService
from backend.services.faiss_service import FAISSService
from backend.services.ranking_engine import RankingEngine

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("update_existing_jobs")

def run_reranking_sync(job_id: str, job_doc: dict):
    """
    Sync helper to run candidate matching and update rankings collection.
    """
    try:
        job_text = EmbeddingService.generate_job_text(job_doc)
        job_embedding = EmbeddingService.get_embedding(job_text)
        
        if not FAISSService.load_index():
            logger.warning(f"FAISS index is not built. Cannot re-rank for job {job_id}.")
            return
            
        total_candidates_in_db = MongoDBService.get_collection("candidates").count_documents({})
        search_limit = min(max(total_candidates_in_db, 100), 5000)
        
        search_results = FAISSService.search(job_embedding, top_k=search_limit)
        semantic_scores = {cid: score for cid, score in search_results}
        
        candidate_ids_to_fetch = list(semantic_scores.keys())
        profiles_cursor = MongoDBService.find_all(
            "candidates", 
            {"candidate_id": {"$in": candidate_ids_to_fetch}}, 
            limit=len(candidate_ids_to_fetch)
        )
        
        profiles_dict = {p["candidate_id"]: p for p in profiles_cursor}
        
        ranked_list = []
        for cid, sem_score in search_results:
            if cid in profiles_dict:
                c_profile = profiles_dict[cid]
                eval_res = RankingEngine.evaluate_candidate(c_profile, job_doc, sem_score)
                
                if not eval_res.get("is_honeypot", False):
                    eval_res["anonymized_name"] = c_profile["profile"].get("anonymized_name")
                    eval_res["current_title"] = c_profile["profile"].get("current_title")
                    eval_res["years_of_experience"] = c_profile["profile"].get("years_of_experience")
                    eval_res["location"] = c_profile["profile"].get("location")
                    eval_res["skills"] = [s.get("name") for s in c_profile.get("skills", [])[:5]]
                    eval_res["notice_period_days"] = c_profile["redrob_signals"].get("notice_period_days")
                    ranked_list.append(eval_res)
                    
        ranked_list.sort(key=lambda x: (-x["match_score"], x["candidate_id"]))
        
        ranking_doc = {
            "job_id": job_id,
            "job_title": job_doc["title"],
            "matched_by": "System Migration",
            "matched_at": datetime.utcnow(),
            "results": ranked_list[:100]
        }
        MongoDBService.update_one("rankings", {"job_id": job_id}, ranking_doc)
        logger.info(f"Re-ranking completed for job: {job_id}")
    except Exception as e:
        logger.error(f"Error during re-ranking for job {job_id}: {e}")

def main():
    parser = argparse.ArgumentParser(description="Migrate and update existing job postings in the database.")
    parser.add_argument("--dry-run", action="store_true", help="Print planned changes without modifying the database.")
    parser.add_argument("--force", action="store_true", help="Force re-extraction of skills for all jobs.")
    args = parser.parse_args()

    dry_run = args.dry_run
    force_refresh = args.force

    if dry_run:
        logger.info("=== DRY-RUN MODE ACTIVE: No changes will be written ===")

    jobs = MongoDBService.find_all("jobs", limit=100)
    logger.info(f"Found {len(jobs)} jobs in database.")

    updated_count = 0
    skipped_count = 0
    failures_count = 0

    for job in jobs:
        job_id = str(job["_id"])
        title = job.get("title", "")
        company = job.get("company", "")
        description = job.get("description", "")
        existing_skills = job.get("required_skills", [])
        existing_source = job.get("skills_source")
        
        logger.info(f"Processing job {job_id}: '{title}' @ '{company}'")

        # Determine Work Mode & Location setup
        title_lower = title.lower()
        is_cloud_title = any(k in title_lower for k in ["cloud", "devops", "aws", "azure", "gcp", "solutions architect", "infrastructure", "sre"])

        work_mode = job.get("work_mode")
        location = job.get("location")

        updates = {}
        
        # Set default work mode if missing
        if work_mode is None:
            if is_cloud_title:
                # Set cloud Solutions Architect/Engineer to Onsite/Hybrid to test location-based matching
                if "architect" in title_lower:
                    updates["work_mode"] = "hybrid"
                    updates["location"] = "Toronto"
                else:
                    updates["work_mode"] = "onsite"
                    updates["location"] = "San Francisco, CA"
            else:
                updates["work_mode"] = "remote"
                updates["location"] = ""
        else:
            updates["work_mode"] = work_mode
            updates["location"] = location or ""

        # Determine if we should re-extract skills
        # Rule: Re-extract if force flag is set, OR if skills are empty, OR if skills_source is 'ai',
        # OR if skills_source is missing (first time running this script on legacy database)
        should_reextract = False
        if force_refresh:
            should_reextract = True
        elif not existing_skills:
            should_reextract = True
        elif existing_source == "ai":
            should_reextract = True
        elif existing_source is None:
            # If it's a legacy job with few skills (e.g. only 1 or 2 skills), we should re-extract
            if len(existing_skills) < 4:
                should_reextract = True

        if should_reextract:
            logger.info(f"  Re-extracting skills via Gemini for '{title}'...")
            try:
                new_skills = GeminiService.extract_skills(description, title)
                updates["required_skills"] = new_skills
                updates["skills_source"] = "ai"
                logger.info(f"  Extracted skills: {new_skills}")
            except Exception as e:
                logger.error(f"  Failed to extract skills: {e}")
                failures_count += 1
                continue
        else:
            logger.info(f"  Keeping existing skills: {existing_skills}")
            updates["required_skills"] = existing_skills
            updates["skills_source"] = existing_source or "manual"

        # Determine changes
        has_changes = False
        for k, v in updates.items():
            if job.get(k) != v:
                has_changes = True
                break

        if has_changes:
            updated_count += 1
            version = job.get("version", 1)
            new_version = version + 1
            
            # Record history
            previous_values = {k: job.get(k) for k in updates.keys()}
            history_entry = {
                "updated_at": datetime.utcnow().isoformat() + "Z",
                "updated_by": "System Migration",
                "version_before": version,
                "previous_values": previous_values
            }
            history = job.get("history", [])
            history.append(history_entry)

            updates["version"] = new_version
            updates["history"] = history
            updates["updated_at"] = datetime.utcnow()

            logger.info(f"  -> Plan: Update to Version {new_version} | Work Mode: {updates['work_mode']} | Location: {updates['location']} | Skills Count: {len(updates['required_skills'])}")

            if not dry_run:
                # Update DB
                from bson import ObjectId
                query = {"_id": job["_id"]}
                MongoDBService.update_one("jobs", query, updates)
                
                # Re-rank candidates synchronously
                updated_job_doc = {**job, **updates}
                run_reranking_sync(job_id, updated_job_doc)
        else:
            skipped_count += 1
            logger.info("  -> No changes needed.")

    logger.info("=== Migration Summary ===")
    logger.info(f"  Total processed: {len(jobs)}")
    logger.info(f"  Updated: {updated_count}")
    logger.info(f"  Skipped: {skipped_count}")
    logger.info(f"  Failures: {failures_count}")

if __name__ == "__main__":
    main()
