from app.core.config import settings
from groq import Groq
from app.services.summary_llm.context_build import build_context

PROMPT_TEMPLATE = """You are analyzing a user's activity session.

Return ONLY in this format:

Title: <specific, meaningful title (mention actual platforms like GitHub, Google, remove.bg, etc)>
Summary: <2-3 lines describing what the user actually did>
Importance: <number between 0 and 1>

Rules:
- Do NOT add extra sections.
- Title must NOT be generic (avoid "User Activity").
- Mention real platforms/tools if present.

Importance Rules (VERY IMPORTANT):
- Importance is based on IMPACT and DEPTH of activity, NOT duration or number of actions.
- Do NOT judge importance based on platform (e.g., GitHub, browser).
- Judge based on what the user actually did.

Scoring Guide:
- 0.8 - 1.0: Deep work (coding, building, debugging, creating content, editing files)
- 0.6 - 0.8: Productive tasks (learning, structured exploration, meaningful interaction)
- 0.3 - 0.6: Light exploration (searching, browsing with some intent)
- 0.0 - 0.3: Passive activity (scrolling, random navigation)

Important:
- A short but focused coding session = HIGH importance
- A long browsing session = LOW importance

{context}
"""


def _build_prompt(session):
    return PROMPT_TEMPLATE.format(context=build_context(session))

def _call_groq(prompt):
    if not settings.GROQ_API_KEY:
        raise RuntimeError("Missing GROQ API key. Set GROQ_API_KEY in .env.")

    client = Groq(api_key=settings.GROQ_API_KEY)
    completion = client.chat.completions.create(
        model=settings.GROQ_MODEL or "llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
        timeout=settings.REQUEST_TIMEOUT_SECONDS,
    )
    return completion.choices[0].message.content
