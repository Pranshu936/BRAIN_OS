from app.services.mem_timeline.summary import summarize
from app.services.mem_timeline.llm_parser import parse_final_summary
from app.services.file_system.embedding import get_embedding_model
import os
from dotenv import load_dotenv

load_dotenv()


# ---------- LLM ----------
def ask_llm(prompt):

    try:
        from groq import Groq

        client = Groq(api_key=os.getenv("Groq_Key"))

        completion = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "user", "content": prompt}
            ]
        )

        return completion.choices[0].message.content

    except:

        try:
            from google import genai

            client = genai.Client(
                api_key=os.getenv("Gemini_Key")
            )

            response = client.models.generate_content(
                model="gemini-flash-latest",
                contents=prompt
            )

            return response.text

        except:
            return "Failed to generate summary."


# CHUNKING UTILS
def chunk_list(data, size=5):

    for i in range(0, len(data), size):
        yield data[i:i + size]


# Level 1: SummarizeṆ individual sessions
def summarize_sessions(sessions):

    all_summaries = []

    for session in sessions:

        result = summarize(session)

        all_summaries.append({
            "title": result["title"],
            "summary": result["summary"],
            "importance": result["importance"]
        })

    return all_summaries


# Level 2: Summarize chunks of sessions
def summarize_chunk(chunk):

    text = ""

    for idx, item in enumerate(chunk, 1):

        text += f"""
Session {idx}
Title: {item['title']}
Summary: {item['summary']}
Importance: {item['importance']}

"""

    prompt = f"""
You are analyzing multiple user sessions.

Generate:

Title: <overall high level title>

Summary:
<overall combined summary>

Focus on:
- repeated activities
- projects
- learning patterns
- technologies used
- progression of work

Just return the summary, do NOT include the individual session summaries in the output.

Sessions:
{text}
"""

    return ask_llm(prompt)


# Level High: Generate final overall summary of all sessions
def generate_final_summary(sessions):

    # individual session summaries
    session_summaries = summarize_sessions(sessions)

    combined = ""

    for s in session_summaries:

        # skip noisy sessions
        if s.get("importance", 0) < 0.2:
            continue

        combined += f"""
Summary:
{s.get("summary")}
"""

    final_prompt = f"""
Generate a concise overall summary
of the user's activity history.

Rules:
- single paragraph only
- highly informative
- short but meaningful
- mention repeated workflows/projects
- mention important technologies/tools
- infer main focus areas
- avoid generic wording
- avoid fluff
- sound like an intelligent activity recap

Activity Data:
{combined}
"""

    final_summary = ask_llm(final_prompt)
    
    embedding = get_embedding_model(final_summary)

    summary = parse_final_summary(final_summary)

    return {
        "summary": summary["summary"],
        "embedding": embedding,
    }