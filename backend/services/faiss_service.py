import os
import json
import logging
# pyrefly: ignore [missing-import]
import numpy as np
# pyrefly: ignore [missing-import]
import faiss

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("faiss_service")

class FAISSService:
    _index = None
    _candidate_ids = []

    # Paths for saving precomputed index and ID mapping
    DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
    INDEX_PATH = os.path.join(DATA_DIR, "candidates.index")
    MAPPING_PATH = os.path.join(DATA_DIR, "candidate_ids.json")

    @classmethod
    def initialize(cls):
        """
        Creates the data directory if it doesn't exist.
        """
        if not os.path.exists(cls.DATA_DIR):
            os.makedirs(cls.DATA_DIR)

    @classmethod
    def build_index(cls, candidate_ids, embeddings):
        """
        Builds a FAISS IndexFlatIP (Inner Product) index for Cosine Similarity.
        Normalizes embeddings to unit length first.
        """
        cls.initialize()
        logger.info(f"Building FAISS index with {len(candidate_ids)} candidates...")
        
        # Convert embeddings to numpy array
        emb_np = np.array(embeddings, dtype=np.float32)
        
        # L2 normalize embeddings for Cosine Similarity (Inner Product of normalized vectors)
        faiss.normalize_L2(emb_np)
        
        # Create Inner Product index (dimension = 384 for all-MiniLM-L6-v2)
        dimension = emb_np.shape[1]
        index = faiss.IndexFlatIP(dimension)
        index.add(emb_np)
        
        # Save index locally
        faiss.write_index(index, cls.INDEX_PATH)
        
        # Save candidate ID mapping
        with open(cls.MAPPING_PATH, "w", encoding="utf-8") as f:
            json.dump(candidate_ids, f)
            
        cls._index = index
        cls._candidate_ids = candidate_ids
        logger.info("FAISS index built and saved successfully!")

    @classmethod
    def load_index(cls):
        """
        Loads the precomputed FAISS index and candidate ID mapping from disk.
        """
        if cls._index is not None and cls._candidate_ids:
            return True

        if not os.path.exists(cls.INDEX_PATH) or not os.path.exists(cls.MAPPING_PATH):
            logger.warning("FAISS index or mapping file not found. Precomputation required.")
            return False

        try:
            logger.info("Loading FAISS index and candidate mappings...")
            cls._index = faiss.read_index(cls.INDEX_PATH)
            with open(cls.MAPPING_PATH, "r", encoding="utf-8") as f:
                cls._candidate_ids = json.load(f)
            logger.info(f"FAISS index loaded successfully with {len(cls._candidate_ids)} candidates.")
            return True
        except Exception as e:
            logger.error(f"Error loading FAISS index: {e}")
            return False

    @classmethod
    def search(cls, query_embedding, top_k=100):
        """
        Searches the FAISS index for the top_k candidates closest to the query_embedding.
        Returns a list of tuples: (candidate_id, cosine_similarity_score)
        """
        if not cls.load_index():
            raise ValueError("FAISS index is not loaded. Build or ingest data first.")
            
        query_np = np.array([query_embedding], dtype=np.float32)
        
        # L2 normalize the query vector
        faiss.normalize_L2(query_np)
        
        # Search index
        scores, indices = cls._index.search(query_np, top_k)
        
        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx != -1 and idx < len(cls._candidate_ids):
                results.append((cls._candidate_ids[idx], float(score)))
                
        return results
