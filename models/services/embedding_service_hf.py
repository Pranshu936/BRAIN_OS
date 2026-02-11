from huggingface_hub import InferenceClient
from dotenv import load_dotenv
import os

load_dotenv()

HF_TOKEN = os.getenv("HF_TOKEN")

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

def get_embedding_model(input):
    client = InferenceClient(token=HF_TOKEN)
    embedding = client.feature_extraction(
        inputs=input,
        model=MODEL_NAME
    )
    return embedding[0]