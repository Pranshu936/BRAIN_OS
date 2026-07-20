from app.core.config import settings
from groq import Groq
from app.services.summary_llm.context_build import build_context
from app.prompts.groq_response import PROMPT

PROMPT_TEMPLATE = PROMPT


def _build_prompt(session):
    return PROMPT_TEMPLATE.format(context=build_context(session))


def _call_groq(prompt):
    if not settings.GROQ_API_KEY:
        raise RuntimeError("Missing GROQ API key. Set GROQ_API_KEY in .env.")

    client = Groq(api_key=settings.GROQ_API_KEY)
    completion = client.chat.completions.create(
        model=settings.GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        timeout=settings.REQUEST_TIMEOUT_SECONDS,
    )
    return completion.choices[0].message.content
