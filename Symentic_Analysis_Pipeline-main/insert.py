from dotenv import load_dotenv
from ml_utils import preprocess_text, model
from LLMX import infer_semantic_text 

from supabase import create_client
import os

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

def insert_note(file_name, text, path):
    clean = preprocess_text(text)
    
    # 2. GENERATE SUMMARY
    # We use [0] because the function returns a list
    summary = infer_semantic_text(clean)[0]
    
    # 3. EMBED THE SUMMARY (Critical Step)
    # Searching against the summary is much more accurate than searching raw code
    embedding = model.encode(summary).tolist()
    
    supabase.table("notes").insert({
        "file_name": file_name,
        "content": clean,
        "summary": summary,
        "embedding": embedding,
        "path": path
    }).execute()

def insert_notes_batch(notes_data):
    """
    notes_data: List of dicts or objects with title, content, path
    """
    # 1. Preprocess all texts
    texts = [n.content for n in notes_data]
    clean_texts = [preprocess_text(t) for t in texts]
    
    # 2. Generate Summaries
    print("Generating AI summaries...")
    summaries = []
    for t in clean_texts:
        # We call the LLM for each file. 
        # (This takes time, but it's necessary for quality)
        s = infer_semantic_text(t)[0]
        summaries.append(s)
        print(f" - Summarized: {s[:50]}...")

    # 3. Embed the Summaries
    print("Generating embeddings...")
    embeddings = model.encode(summaries).tolist()
    
    # 4. Prepare payload
    rows = []
    for i, note in enumerate(notes_data):
        rows.append({
            "file_name": note.title,
            "content": clean_texts[i],
            "summary": summaries[i],
            "embedding": embeddings[i],
            "path": note.path
        })
        
    # 5. Batch insert
    if rows:
        supabase.table("notes").insert(rows).execute()
        print(f"Successfully inserted {len(rows)} notes.")