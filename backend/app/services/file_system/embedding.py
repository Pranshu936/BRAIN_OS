from sentence_transformers import SentenceTransformer
import os

MODEL_NAME = "all-MiniLM-L6-v2"
model = SentenceTransformer(MODEL_NAME)

def get_embedding_model(input):
    embedding = model.encode(input)
    return embedding.tolist()