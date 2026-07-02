import time
import requests
import random

BASE_URL = "http://127.0.0.1:8000"

def run_perf_test():
    print("Starting Performance Tests on 100,000 candidate dataset...")
    
    # 1. Register and Login
    username = f"perf_user_{random.randint(1000, 9999)}"
    password = "password123"
    
    # Register
    reg_start = time.time()
    r = requests.post(f"{BASE_URL}/api/auth/register", json={
        "username": username,
        "password": password,
        "role": "Recruiter"
    })
    reg_dur = time.time() - reg_start
    print(f"User registration: {reg_dur*1000:.1f}ms")
    
    # Login
    login_start = time.time()
    r = requests.post(f"{BASE_URL}/api/auth/login", data={
        "username": username,
        "password": password
    })
    login_dur = time.time() - login_start
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print(f"User login: {login_dur*1000:.1f}ms")
    
    # 2. Get Analytics (Dashboard Load Time)
    # Let's test show_honeypots=False
    ana_start = time.time()
    r = requests.get(f"{BASE_URL}/api/analytics", headers=headers)
    ana_dur = time.time() - ana_start
    print(f"Dashboard analytics (exclude honeypots): {ana_dur*1000:.1f}ms")
    
    # Let's test with admin (requires admin role)
    # We register an Admin
    admin_username = f"admin_{random.randint(1000, 9999)}"
    requests.post(f"{BASE_URL}/api/auth/register", json={
        "username": admin_username,
        "password": password,
        "role": "Admin"
    })
    r = requests.post(f"{BASE_URL}/api/auth/login", data={
        "username": admin_username,
        "password": password
    })
    admin_token = r.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    
    ana_admin_start = time.time()
    r = requests.get(f"{BASE_URL}/api/analytics?show_honeypots=true", headers=admin_headers)
    ana_admin_dur = time.time() - ana_admin_start
    print(f"Dashboard analytics (include honeypots, Admin): {ana_admin_dur*1000:.1f}ms")
    
    # 3. List candidates (Search latency / pagination)
    cand_start = time.time()
    r = requests.get(f"{BASE_URL}/api/candidates?limit=50", headers=headers)
    cand_dur = time.time() - cand_start
    print(f"List candidates (50 profiles): {cand_dur*1000:.1f}ms")
    
    # 4. Job Matching (Average semantic ranking time)
    # We first create a job description
    job_start = time.time()
    r = requests.post(f"{BASE_URL}/api/jobs", json={
        "title": "Senior AI Engineer",
        "company": "Redrob AI",
        "description": "We are looking for a Senior AI Engineer to own the intelligence layer of Redrob's product. Requires production experience with embeddings-based retrieval systems (sentence-transformers, FAISS, vector databases) and designing evaluation frameworks (NDCG, MRR, MAP). Prefers learning-to-rank, XGBoost, and LLM fine-tuning.",
        "experience_min": 5,
        "experience_max": 9,
        "required_skills": ["Python", "Embeddings", "Retrieval", "Ranking", "FAISS", "Vector Search", "NDCG", "MRR", "MAP", "NLP"],
        "preferred_skills": ["Fine-tuning", "LoRA", "XGBoost", "Learning-to-rank"]
    }, headers=headers)
    job_id = r.json()["id"]
    
    # Match candidates
    match_start = time.time()
    r = requests.post(f"{BASE_URL}/api/jobs/{job_id}/match?limit=50", headers=headers)
    match_dur = time.time() - match_start
    print(f"Job Matching (100k Candidates Search & Rank): {match_dur*1000:.1f}ms")
    
    # Match candidates (Admin - show honeypots)
    match_admin_start = time.time()
    r = requests.post(f"{BASE_URL}/api/jobs/{job_id}/match?limit=50&show_honeypots=true", headers=admin_headers)
    match_admin_dur = time.time() - match_admin_start
    print(f"Job Matching (include honeypots, Admin): {match_admin_dur*1000:.1f}ms")
    
    print("\nSummary of Latency Metrics for 100k candidates:")
    print(f"  - Startup / API Ready: Yes")
    print(f"  - Candidate List Latency (50 profiles): {cand_dur*1000:.1f}ms")
    print(f"  - Dashboard Load Time: {ana_dur*1000:.1f}ms")
    print(f"  - Semantic Matching & Hybrid Ranking Time: {match_dur*1000:.1f}ms")

if __name__ == "__main__":
    run_perf_test()
