from openai import OpenAI
from app.core.config import settings

# 384-dimensional dense vector space
MODEL_NAME = "sentence-transformers/all-minilm-l6-v2"

def get_client():
    """Initialize OpenAI client lazily with proper error handling."""
    if not settings.OPEN_ROUTRE_KEY:
        raise ValueError(
            "OPEN_ROUTRE_KEY is not configured in the environment variables. "
            "Please add OPEN_ROUTRE_KEY to your .env file with a valid OpenRouter API key."
        )
    return OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=settings.OPEN_ROUTRE_KEY,
    )

def get_embedding_model(input_text: str):
    """Get embedding for the input text using OpenRouter."""
    client = get_client()
    response = client.embeddings.create(
        input=[input_text],
        model=MODEL_NAME
    )
    return response.data[0].embedding