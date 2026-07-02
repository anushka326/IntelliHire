import os
import sys
import json
import csv
import gzip
import argparse
import logging
from datetime import datetime

# Add root folder to python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from backend.services.honeypot_filter import HoneypotFilter
from backend.services.potential_score_engine import PotentialScoreEngine
from backend.services.ranking_engine import RankingEngine
from backend.services.reasoning_generator import ReasoningGenerator
from backend.services.embedding_service import EmbeddingService
from backend.services.faiss_service import FAISSService

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("rank_script")

# Fallback Job Description data for Senior AI Engineer
FALLBACK_JOB = {
    "title": "Senior AI Engineer — Founding Team",
    "company": "Redrob AI",
    "description": (
        "We are looking for a Senior AI Engineer to own the intelligence layer of Redrob's product. "
        "Requires production experience with embeddings-based retrieval systems (sentence-transformers, FAISS, vector databases) "
        "and designing evaluation frameworks (NDCG, MRR, MAP). Prefers learning-to-rank, XGBoost, and LLM fine-tuning."
    ),
    "experience_min": 5,
    "experience_max": 9,
    "required_skills": ["Python", "Embeddings", "Retrieval", "Ranking", "FAISS", "Vector Search", "NDCG", "MRR", "MAP", "NLP"],
    "preferred_skills": ["Fine-tuning", "LoRA", "XGBoost", "Learning-to-rank"]
}

def parse_docx_job_description():
    """
    Attempts to read job requirements dynamically from job_description.docx in the challenge bundle.
    """
    possible_paths = [
        r"backend\Dataset\[PUB] India_runs_data_and_ai_challenge\India_runs_data_and_ai_challenge\job_description.docx",
        r"backend/Dataset/[PUB] India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/job_description.docx",
        r"job_description.docx"
    ]
    
    for p in possible_paths:
        full_path = os.path.abspath(p)
        if os.path.exists(full_path):
            try:
                # pyrefly: ignore [missing-import]
                import docx
                doc = docx.Document(full_path)
                text = "\n".join([p.text for p in doc.paragraphs if p.text])
                logger.info(f"Loaded job description dynamically from: {full_path}")
                
                # Dynamic extraction of title and requirements
                job = FALLBACK_JOB.copy()
                job["description"] = text
                
                # Check for experience keywords
                if "5–9" in text or "5-9" in text:
                    job["experience_min"] = 5
                    job["experience_max"] = 9
                return job
            except Exception as e:
                logger.warning(f"Failed to parse docx dynamically: {e}")
                
    logger.info("Using pre-parsed fallback job description data.")
    return FALLBACK_JOB

def main():
    parser = argparse.ArgumentParser(description="Rank candidates for the Redrob AI challenge.")
    parser.add_argument("--candidates", type=str, required=True, help="Path to candidates.jsonl or candidates.jsonl.gz")
    parser.add_argument("--out", type=str, required=True, help="Path to write the submission CSV file")
    args = parser.parse_args()

    start_time = datetime.now()
    logger.info(f"Loading candidates from: {args.candidates}")

    # Load job description
    job = parse_docx_job_description()

    # Load candidates list (support .gz files)
    candidates = []
    open_func = gzip.open if args.candidates.endswith(".gz") else open
    mode = "rt" if args.candidates.endswith(".gz") else "r"
    
    try:
        with open_func(args.candidates, mode, encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    candidates.append(json.loads(line))
    except Exception as e:
        logger.error(f"Failed to read candidates file: {e}")
        sys.exit(1)
        
    logger.info(f"Loaded {len(candidates)} candidates.")

    # Generate job embedding
    job_text = EmbeddingService.generate_job_text(job)
    job_embedding = EmbeddingService.get_embedding(job_text)

    # Check if we should use the precomputed FAISS index or compute on-the-fly (for small samples)
    use_precomputed_index = False
    
    # We only use precomputed FAISS index if the input candidates matches our full 100k pool size.
    # Otherwise, for sandbox validation (which uses a small sample), we compute on-the-fly.
    if len(candidates) > 5000:
        if FAISSService.load_index():
            logger.info("Using precomputed FAISS vector index for semantic match scoring.")
            use_precomputed_index = True
        else:
            logger.warning("Precomputed FAISS index not found. Generating embeddings dynamically (may take several minutes).")

    scored_candidates = []

    if use_precomputed_index:
        # Load mappings of candidate ID -> index position in FAISS
        # Precomputed index search
        search_results = FAISSService.search(job_embedding, top_k=len(candidates))
        semantic_scores = {cid: score for cid, score in search_results}

        for c in candidates:
            cid = c["candidate_id"]
            sem_score = semantic_scores.get(cid, 0.0)
            
            # Apply hybrid ranking formula
            eval_res = RankingEngine.evaluate_candidate(c, job, sem_score)
            
            # Filter out honeypots dynamically
            if not eval_res.get("is_honeypot", False):
                scored_candidates.append(eval_res)
    else:
        # On-the-fly embedding generation and similarity calculation
        logger.info("Computing embeddings on-the-fly...")
        candidate_texts = [EmbeddingService.generate_candidate_text(c) for c in candidates]
        
        # Generate embeddings in chunks to avoid memory overhead of tokenizing 100k texts at once
        embeddings = []
        chunk_size = 5000
        total_texts = len(candidate_texts)
        for i in range(0, total_texts, chunk_size):
            chunk_texts = candidate_texts[i : i + chunk_size]
            logger.info(f"Encoding chunk {i//chunk_size + 1}/{(total_texts - 1)//chunk_size + 1} ({len(chunk_texts)} profiles)...")
            chunk_embs = EmbeddingService.get_embeddings(chunk_texts)
            embeddings.extend(chunk_embs)
        
        # Calculate Cosine Similarities
        job_emb_np = EmbeddingService.get_embedding(job_text)
        job_norm_val = sum(x**2 for x in job_emb_np)**0.5
        job_norm = [x / job_norm_val for x in job_emb_np]

        for c, emb in zip(candidates, embeddings):
            # Cosine similarity
            emb_norm = [x / (sum(y**2 for y in emb)**0.5) for x in emb]
            sem_score = sum(x*y for x, y in zip(job_norm, emb_norm))

            # Apply hybrid ranking formula
            eval_res = RankingEngine.evaluate_candidate(c, job, sem_score)
            
            # Filter out honeypots dynamically
            if not eval_res.get("is_honeypot", False):
                scored_candidates.append(eval_res)

    # Sort scored candidates: match_score descending, and candidate_id ascending for ties (breaking ties deterministically)
    # This matches the tie-break requirement exactly!
    scored_candidates.sort(key=lambda x: (-x["match_score"], x["candidate_id"]))

    logger.info(f"Filtered out honeypots. Valid candidates remaining: {len(scored_candidates)}")

    # Slice to top 100
    top_100 = scored_candidates[:100]

    # Write submission CSV
    logger.info(f"Writing top 100 candidates to: {args.out}")
    try:
        with open(args.out, "w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f)
            # Header
            writer.writerow(["candidate_id", "rank", "score", "reasoning"])
            
            for idx, c_res in enumerate(top_100):
                rank = idx + 1
                cid = c_res["candidate_id"]
                score = c_res["match_score"]
                
                # Fetch full candidate profile for reasoning generation
                full_c = next(x for x in candidates if x["candidate_id"] == cid)
                
                # Generate reasoning offline
                reasoning = ReasoningGenerator.generate_reasoning(full_c, rank, score, job.get("title"))
                
                writer.writerow([cid, rank, score, reasoning])
                
        logger.info("Successfully wrote submission CSV file.")
    except Exception as e:
        logger.error(f"Failed to write CSV file: {e}")
        sys.exit(1)

    total_time = (datetime.now() - start_time).total_seconds()
    logger.info(f"Ranking script completed successfully in {total_time:.2f}s!")

if __name__ == "__main__":
    main()
ClassObj = main
cls = main
