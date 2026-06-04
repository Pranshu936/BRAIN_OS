USE_GEMINI = False
USE_GROQ = True

from app.services.mem_timeline.context_build import build_context
from app.services.mem_timeline.llm_parser import parse_llm_response
from app.services.mem_timeline.session_type import (
    detect_session_type_counts,
    decide_session_type
)
from app.services.mem_timeline.context_build import classify_app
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


def summarize(session_data):
    """Summarize a session. 
    
    Accepts the new session dict format:
    {
        "events": [...],
        "apps": [...],
        "metadata": {"dirs": [...], "files": [...], "dominantDir": ...},
        "session_id": "...",
        ...
    }
    """

    context = build_context(session_data)

    counts = detect_session_type_counts(session_data)

    session_type = decide_session_type(counts)

    # Build app summary for the prompt
    apps = session_data.get("apps", [])
    app_info = ""
    if apps:
        app_lines = []
        for app in apps:
            name = app.get("appName", "")
            focus = app.get("focusTime", 0)
            if name in ["Windows Shell Experience Host", "SearchHost.exe", "Windows Explorer"]:
                continue
            if focus > 2000:
                app_lines.append(f"  - {name}: {round(focus/60000, 1)} min focus")
            else:
                app_lines.append(f"  - {name}: <1s focus")
        if app_lines:
            app_info = "\nActive Applications:\n" + "\n".join(app_lines)

    # Project info
    metadata = session_data.get("metadata", {})
    project_info = ""
    dominant_dir = metadata.get("dominantDir")
    if dominant_dir:
        project_info = f"\nProject: {dominant_dir}"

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
- Infer user intent from browser titles, commands, and active applications
- Consider which apps had the most focus time

Session Type Detected:
{session_type}

Category Scores:
{counts}
{app_info}
{project_info}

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

    # Build structured app usage for output
    app_usage = []
    for app in apps:
        name = app.get("appName", "")
        focus = app.get("focusTime", 0)
        if focus < 2000 or name in ["Windows Shell Experience Host", "SearchHost.exe", "Windows Explorer"]:
            continue

        app_usage.append({
            "app": name,
            "title": app.get("title", ""),
            "focusMin": round(focus / 60000, 1),
            "durationMin": round(app.get("durationSeconds", 0) / 60, 1),
            "category": classify_app(name),
        })

    return {
        "title": parsed["title"],
        "sessionType": session_type,
        "summary": parsed["summary"],
        "importance": parsed["importance"],
        "session_id": session_data.get("session_id", ""),
        "apps": app_usage,
    }