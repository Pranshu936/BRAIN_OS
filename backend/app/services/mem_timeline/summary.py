USE_GEMINI = False
USE_GROQ = True

from app.services.mem_timeline.context_build import build_context
from app.services.mem_timeline.llm_parser import parse_llm_response
from app.services.mem_timeline.session_type import (
    detect_session_type_counts,
    decide_session_type
)
from app.services.file_system.embedding import get_embedding_model
import os
from dotenv import load_dotenv

load_dotenv()

# ===== GEMINI =====
if USE_GEMINI:
    from google import genai

    client = genai.Client(
        api_key=os.getenv("Gemini_Key")
    )

# ===== GROQ =====
elif USE_GROQ:
    from groq import Groq

    groq_client = Groq(
        api_key=os.getenv("Groq_Key")
    )

else:
    raise Exception("Must choose either Gemini or Groq")


def summarize(session):

    context = build_context(session)

    counts = detect_session_type_counts(session)

    session_type = decide_session_type(counts)

    prompt = f"""
You are analyzing a user's activity session.

Return ONLY in this exact format:

Title: <specific title>
Summary: <2-3 line summary>
Importance: <0-1 number>

Rules:
- NEVER return markdown
- NEVER add extra sections
- Mention actual platforms/tools
- Be concise but descriptive
- Infer user intent from browser titles and commands

Session Type Detected:
{session_type}

Category Scores:
{counts}

Importance Rules:
0.9-1.0 → deep coding/building/debugging
0.7-0.9 → productive engineering/learning
0.5-0.7 → focused browsing/research
0.2-0.5 → casual browsing
0.0-0.2 → passive entertainment

Session Data:
{context}
"""

    if USE_GEMINI:

        response = client.models.generate_content(
            model='gemini-flash-latest',
            contents=[prompt]
        )

        llm_response = response.text

    elif USE_GROQ:

        completion = groq_client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {
                    "role": "user",
                    "content": prompt
                }
            ]
        )

        llm_response = completion.choices[0].message.content

    parsed = parse_llm_response(llm_response)
    embedding = get_embedding_model(parsed["title"] + "\n" + parsed["summary"])

    return {
        "title": parsed["title"],
        "sessionType": session_type,
        "summary": parsed["summary"],
        "importance": parsed["importance"],
        "embedding": embedding,
    }