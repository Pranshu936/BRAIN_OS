from openai import OpenAI
from app.core.config import settings

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=settings.OPEN_ROUTRE_KEY,
)

# 384-dimensional dense vector space
MODEL_NAME = "sentence-transformers/all-minilm-l6-v2"

def get_embedding_model(input_text: str):
    response = client.embeddings.create(
        input=[input_text],
        model=MODEL_NAME
    )
    return response.data[0].embedding