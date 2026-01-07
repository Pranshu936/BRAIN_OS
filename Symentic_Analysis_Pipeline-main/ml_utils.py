from sentence_transformers import SentenceTransformer
# from textblob import TextBlob

# Initialize the model
model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

def preprocess_text(text: str) -> str:
    return " ".join(text.strip().lower().split())

