from dotenv import load_dotenv
from ml_utils import preprocess_text, model

from supabase import create_client
import os
import json
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

def insert_note(file_name, text, path):
    clean = preprocess_text(text)
    embedding = model.encode(clean).tolist()
    supabase.table("notes").insert({
        "file_name": file_name,
        "content": clean,
        "embedding": embedding,
        "path": path
    }).execute()