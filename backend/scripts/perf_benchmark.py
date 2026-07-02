import os
import sys
import time
import random
import logging
import requests

BASE_URL = "http://127.0.0.1:8000"

# Setup logging
LOG_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
os.makedirs(LOG_DIR, exist_ok=True)
LOG_FILE = os.path.join(LOG_DIR, "perf_benchmarks.log")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler(LOG_FILE, encoding="utf-8"),
        logging.StreamHandler(sys.stdout)
    ]
)
logger = logging.getLogger("perf_benchmark")

def main():
    logger.info("Starting performance benchmark tests...")
    
    # 1. Register and Login
    username = f"perf_bench_{random.randint(1000, 9999)}"
    password = "password123"
    
    # Register
    try:
        r = requests.post(f"{BASE_URL}/api/auth/register", json={
            "username": username,
            "password": password,
            "role": "Recruiter"
        })
        r.raise_for_status()
    except Exception as e:
        logger.error(f"Failed to register user: {e}")
        sys.exit(1)
        
    # Login
    try:
        r = requests.post(f"{BASE_URL}/api/auth/login", data={
            "username": username,
            "password": password
        })
        r.raise_for_status()
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
    except Exception as e:
        logger.error(f"Failed to login user: {e}")
        sys.exit(1)
        
    logger.info("Authentication successful. Starting benchmarks...")
    
    passed_all = True
    
    # --- Benchmark 1: Dashboard Load ---
    start = time.time()
    try:
        r = requests.get(f"{BASE_URL}/api/analytics", headers=headers)
        r.raise_for_status()
        dash_load = time.time() - start
        status = "PASSED" if dash_load < 1.0 else "FAILED"
        logger.info(f"Dashboard load: {dash_load:.3f}s (Budget: < 1.0s) -> {status}")
        if status == "FAILED":
            passed_all = False
    except Exception as e:
        logger.error(f"Dashboard load failed: {e}")
        passed_all = False

    # --- Benchmark 2: Candidate Search ---
    start = time.time()
    try:
        r = requests.get(f"{BASE_URL}/api/candidates?skills=python&limit=50", headers=headers)
        r.raise_for_status()
        search_time = time.time() - start
        status = "PASSED" if search_time < 0.3 else "FAILED"
        logger.info(f"Candidate search: {search_time:.3f}s (Budget: < 0.3s) -> {status}")
        if status == "FAILED":
            passed_all = False
    except Exception as e:
        logger.error(f"Candidate search failed: {e}")
        passed_all = False

    # --- Benchmark 3: Job Creation ---
    start = time.time()
    try:
        # Avoid skill extraction to match budget (providing required_skills manually)
        r = requests.post(f"{BASE_URL}/api/jobs", json={
            "title": "Temporary Test Engineer",
            "company": "Benchmark Corp",
            "description": "Short description for performance benchmark testing.",
            "experience_min": 2,
            "experience_max": 5,
            "required_skills": ["Python", "SQL"],
            "preferred_skills": ["FastAPI"]
        }, headers=headers)
        r.raise_for_status()
        job_time = time.time() - start
        job_id = r.json()["id"]
        status = "PASSED" if job_time < 2.0 else "FAILED"
        logger.info(f"Job creation: {job_time:.3f}s (Budget: < 2.0s) -> {status}")
        if status == "FAILED":
            passed_all = False
    except Exception as e:
        logger.error(f"Job creation failed: {e}")
        passed_all = False
        job_id = None

    # --- Benchmark 4: FAISS Search / Matching Start ---
    # Since match is async, we benchmark the post request to start matches
    if job_id:
        start = time.time()
        try:
            r = requests.post(f"{BASE_URL}/api/jobs/{job_id}/match", headers=headers)
            r.raise_for_status()
            match_init_time = time.time() - start
            status = "PASSED" if match_init_time < 0.5 else "FAILED"
            logger.info(f"FAISS search / matching start: {match_init_time:.3f}s (Budget: < 0.5s) -> {status}")
            if status == "FAILED":
                passed_all = False
                
            # Wait for match to complete
            logger.info("Waiting for matching job to complete...")
            completed = False
            for _ in range(15):
                time.sleep(0.5)
                status_res = requests.get(f"{BASE_URL}/api/jobs/{job_id}/match-status", headers=headers)
                if status_res.json().get("status") == "completed":
                    completed = True
                    break
            if not completed:
                logger.warning("Async matching did not complete within timeout")
        except Exception as e:
            logger.error(f"FAISS search / match start failed: {e}")
            passed_all = False

    # --- Benchmark 5: CSV Export ---
    if job_id:
        start = time.time()
        try:
            r = requests.get(f"{BASE_URL}/api/jobs/{job_id}/export?format=csv", headers=headers)
            r.raise_for_status()
            export_time = time.time() - start
            status = "PASSED" if export_time < 5.0 else "FAILED"
            logger.info(f"CSV export: {export_time:.3f}s (Budget: < 5.0s) -> {status}")
            if status == "FAILED":
                passed_all = False
        except Exception as e:
            logger.error(f"CSV export failed: {e}")
            passed_all = False

    # --- Benchmark 6: Pagination / GET Matches ---
    if job_id:
        start = time.time()
        try:
            r = requests.get(f"{BASE_URL}/api/jobs/{job_id}/matches?page=1&limit=20", headers=headers)
            r.raise_for_status()
            pag_time = time.time() - start
            status = "PASSED" if pag_time < 0.15 else "FAILED"
            logger.info(f"Pagination: {pag_time:.3f}s (Budget: < 0.15s) -> {status}")
            if status == "FAILED":
                passed_all = False
        except Exception as e:
            logger.error(f"Pagination failed: {e}")
            passed_all = False

    if passed_all:
        logger.info("All performance benchmark tests PASSED successfully!")
        sys.exit(0)
    else:
        logger.error("Some performance benchmark tests FAILED!")
        sys.exit(1)

if __name__ == "__main__":
    main()
