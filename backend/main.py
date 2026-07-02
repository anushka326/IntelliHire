import os
import sys
import logging
import time

# Add root folder to python path so we can import modules correctly
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# pyrefly: ignore [missing-import]
from fastapi import FastAPI, Request, Response
# pyrefly: ignore [missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

# Load env variables
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

# Setup routers
from backend.api.routes import router

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("main")

app = FastAPI(
    title="IntelliHire",
    description="AI-Powered Hiring Intelligence Platform - Back-End API",
    version="1.0.0"
)

# CORS Middleware Configurations
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict to actual frontend domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Custom Middleware for Rate Limiting & Response Headers
# Implements basic rate limiting protection for production servers
IP_REQUESTS = {}
RATE_LIMIT_MAX = 100 # Maximum requests per minute per IP
RATE_LIMIT_WINDOW = 60 # seconds

@app.middleware("http")
async def rate_limiting_middleware(request: Request, call_next):
    client_ip = request.client.host
    current_time = time.time()
    
    # Clean old requests
    IP_REQUESTS[client_ip] = [t for t in IP_REQUESTS.get(client_ip, []) if current_time - t < RATE_LIMIT_WINDOW]
    
    if len(IP_REQUESTS[client_ip]) >= RATE_LIMIT_MAX:
        logger.warning(f"Rate limit exceeded for IP: {client_ip}")
        return Response(
            content="Rate limit exceeded. Maximum 100 requests per minute.", 
            status_code=429
        )
        
    IP_REQUESTS[client_ip].append(current_time)
    
    # Process request
    start_time = time.time()
    response = await call_next(request)
    process_time = (time.time() - start_time) * 1000
    logger.info(f"PROFILE: {request.method} {request.url.path} took {process_time:.2f}ms")
    
    # Append custom security & latency headers
    response.headers["X-Process-Time-Ms"] = f"{process_time:.2f}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    return response

# Mount routes
app.include_router(router)

@app.on_event("startup")
def startup_event():
    logger.info("Pre-warming sentence-transformers model...")
    from backend.services.embedding_service import EmbeddingService
    # This loads the model on CPU immediately
    EmbeddingService.get_model()
    logger.info("Sentence-transformers model loaded and ready!")

    logger.info("Pre-loading FAISS index and candidate mappings...")
    from backend.services.faiss_service import FAISSService
    FAISSService.load_index()
    logger.info("FAISS index loaded and ready!")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "IntelliHire API",
        "documentation": "/docs"
    }

if __name__ == "__main__":
    # pyrefly: ignore [missing-import]
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    logger.info(f"Starting server on port {port}...")
    uvicorn.run("backend.main:app", host="0.0.0.0", port=port, reload=True)
