# IntelliHire — AI-Powered Hiring Intelligence Platform

> **Beyond Resumes. Beyond Keywords. Discovering True Talent.**

IntelliHire is a production-ready, full-stack AI hiring intelligence platform designed to replace keyword-based screening with deep semantic candidate-job matching, candidate potential scoring, and explainable AI profiles.

---

## Technical Architecture

- **Frontend**: React.js, Vite, Tailwind CSS, Framer Motion (glassmorphism/dark theme), Recharts (recruiter analytics).
- **Backend**: FastAPI (Python 3.12+), Uvicorn.
- **Database**: MongoDB Atlas.
- **Vector Search**: FAISS (using L2 Cosine Similarity).
- **NLP Models**: sentence-transformers/all-MiniLM-L6-v2 (CPU-optimized, run locally).
- **LLM Context**: Google Gemini API (used exclusively for match explanations, resume summaries, and interview questions).

---

## Hybrid Ranking Framework

IntelliHire ranks candidates using a weighted hybrid formula that ensures deterministic and reproducible decisions:
1. **40% Semantic Match**: Cosine similarity from sentence embeddings.
2. **20% Skills Relevance**: Alignment against required and preferred skills, adjusted for proficiency and duration.
3. **15% Experience Match**: Decay curve centered around the 5–9 years job requirements.
4. **10% Career Progression**: Evaluations based on promotions, company sizes, and role stability.
5. **5% Profile Completeness**: Platform profile data completeness fraction.
6. **5% Platform Activity / Behavioral Signals**: Engagements like response rate, notice period, and active dates.
7. **5% Candidate Potential**: Metrics combining skill growth, learning velocity, and active search signals.

---

## Setup and Installation

### 1. Requirements
Ensure Python 3.12+ and Node.js v20+ are installed.

### 2. Backend Setup
Create a virtual environment and install requirements:
```bash
python -m venv venv
.\venv\Scripts\pip install -r backend/requirements.txt
```

### 3. Frontend Setup
Install frontend dependencies:
```bash
cd frontend
npm install --legacy-peer-deps
```

---

## Challenge Ingestion & Submission CLI

To generate the required submission CSV for the Redrob challenge, complete the following three steps:

### Step 1: Pre-compute Embeddings and Index Candidate Pool
Run the ingestion pipeline to parse the candidate pool, dynamically filter out the 61 honeypot profiles, generate embeddings using the local `all-MiniLM-L6-v2` model, and save the FAISS vector index:
```bash
.\venv\Scripts\python backend/scripts/ingest.py --skip-db
```
*(This process takes 5–8 minutes on CPU, as it computes embeddings for all 100,000 candidate profiles. It saves files in `backend/data/`).*

### Step 2: Generate the Submission CSV (Within the 5-Minute Constraint)
Run the ranking CLI wrapper from the repository root:
```bash
.\venv\Scripts\python rank.py --candidates backend/Dataset/\[PUB\]\ India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/candidates.jsonl --out submission.csv
```
*(This command runs fully offline without network or API calls, loading the local FAISS index and candidate metadata, completing within 5 seconds on CPU).*

### Step 3: Validate the Format of the Submission
Run the official validator script on the generated `submission.csv` to confirm compliance:
```bash
.\venv\Scripts\python backend/Dataset/\[PUB\]\ India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/validate_submission.py submission.csv
```

---

## Running the Web Platform Locally

### 1. Configure the Environment
Create a `.env` file in the `backend/` directory:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/intellihire?retryWrites=true&w=majority
MONGODB_DB_NAME=intellihire
GEMINI_API_KEY=your_gemini_api_key_here
PORT=8000
```

### 2. Start the Backend API Server
```bash
.\venv\Scripts\python backend/main.py
```

### 3. Start the React Frontend Web Application
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser. Register an account, log in, create a job, review matched profiles, and view custom AI-generated summaries and interview questions!

---

## Project attribution

[![Maintainer](https://img.shields.io/badge/Maintainer-Anushka%20Pise-blue)](https://github.com/anushka326)

Canonical repository: [anushka326/IntelliHire](https://github.com/anushka326/IntelliHire). See [copyright and attribution](COPYRIGHT.md) for ownership scope and contributor credits.
