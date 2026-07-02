import os
import sys
import json
import logging
from datetime import datetime

# Add root folder to python path so we can import services
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from backend.services.mongodb_service import MongoDBService
from backend.services.honeypot_filter import HoneypotFilter
from backend.scripts.ingest import get_candidates_file_path

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("populate_db")

def main():
    candidates_path = get_candidates_file_path()
    if not candidates_path:
        logger.error("Failed: candidates.jsonl not found.")
        sys.exit(1)

    logger.info(f"Reading candidates from {candidates_path}...")
    
    # Check if database already has candidates to avoid double population
    try:
        col = MongoDBService.get_collection("candidates")
        count = col.count_documents({})
        logger.info(f"Current candidate count in database: {count}")
        if count >= 90000:
            logger.info("Database is already populated. Skipping ingestion.")
            return
    except Exception as e:
        logger.warning(f"Could not count documents: {e}. Will attempt to populate anyway.")

    chunk_size = 5000
    chunk = []
    total_inserted = 0
    start_time = datetime.now()

    with open(candidates_path, "r", encoding="utf-8") as f:
        for idx, line in enumerate(f):
            if not line.strip():
                continue
                
            candidate = json.loads(line)
            is_hp, reasons = HoneypotFilter.analyze_candidate(candidate)
            
            candidate["is_honeypot"] = is_hp
            candidate["honeypot_reasons"] = reasons if is_hp else []
            candidate["ingested_at"] = datetime.utcnow().isoformat() + "Z"
            candidate["embedding_version"] = "all-MiniLM-L6-v2-v1"
            candidate["_id"] = candidate["candidate_id"]
            
            chunk.append(candidate)
            
            if len(chunk) >= chunk_size:
                MongoDBService.insert_many("candidates", chunk)
                total_inserted += len(chunk)
                logger.info(f"Inserted {total_inserted:,} candidates...")
                chunk = []

        if chunk:
            MongoDBService.insert_many("candidates", chunk)
            total_inserted += len(chunk)
            logger.info(f"Inserted {total_inserted:,} candidates...")

    duration = (datetime.now() - start_time).total_seconds()
    logger.info(f"Successfully populated {total_inserted:,} candidates in {duration:.2f} seconds.")

if __name__ == "__main__":
    main()
