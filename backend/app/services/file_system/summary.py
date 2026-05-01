import logging

from groq import Groq
from app.core.config import settings
from app.schemas.file_system import SummaryRequest

logger = logging.getLogger(__name__)

# ── Prompt builder ─────────────────────────────────────────────

def _build_prompt(req: SummaryRequest) -> str:
    size_kb = max(req.size_bytes // 1024, 1)

    # Best chunks first — sort by importance score descending
    sorted_chunks = sorted(
        req.chunks,
        key=lambda c: c.get("importance_score", 0),
        reverse=True
    )

    chunk_block = "\n\n---\n\n".join(
        f"[{c.get('selection_reason', 'section')}]\n{c['text'][:400]}"
        for c in sorted_chunks[:5]  # top 5 chunks max
    )

    return f"""File: {req.file_name}
Type: {req.language} ({req.extension})
Size: {size_kb}KB

Key sections from this file:

{chunk_block}"""


SYSTEM_PROMPT = """You are a precise technical indexer for a personal file system assistant.
Your job is to write a 2-3 sentence description of a file based on its key sections.

Rules:
- Be specific: mention actual function names, class names, variable names, or topic names you see in the file
- Do NOT start with "This file", "The file", "This code", or "This script"
- Do NOT use filler phrases like "defines functions for" or "contains code that"
- Start directly with what the file IS, e.g. "SQLite indexer implementing..." or "React dashboard component rendering..."
- If it is a data/config file, describe its actual content (what data it holds, what it configures)
- If it is a code file, mention its primary exports, key types, or entry points
- Output only the description — no preamble, no labels, nothing else
- Minimum 2 full sentences"""


# ── LLM call ──────────────────────────────────────────────────

def generate_summary(req: SummaryRequest) -> str:
    if not settings.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not set")

    client = Groq(api_key=settings.GROQ_API_KEY)

    try:
        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",   "content": _build_prompt(req)},
            ],
            temperature=0.2,   # low = consistent, factual
            max_tokens=150,    # allow slightly more room for 2-3 sentences
        )
    except Exception as e:
        logger.error("[summary] Groq API call failed for %s: %s", req.file_name, e)
        raise

    summary = response.choices[0].message.content.strip()
    logger.info("[summary] %s → %r", req.file_name, summary[:80])

    if _is_generic(summary):
        logger.warning("[summary] Generic/short response detected for %s, using heuristic", req.file_name)
        summary = _heuristic_fallback(req)

    return summary


# ── Helpers ───────────────────────────────────────────────────

def _is_generic(summary: str) -> bool:
    bad = [
        "this file", "this code", "this script", "the file",
        "defines functions", "contains code", "no content",
        "api error", "i cannot", "i'm unable",
        "sqlite indexer implementing",  # ← add this
    ]
    lower = summary.lower()
    return len(summary) < 25 or any(p in lower for p in bad)


def _heuristic_fallback(req: SummaryRequest) -> str:
    """Zero-LLM fallback. Always succeeds."""
    if not req.chunks:
        return f"{req.file_name}: {req.extension} {req.language} file."

    # Pick the highest-scored chunk that isn't just imports/exports
    sorted_chunks = sorted(
        req.chunks,
        key=lambda c: c.get("importance_score", 0),
        reverse=True
    )

    for chunk in sorted_chunks:
        lines = [
            l.strip() for l in chunk["text"].split("\n")
            if len(l.strip()) > 30 and not l.strip().startswith(("import ", "export ", "from ", "//", "#", "/*"))
        ]
        if lines:
            return f"{req.file_name}: {lines[0]}"

    # Last resort: first meaningful line from best chunk
    best = sorted_chunks[0]
    lines = [l.strip() for l in best["text"].split("\n") if len(l.strip()) > 20]
    lead = lines[0] if lines else best["text"][:120]
    return f"{req.file_name}: {lead.strip()}"