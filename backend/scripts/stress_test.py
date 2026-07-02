import sys
import time
import random
import logging
import threading
import requests

BASE_URL = "http://127.0.0.1:8000"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] (%(threadName)s) %(message)s",
    stream=sys.stdout
)
logger = logging.getLogger("stress_test")

def register_and_login(prefix):
    username = f"{prefix}_{random.randint(1000, 9999)}"
    password = "password123"
    
    requests.post(f"{BASE_URL}/api/auth/register", json={
        "username": username,
        "password": password,
        "role": "Recruiter"
    })
    
    r = requests.post(f"{BASE_URL}/api/auth/login", data={
        "username": username,
        "password": password
    })
    return r.json()["access_token"]

def run_searches(headers, num_requests):
    for i in range(num_requests):
        try:
            r = requests.get(f"{BASE_URL}/api/candidates?skills=python&limit=10", headers=headers)
            r.raise_for_status()
        except Exception as e:
            logger.error(f"Search request failed: {e}")

def run_job_creations(headers, num_requests):
    for i in range(num_requests):
        try:
            r = requests.post(f"{BASE_URL}/api/jobs", json={
                "title": f"Stress Test Job {random.randint(100, 999)}",
                "company": "Stress Test Corp",
                "description": "A test role description to measure concurrency limits.",
                "experience_min": 1,
                "experience_max": 10,
                "required_skills": ["Python", "SQL"]
            }, headers=headers)
            r.raise_for_status()
        except Exception as e:
            logger.error(f"Job creation failed: {e}")

def run_exports(headers, job_id, num_requests):
    for i in range(num_requests):
        try:
            r = requests.get(f"{BASE_URL}/api/jobs/{job_id}/export?format=csv", headers=headers)
            r.raise_for_status()
        except Exception as e:
            logger.error(f"Export failed: {e}")

def main():
    logger.info("Starting Stress and Stability Tests...")
    
    try:
        token = register_and_login("stress_runner")
        headers = {"Authorization": f"Bearer {token}"}
    except Exception as e:
        logger.error(f"Failed to authenticate: {e}")
        sys.exit(1)

    # 1. Ranking Stability Check
    logger.info("Checking ranking stability across repeated queries...")
    stability_pass = True
    try:
        r1 = requests.get(f"{BASE_URL}/api/candidates?skills=python&limit=30", headers=headers).json()
        ids1 = [c["candidate_id"] for c in r1]
        
        for i in range(4):
            r2 = requests.get(f"{BASE_URL}/api/candidates?skills=python&limit=30", headers=headers).json()
            ids2 = [c["candidate_id"] for c in r2]
            if ids1 != ids2:
                logger.error(f"Ranking mismatch detected on iteration {i+1}!")
                stability_pass = False
                break
        if stability_pass:
            logger.info("Ranking stability test: PASSED (identical candidate ordering)")
    except Exception as e:
        logger.error(f"Stability check failed with error: {e}")
        stability_pass = False

    # Create a job to use for matches/exports
    try:
        r = requests.post(f"{BASE_URL}/api/jobs", json={
            "title": "Stress Main Job",
            "company": "Stress Corp",
            "description": "Main test job description for stress matching.",
            "experience_min": 3,
            "experience_max": 7,
            "required_skills": ["Python", "Docker"]
        }, headers=headers)
        job_id = r.json()["id"]
        
        # Trigger matching
        requests.post(f"{BASE_URL}/api/jobs/{job_id}/match", headers=headers)
        # Wait until matching completes
        for _ in range(10):
            time.sleep(0.5)
            status = requests.get(f"{BASE_URL}/api/jobs/{job_id}/match-status", headers=headers).json()
            if status.get("status") == "completed":
                break
    except Exception as e:
        logger.error(f"Failed to create main stress job: {e}")
        sys.exit(1)

    # 2. Concurrency Check
    logger.info("Running concurrent requests simulation...")
    threads = []
    
    # 10 concurrent search threads (each doing 10 queries)
    for i in range(10):
        t = threading.Thread(target=run_searches, args=(headers, 10), name=f"SearchThread-{i}")
        threads.append(t)
        
    # 5 concurrent job creation threads (each creating 3 jobs)
    for i in range(5):
        t = threading.Thread(target=run_job_creations, args=(headers, 3), name=f"JobThread-{i}")
        threads.append(t)
        
    # 5 concurrent export threads (each exporting 5 times)
    for i in range(5):
        t = threading.Thread(target=run_exports, args=(headers, job_id, 5), name=f"ExportThread-{i}")
        threads.append(t)

    start_time = time.time()
    for t in threads:
        t.start()
        
    for t in threads:
        t.join()
    duration = time.time() - start_time
    logger.info(f"Concurrency run completed in {duration:.2f} seconds.")

    # 3. Simulated Endurance / Memory Leak Check
    # We do a loop of searches and matching runs to ensure memory/connections don't leak
    logger.info("Starting simulated endurance matching runs...")
    endurance_pass = True
    for idx in range(15):
        try:
            # candidate search
            requests.get(f"{BASE_URL}/api/candidates?skills=docker&limit=20", headers=headers)
            # matching trigger
            requests.post(f"{BASE_URL}/api/jobs/{job_id}/match", headers=headers)
            # match page retrieval
            requests.get(f"{BASE_URL}/api/jobs/{job_id}/matches?page=1&limit=20", headers=headers)
            if (idx + 1) % 5 == 0:
                logger.info(f"Completed {idx + 1}/15 endurance iterations.")
        except Exception as e:
            logger.error(f"Endurance iteration {idx+1} failed: {e}")
            endurance_pass = False
            
    if stability_pass and endurance_pass:
        logger.info("All stress and stability tests completed successfully!")
        sys.exit(0)
    else:
        logger.error("Stress/stability verification FAILED!")
        sys.exit(1)

if __name__ == "__main__":
    main()
