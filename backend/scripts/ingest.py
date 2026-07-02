import os
import sys
import json
import argparse
import logging
import shutil
import sqlite3
import numpy as np
from datetime import datetime

# Add root folder to python path so we can import services
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from backend.services.mongodb_service import MongoDBService
from backend.services.honeypot_filter import HoneypotFilter
from backend.services.embedding_service import EmbeddingService
from backend.services.faiss_service import FAISSService

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("ingest_script")

TOTAL_RECORDS = 100000

def get_candidates_file_path():
    """
    Checks multiple possible locations for candidates.jsonl in the challenge dataset.
    """
    possible_paths = [
        # Organizaton paths
        r"backend\Dataset\[PUB] India_runs_data_and_ai_challenge\India_runs_data_and_ai_challenge\candidates.jsonl",
        r"backend/Dataset/[PUB] India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/candidates.jsonl",
        r"Dataset/[PUB] India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/candidates.jsonl",
        # User requested / standard paths
        r"backend/datasets/candidates.jsonl",
        r"backend\datasets\candidates.jsonl",
        r"datasets/candidates.jsonl"
    ]
    
    # Root level check
    for p in possible_paths:
        full_p = os.path.abspath(p)
        if os.path.exists(full_p):
            logger.info(f"Found candidates file at: {full_p}")
            return full_p
            
        # Check relative to backend workspace root
        full_p = os.path.abspath(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), p))
        if os.path.exists(full_p):
            logger.info(f"Found candidates file at: {full_p}")
            return full_p

    # Fallback search in working directories
    logger.error("Could not find candidates.jsonl in any standard directory.")
    return None

def run_ingestion(limit=None, skip_db=False, include_honeypots=False, resume=False, full_rebuild=False):
    candidates_path = get_candidates_file_path()
    if not candidates_path:
        logger.error("Ingestion failed: candidates.jsonl not found.")
        sys.exit(1)

    logger.info("Starting ingestion service...")
    
    # Initialize FAISS data directory
    FAISSService.initialize()

    # Paths for checkpointing
    checkpoint_json_path = os.path.join(FAISSService.DATA_DIR, "ingest_checkpoint.json")
    checkpoint_npy_path = os.path.join(FAISSService.DATA_DIR, "embeddings_checkpoint.npy")
    failed_log_path = os.path.join(FAISSService.DATA_DIR, "failed_candidates.json")

    candidate_ids = []
    embeddings = []
    
    last_line_idx = -1
    honeypot_count = 0
    total_processed = 0
    failed_candidates = []
    
    successful_count = 0
    failed_count = 0
    skipped_count = 0

    start_time = datetime.now()

    # 1. Back up existing FAISS index files if they exist and we are doing a full rebuild
    if full_rebuild:
        logger.info("[Phase: Reading Dataset] Full rebuild requested. Backing up existing FAISS index files...")
        for filepath in [FAISSService.INDEX_PATH, FAISSService.MAPPING_PATH]:
            if os.path.exists(filepath):
                bak_path = filepath + ".bak"
                try:
                    shutil.copy2(filepath, bak_path)
                    logger.info(f"Successfully backed up {filepath} to {bak_path}")
                except Exception as e:
                    logger.warning(f"Failed to back up {filepath}: {e}")

        # Clear database collection on a full rebuild
        if not skip_db:
            logger.info("Clearing existing MongoDB candidates collection for full rebuild...")
            try:
                col = MongoDBService.get_collection("candidates")
                col.delete_many({})
                logger.info("Successfully cleared candidates collection.")
            except Exception as e:
                logger.error(f"Failed to clear candidates collection: {e}")
    elif resume:
        # Load progress if resuming
        if os.path.exists(checkpoint_json_path) and os.path.exists(checkpoint_npy_path):
            try:
                logger.info(f"Loading checkpoint from {checkpoint_json_path}...")
                with open(checkpoint_json_path, "r", encoding="utf-8") as f:
                    checkpoint_data = json.load(f)
                
                last_line_idx = checkpoint_data.get("last_line_idx", -1)
                candidate_ids = checkpoint_data.get("candidate_ids", [])
                successful_count = len(candidate_ids)
                
                # Load embeddings
                embeddings = np.load(checkpoint_npy_path).tolist()
                logger.info(f"Resuming from line {last_line_idx + 1}. Loaded {len(candidate_ids)} candidates from checkpoint.")
            except Exception as e:
                logger.warning(f"Failed to load checkpoint: {e}. Starting fresh ingestion.")
                last_line_idx = -1
        else:
            logger.info("No checkpoint files found. Starting fresh ingestion.")
    else:
        logger.info("[Phase: Reading Dataset] Starting fresh ingestion (upsert mode). Existing data will be preserved.")

    # 2. Ingest candidates in chunks
    chunk_size = 5000
    current_chunk_candidates = []
    current_chunk_texts = []

    def process_chunk(chunk_candidates, chunk_texts, last_processed_line_idx):
        nonlocal candidate_ids, embeddings, failed_candidates, successful_count, failed_count
        
        try:
            # Step 2a: Generate embeddings for this chunk
            logger.info(f"[Phase: Generating Embeddings] Generating embeddings for chunk of size {len(chunk_candidates)}...")
            chunk_embs = EmbeddingService.get_embeddings(chunk_texts)
            
            # Step 2b: Bulk upload to database with duplicate protection (upsert)
            if not skip_db:
                logger.info(f"[Phase: Writing MongoDB] Uploading chunk of size {len(chunk_candidates)} to MongoDB...")
                db_start = datetime.now()
                col = MongoDBService.get_collection("candidates")
                
                # Set _id to candidate_id for duplicate protection (upserts overwrite duplicate candidate_id)
                for cand in chunk_candidates:
                    cand["_id"] = cand["candidate_id"]
                
                if hasattr(col, "db_path") or col.__class__.__name__ == "SQLiteCollectionFallback":
                    # SQLite fallback
                    MongoDBService.insert_many("candidates", chunk_candidates)
                else:
                    # MongoDB Native bulk write using upsert
                    from pymongo import UpdateOne
                    requests = [
                        UpdateOne({"_id": c["_id"]}, {"$set": c}, upsert=True)
                        for c in chunk_candidates
                    ]
                    col.bulk_write(requests)
                
                db_duration = (datetime.now() - db_start).total_seconds()
                db_speed = len(chunk_candidates) / db_duration if db_duration > 0 else 0
                logger.info(f"MongoDB Upload: {db_speed:.1f} docs/sec")
            
            # Add to cumulative lists
            candidate_ids.extend([c["candidate_id"] for c in chunk_candidates])
            embeddings.extend(chunk_embs)
            successful_count += len(chunk_candidates)
            
            # Step 2c: Save checkpoint files
            checkpoint_data = {
                "last_line_idx": last_processed_line_idx,
                "candidate_ids": candidate_ids
            }
            with open(checkpoint_json_path, "w", encoding="utf-8") as f:
                json.dump(checkpoint_data, f)
            np.save(checkpoint_npy_path, np.array(embeddings, dtype=np.float32))
            
        except Exception as e:
            # Error Recovery: Record which candidates failed
            chunk_cids = [c["candidate_id"] for c in chunk_candidates]
            logger.error(f"Failed to process chunk at line {last_processed_line_idx}: {e}")
            logger.error(f"Recording {len(chunk_cids)} failed candidate profiles.")
            failed_candidates.extend(chunk_cids)
            failed_count += len(chunk_candidates)
            
            # Save failed candidates log
            with open(failed_log_path, "w", encoding="utf-8") as f:
                json.dump(failed_candidates, f, indent=2)

        # Print progress report
        elapsed_time = (datetime.now() - start_time).total_seconds()
        processed_count = last_processed_line_idx + 1
        pct = (processed_count / TOTAL_RECORDS) * 100
        emb_speed = len(candidate_ids) / elapsed_time * 60 if elapsed_time > 0 else 0
        eta_sec = (TOTAL_RECORDS - processed_count) / (processed_count / elapsed_time) if elapsed_time > 0 else 0
        eta_min = eta_sec / 60.0
        
        logger.info(
            f"Processed: {processed_count:,} / {TOTAL_RECORDS:,} ({pct:.1f}%)\n"
            f"Embedding: {emb_speed:.1f} candidates/min\n"
            f"ETA: {eta_min:.1f} minutes\n"
        )

    logger.info("Reading candidates dataset...")
    
    with open(candidates_path, "r", encoding="utf-8") as f:
        for idx, line in enumerate(f):
            if idx <= last_line_idx:
                continue
                
            if not line.strip():
                continue
                
            total_processed += 1
            candidate = json.loads(line)
            cid = candidate["candidate_id"]
            
            # Anomaly check (Honeypot Filter)
            is_hp, reasons = HoneypotFilter.analyze_candidate(candidate)
            
            # Confirm metadata schema includes the is_honeypot field, reasons, ingested_at, and embedding_version
            candidate["is_honeypot"] = is_hp
            candidate["honeypot_reasons"] = reasons if is_hp else []
            candidate["ingested_at"] = datetime.utcnow().isoformat() + "Z"
            candidate["embedding_version"] = "all-MiniLM-L6-v2-v1"
            
            if is_hp:
                honeypot_count += 1
                if not include_honeypots:
                    skipped_count += 1
                    # Skip honeypot if include-honeypots flag is False
                    if honeypot_count <= 10:
                        logger.info(f"Filtered Honeypot (Skipped): {cid} due to: {', '.join(reasons)}")
                    continue
                else:
                    if honeypot_count <= 10:
                        logger.info(f"Filtered Honeypot (Included): {cid} due to: {', '.join(reasons)}")

            current_chunk_candidates.append(candidate)
            current_chunk_texts.append(EmbeddingService.generate_candidate_text(candidate))
            
            # Process chunk if size reached
            if len(current_chunk_candidates) >= chunk_size:
                process_chunk(current_chunk_candidates, current_chunk_texts, idx)
                current_chunk_candidates = []
                current_chunk_texts = []
                
            if limit and len(candidate_ids) >= limit:
                logger.info(f"Reached user-specified limit of {limit} valid candidates.")
                break
                
        # Process remaining candidates
        if current_chunk_candidates:
            process_chunk(current_chunk_candidates, current_chunk_texts, idx)

    # 3. Build the FAISS index from all embeddings
    logger.info("[Phase: Updating FAISS] Building FAISS index...")
    faiss_start = datetime.now()
    FAISSService.build_index(candidate_ids, embeddings)
    elapsed_faiss = (datetime.now() - faiss_start).total_seconds()
    logger.info(f"Built FAISS index in {elapsed_faiss:.2f}s.")

    # 4. Integrity and alignment verification
    logger.info("[Phase: Final Verification] Performing data integrity and alignment verification...")
    embeddings_count = len(embeddings)
    faiss_index_size = 0
    if FAISSService.load_index():
        faiss_index_size = FAISSService._index.ntotal if FAISSService._index else len(FAISSService._candidate_ids)

    mongodb_count = 0
    if not skip_db:
        col = MongoDBService.get_collection("candidates")
        mongodb_count = col.count_documents({})
    else:
        mongodb_count = embeddings_count

    unique_candidate_ids = len(set(candidate_ids))

    logger.info(f"Verification Results:")
    logger.info(f"  - Embeddings Generated = {embeddings_count}")
    logger.info(f"  - FAISS Index Size = {faiss_index_size}")
    logger.info(f"  - MongoDB Documents = {mongodb_count}")
    logger.info(f"  - Unique Candidate IDs = {unique_candidate_ids}")

    if embeddings_count != faiss_index_size:
        raise ValueError(f"Integrity check failed: Embeddings count ({embeddings_count}) does not match FAISS index size ({faiss_index_size}).")
        
    if not skip_db and embeddings_count != mongodb_count:
        raise ValueError(f"Integrity check failed: Embeddings count ({embeddings_count}) does not match MongoDB document count ({mongodb_count}).")

    if unique_candidate_ids != mongodb_count:
        raise ValueError(f"Integrity check failed: Unique Candidate IDs count ({unique_candidate_ids}) does not match MongoDB document count ({mongodb_count}).")

    logger.info("All integrity checks passed successfully! FAISS index and MongoDB database are fully synchronized.")

    # 5. Clean up checkpoint files on success
    logger.info("Cleaning up temporary checkpoint files...")
    for path in [checkpoint_json_path, checkpoint_npy_path]:
        if os.path.exists(path):
            os.remove(path)

    # 6. Format execution summary
    elapsed_total = datetime.now() - start_time
    minutes, seconds = divmod(int(elapsed_total.total_seconds()), 60)
    elapsed_str = f"{minutes}m {seconds}s"
    
    print("\n" + "="*40)
    print(f"Processed Successfully : {successful_count}")
    print(f"Failed                : {failed_count}")
    print(f"Skipped               : {skipped_count}")
    print(f"Elapsed Time          : {elapsed_str}")
    print("="*40)

    if failed_count > 0 or failed_candidates:
        print("\nIngestion Completed with Failures")
        sys.exit(1)
    else:
        # Clean up failures log if it exists
        if os.path.exists(failed_log_path):
            os.remove(failed_log_path)
        print("\nIngestion Completed Successfully")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest candidates dataset and build FAISS vector index.")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of processed candidates.")
    parser.add_argument("--skip-db", action="store_true", help="Skip inserting metadata into MongoDB.")
    parser.add_argument("--include-honeypots", action="store_true", help="Include honeypot profiles in ingestion.")
    parser.add_argument("--resume", action="store_true", help="Resume ingestion from the last checkpoint.")
    parser.add_argument("--full-rebuild", action="store_true", help="Clear MongoDB collection and rebuild FAISS index completely.")
    args = parser.parse_args()

    # Also support INGEST_HONEYPOTS environment variable
    include_hp = args.include_honeypots or (os.getenv("INGEST_HONEYPOTS", "").lower() == "true")

    run_ingestion(
        limit=args.limit, 
        skip_db=args.skip_db, 
        include_honeypots=include_hp,
        resume=args.resume,
        full_rebuild=args.full_rebuild
    )
