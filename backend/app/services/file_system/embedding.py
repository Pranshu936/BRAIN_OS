from huggingface_hub import InferenceClient
import os

HF_TOKEN = os.getenv("HF_TOKEN")

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

def get_embedding_model(input):
    client = InferenceClient(token=HF_TOKEN)
    embedding = client.feature_extraction(
        text=input,
        model=MODEL_NAME
    )
    return embedding.tolist()