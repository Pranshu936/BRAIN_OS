from openai import OpenAI
from app.core.config import settings

client = OpenAI(
    base_url="https://integrate.api.nvidia.com/v1",
    api_key=settings.NVIDIA_API_KEY
)

MODEL_NAME = "nvidia/nv-embed-v1"

def get_embedding_model(input_text: str):
    """
    Generate embeddings using NVIDIA NIM API.
    Returns a list of floats.
    """
    if not settings.NVIDIA_API_KEY:
        raise ValueError("NVIDIA_API_KEY is not set in the environment variables.")
        
    response = client.embeddings.create(
        input=[input_text],
        model=MODEL_NAME,
        encoding_format="float",
        extra_body={"input_type": "passage", "truncate": "NONE"}
    )
    
    return response.data[0].embedding