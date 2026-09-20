import numpy as np
from openai import OpenAI
from app.core.config import settings

MODEL_NAME = "sentence-transformers/all-minilm-l6-v2"

def _get_client():
    if not settings.OPEN_ROUTRE_KEY:
        raise ValueError("OPEN_ROUTRE_KEY is not configured in the environment variables.")
    return OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=settings.OPEN_ROUTRE_KEY,
    )

def embed(text: str) -> list[float]:
    client = _get_client()
    response = client.embeddings.create(
        input=[text],
        model=MODEL_NAME
    )
    return response.data[0].embedding

def batch_embed(texts: list[str]) -> np.ndarray:
    """Return embeddings as a numpy array (N x dim) for efficient similarity ops."""
    if not texts:
        return np.array([])
        
    client = _get_client()
    response = client.embeddings.create(
        input=texts,
        model=MODEL_NAME
    )
    
    embeddings = [item.embedding for item in sorted(response.data, key=lambda x: x.index)]
    return np.array(embeddings)

def cosine_similarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    """Cosine similarity between two 1-D vectors."""
    norm_a = np.linalg.norm(vec_a)
    norm_b = np.linalg.norm(vec_b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(vec_a, vec_b) / (norm_a * norm_b))
