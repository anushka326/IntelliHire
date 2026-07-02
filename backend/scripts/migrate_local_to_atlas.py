import os
import sys
import json
import time
import argparse
import logging
from datetime import datetime
from pymongo import MongoClient, errors
from dotenv import load_dotenv

# Add project root to python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("migrate_local_to_atlas")

PROGRESS_FILE = "migration_progress.json"

def load_progress():
    if os.path.exists(PROGRESS_FILE):
        try:
            with open(PROGRESS_FILE, "r") as f:
                return json.load(f)
        except Exception as e:
            logger.warning(f"Could not load progress file: {e}. Starting fresh.")
    return {"completed_collections": [], "current_collection": None, "last_processed_id": None}

def save_progress(completed_collections, current_collection=None, last_processed_id=None):
    try:
        with open(PROGRESS_FILE, "w") as f:
            json.dump({
                "completed_collections": completed_collections,
                "current_collection": current_collection,
                "last_processed_id": str(last_processed_id) if last_processed_id else None
            }, f)
    except Exception as e:
        logger.warning(f"Could not save progress file: {e}")

def clear_progress():
    if os.path.exists(PROGRESS_FILE):
        try:
            os.remove(PROGRESS_FILE)
        except Exception as e:
            logger.warning(f"Could not delete progress file: {e}")

def prompt_existing_data(collection_name, target_db, mode=None):
    """Detect existing documents and prompt user to merge, overwrite, or cancel."""
    count = target_db[collection_name].count_documents({})
    if count == 0:
        return "proceed"

    logger.warning(f"Destination collection '{collection_name}' already contains {count:,} documents.")
    
    if mode:
        choice = mode.lower()
    else:
        print(f"\n[WARNING] Destination collection '{collection_name}' has existing data ({count:,} docs).")
        print("Please choose an action:")
        print("1. Merge: Keep existing documents and append new ones (may cause duplicate key errors)")
        print("2. Overwrite: Delete destination collection and copy clean data")
        print("3. Cancel: Abort the migration entirely")
        
        while True:
            val = input("Enter choice (1, 2, or 3): ").strip()
            if val == "1":
                choice = "merge"
                break
            elif val == "2":
                choice = "overwrite"
                break
            elif val == "3":
                choice = "cancel"
                break
            else:
                print("Invalid choice. Please enter 1, 2, or 3.")

    if choice == "cancel":
        logger.info("Migration cancelled by user.")
        sys.exit(0)
    elif choice == "overwrite":
        logger.info(f"Overwriting: Dropping target collection '{collection_name}'...")
        target_db[collection_name].drop()
        return "overwrite"
    elif choice == "merge":
        logger.info(f"Merging: Appending to target collection '{collection_name}'...")
        return "merge"

def preserve_indexes(collection_name, source_db, target_db):
    """Recreate indexes from source collection in target collection."""
    logger.info(f"Preserving indexes for '{collection_name}'...")
    try:
        indexes = list(source_db[collection_name].list_indexes())
        for index in indexes:
            # Skip primary _id index
            if index["name"] == "_id_":
                continue
                
            keys = list(index["key"].items())
            options = {k: v for k, v in index.items() if k not in ["key", "v", "ns"]}
            
            logger.info(f"Recreating index {index['name']} on keys {keys} in target database...")
            target_db[collection_name].create_index(keys, **options)
        logger.info(f"Indexes for '{collection_name}' successfully processed.")
    except Exception as e:
        logger.error(f"Error recreating indexes for '{collection_name}': {e}")

def verify_data(collection_name, source_db, target_db):
    """Verify document counts and sample documents to ensure data integrity."""
    logger.info(f"Verifying migration integrity for '{collection_name}'...")
    source_count = source_db[collection_name].count_documents({})
    target_count = target_db[collection_name].count_documents({})
    
    if source_count != target_count:
        logger.error(f"[VERIFY FAILED] Collection '{collection_name}' document count mismatch: Source = {source_count:,}, Target = {target_count:,}")
        return False
        
    logger.info(f"[VERIFY SUCCESS] Document counts match for '{collection_name}': {target_count:,} documents.")
    
    # Compare sample documents
    source_samples = list(source_db[collection_name].find().limit(5))
    for sample in source_samples:
        target_doc = target_db[collection_name].find_one({"_id": sample["_id"]})
        if not target_doc:
            logger.error(f"[VERIFY FAILED] Sample doc with _id '{sample['_id']}' missing in target collection '{collection_name}'!")
            return False
            
        # Verify schema/keys match
        if set(sample.keys()) != set(target_doc.keys()):
            logger.warning(f"[VERIFY WARNING] Key discrepancy found in sample _id '{sample['_id']}'. Target has keys: {target_doc.keys()} but Source has: {sample.keys()}")
            
    # Verify indexes
    source_indexes = {idx["name"] for idx in source_db[collection_name].list_indexes()}
    target_indexes = {idx["name"] for idx in target_db[collection_name].list_indexes()}
    missing_indexes = source_indexes - target_indexes
    
    if missing_indexes:
        logger.error(f"[VERIFY FAILED] Missing indexes in target collection '{collection_name}': {missing_indexes}")
        return False
        
    logger.info(f"[VERIFY SUCCESS] Integrity checks passed for collection '{collection_name}'!")
    return True

from queue import Queue
from threading import Thread, Lock

def insert_many_with_retry(collection, chunk, retries=5, delay=5):
    """Insert chunk of documents with retry mechanism for handling AutoReconnect/SSL issues."""
    for i in range(retries):
        try:
            collection.insert_many(chunk, ordered=False)
            return True
        except errors.BulkWriteError as e:
            # If all errors are duplicate keys (code 11000), we can safely ignore them.
            write_errors = e.details.get("writeErrors", [])
            if all(err.get("code") == 11000 for err in write_errors):
                return True
            else:
                logger.error(f"Bulk write error: {e}")
                raise e
        except (errors.AutoReconnect, errors.ConnectionFailure) as e:
            logger.warning(f"Connection error during insert: {e}. Retrying in {delay} seconds (attempt {i+1}/{retries})...")
            time.sleep(delay)
        except Exception as e:
            logger.error(f"Non-retryable error during insert: {e}")
            raise e
    raise Exception("Failed to insert chunk after maximum retries.")

def migrate_collection(collection_name, source_db, target_db, mode=None, last_processed_id=None, chunk_size=2000):
    logger.info(f"Starting migration of collection: '{collection_name}'...")
    
    # Existing data prompt/checks
    # Skip prompt if we are resuming in the middle of a collection
    if not last_processed_id:
        prompt_existing_data(collection_name, target_db, mode)
    
    total_docs = source_db[collection_name].count_documents({})
    logger.info(f"Total documents to migrate in '{collection_name}': {total_docs:,}")
    
    if total_docs == 0:
        logger.info(f"Collection '{collection_name}' is empty. Skipping copy.")
        preserve_indexes(collection_name, source_db, target_db)
        return True

    # Construct query if resuming
    query = {}
    if last_processed_id:
        logger.info(f"Resuming copy of '{collection_name}' from last processed _id: {last_processed_id}")
        query = {"_id": {"$gt": last_processed_id}}
        
    cursor = source_db[collection_name].find(query).sort("_id", 1)
    
    # Thread pool configuration
    num_threads = 6
    queue = Queue(maxsize=12)
    progress_lock = Lock()
    stats = {
        "processed": 0,
        "error": None,
        "last_id": None
    }
    
    # Calculate offset for progress display
    if last_processed_id:
        stats["processed"] = source_db[collection_name].count_documents({"_id": {"$lte": last_processed_id}})
        logger.info(f"Already migrated {stats['processed']:,} / {total_docs:,} documents.")
        
    start_time = time.time()
    
    # Worker target function
    def worker():
        while True:
            chunk_data = queue.get()
            if chunk_data is None:
                queue.task_done()
                break
                
            chunk, last_id_in_chunk = chunk_data
            
            try:
                if stats["error"] is not None:
                    # Skip if there's already an error
                    queue.task_done()
                    continue
                    
                insert_many_with_retry(target_db[collection_name], chunk)
                
                with progress_lock:
                    stats["processed"] += len(chunk)
                    stats["last_id"] = last_id_in_chunk
                    
                    # Progress reporting
                    elapsed = time.time() - start_time
                    docs_per_sec = stats["processed"] / elapsed if elapsed > 0 else 0
                    remaining_docs = total_docs - stats["processed"]
                    eta = remaining_docs / docs_per_sec if docs_per_sec > 0 else 0
                    
                    logger.info(
                        f"Collection '{collection_name}': Copied {stats['processed']:,}/{total_docs:,} "
                        f"({(stats['processed']/total_docs)*100:.1f}%) | "
                        f"Speed: {docs_per_sec:.1f} docs/sec | "
                        f"Elapsed: {elapsed:.1f}s | ETA: {eta:.1f}s"
                    )
                    
                    # Update progress file
                    prog = load_progress()
                    save_progress(prog["completed_collections"], collection_name, stats["last_id"])
            except Exception as e:
                logger.error(f"Error in worker thread: {e}")
                with progress_lock:
                    stats["error"] = e
            finally:
                queue.task_done()
                
    # Start worker threads
    threads = []
    for _ in range(num_threads):
        t = Thread(target=worker)
        t.start()
        threads.append(t)
        
    # Producer loop
    chunk = []
    for doc in cursor:
        if stats["error"] is not None:
            break
            
        chunk.append(doc)
        if len(chunk) >= chunk_size:
            queue.put((chunk, chunk[-1]["_id"]))
            chunk = []
            
    if chunk and stats["error"] is None:
        queue.put((chunk, chunk[-1]["_id"]))
        
    # Signal workers to exit
    for _ in range(num_threads):
        queue.put(None)
        
    # Wait for queue to empty and threads to finish
    queue.join()
    for t in threads:
        t.join()
        
    if stats["error"] is not None:
        logger.error(f"Migration of collection '{collection_name}' failed with error: {stats['error']}")
        return False
        
    elapsed = time.time() - start_time
    logger.info(f"Finished copying '{collection_name}': {stats['processed']:,} documents in {elapsed:.1f}s.")
    
    # Copy indexes
    preserve_indexes(collection_name, source_db, target_db)
    
    # Verify migration
    return verify_data(collection_name, source_db, target_db)

def main():
    parser = argparse.ArgumentParser(description="Migrate local MongoDB to MongoDB Atlas cluster.")
    parser.add_argument("--mode", type=str, choices=["merge", "overwrite", "cancel"], default=None, 
                        help="Action when existing destination data is detected (merge, overwrite, or cancel)")
    args = parser.parse_args()

    # Load environment variables
    env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    load_dotenv(dotenv_path=env_path)

    local_uri = "mongodb://127.0.0.1:27017"
    atlas_uri = os.getenv("MONGODB_URI")
    db_name = os.getenv("MONGODB_DB_NAME", "intellihire")

    if not atlas_uri:
        logger.error("MONGODB_URI is not set in backend/.env!")
        sys.exit(1)

    if "<db_password>" in atlas_uri:
        logger.error("MONGODB_URI still contains '<db_password>' placeholder! Please update the password first.")
        sys.exit(1)

    logger.info("Connecting to source database (local)...")
    source_client = MongoClient(local_uri)
    source_db = source_client[db_name]

    logger.info("Connecting to destination database (Atlas)...")
    try:
        target_client = MongoClient(atlas_uri)
        target_db = target_client[db_name]
        # Force a connection check
        target_client.server_info()
        logger.info("Successfully connected to destination MongoDB Atlas!")
    except Exception as e:
        logger.error(f"Failed to connect to MongoDB Atlas: {e}")
        sys.exit(1)

    # Load progress
    progress = load_progress()
    completed_collections = progress.get("completed_collections", [])
    current_coll = progress.get("current_collection")
    last_id = progress.get("last_processed_id")

    # Get local collections dynamically
    all_collections = source_db.list_collection_names()
    # Filter out system collections
    all_collections = [c for c in all_collections if not c.startswith("system.")]
    logger.info(f"Discovered {len(all_collections)} collections locally: {all_collections}")

    # Order collections so that candidates (largest) is processed last
    all_collections.sort()

    overall_success = True

    for coll in all_collections:
        if coll in completed_collections:
            logger.info(f"Collection '{coll}' already marked as completed. Skipping.")
            continue
            
        # Check if we are resuming this specific collection
        resume_id = None
        if coll == current_coll and last_id:
            resume_id = last_id
            
        success = migrate_collection(coll, source_db, target_db, mode=args.mode, last_processed_id=resume_id)
        if success:
            if coll not in completed_collections:
                completed_collections.append(coll)
            save_progress(completed_collections, None, None)
            logger.info(f"Successfully completed migration of collection: '{coll}'")
        else:
            logger.error(f"Migration failed or count mismatch for collection: '{coll}'")
            overall_success = False
            break

    if overall_success:
        logger.info("All collections migrated successfully!")
        clear_progress()
        sys.exit(0)
    else:
        logger.error("Migration finished with errors. Please check logs and run the script again to resume.")
        sys.exit(1)

if __name__ == "__main__":
    main()
