from dotenv import load_dotenv
from LLMI import humanize_response
from normalize import clean_ocr_text
from ml_utils import model
from supabase import create_client
import os

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)


# Insert one image
def insert_image(file_name, text, path):

    cleaned_text = clean_ocr_text(text)
    image_data = humanize_response(cleaned_text)

    summary = image_data["one_line_summary"]
    content = image_data["explanation"]

    embedding = model.encode(summary).tolist()

    supabase.table("notes").insert({
        "file_name": file_name,
        "content": content,
        "summary": summary,
        "embedding": embedding,
        "path": path
    }).execute()

    print("TYPE:", type(image_data))
    print("DATA:", image_data)


    return image_data



# Insert many images
def insert_image_batch(notes_data):

    rows = []

    for note in notes_data:
        cleaned_text = clean_ocr_text(note.content)
        image_data = humanize_response(cleaned_text)

        summary = image_data["one_line_summary"]
        content = image_data["explanation"]

        embedding = model.encode(summary).tolist()

        rows.append({
            "file_name": note.title,
            "content": content,
            "summary": summary,
            "embedding": embedding,
            "path": note.path
        })

    if rows:
        supabase.table("notes").insert(rows).execute()
        print(f"✅ Successfully inserted {len(rows)} images.")
