from dotenv import load_dotenv
from app.services.ocr_model.LLMI import humanize_response
from app.services.ocr_model.normalize import clean_ocr_text
from app.services.semantic_analysis.embedding import get_embedding_model
from app.models.note import Note

# Insert one image
async def insert_image(file_name, text, path, user_id, db):

    cleaned_text = clean_ocr_text(text)
    image_data = humanize_response(cleaned_text)

    summary = image_data["one_line_summary"]
    # content = image_data["explanation"]

    embedding = get_embedding_model(summary)

    db.add(Note(
        file_name=file_name,
        summary=summary,
        embedding=embedding,
        user_id=user_id,
        path=path
    ))
    await db.commit()

    print("TYPE:", type(image_data))
    print("DATA:", image_data)


    return {"success": True, "message": "Image inserted successfully"}



# Insert many images
def insert_image_batch(notes_data):

    rows = []

    for note in notes_data:
        cleaned_text = clean_ocr_text(note.content)
        image_data = humanize_response(cleaned_text)

        summary = image_data["one_line_summary"]
        content = image_data["explanation"]

        embedding = get_embedding_model(summary)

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