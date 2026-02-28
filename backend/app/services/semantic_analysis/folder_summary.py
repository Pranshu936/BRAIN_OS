from .summary import generate_summary
from .embedding import generate_embedding


def generate_folder_summary(file_texts: dict):
  
    # file_texts: {filename: extracted_text} this is the format.

    file_summaries = {}

    # Summary each file
    for filename, text in file_texts.items():
        if not text.strip():
            continue
        summary = generate_summary(text)
        file_summaries[filename] = summary

    # Combine file summaries into one text for folder-level summary
    combined = " ".join(file_summaries.values())

    # high-level folder summary
    folder_summary = generate_summary(combined)

    # embedding for folder summary
    folder_embedding = generate_embedding(folder_summary)

    return {
        "folder_summary": folder_summary,
        "folder_embedding": folder_embedding,
        "file_summaries": file_summaries
    }
