import logging
import time

from app.core.config import settings
from app.schemas.file_system import SummaryRequest
from huggingface_hub import InferenceClient

logger = logging.getLogger(__name__)

# Qwen 2.5 72B Instruct - From sum.py
MODEL_ID = "Qwen/Qwen2.5-72B-Instruct"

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
    if not settings.HF_TOKEN:
        raise RuntimeError("HF_TOKEN is not set")

    client = InferenceClient(token=settings.HF_TOKEN)
    prompt = _build_prompt(req)

    messages = [
        {
            "role": "system", 
            "content": SYSTEM_PROMPT
        },
        {
            "role": "user", 
            "content": prompt
        }
    ]

    summary = ""
    for attempt in range(3):
        try:
            # use chat_completion instead of text_generation
            response = client.chat_completion(
                messages=messages,
                model=MODEL_ID,
                max_tokens=100,
                temperature=0.3
            )
            
            summary = response.choices[0].message.content.strip()
            break

        except Exception as e:
            error_msg = str(e)

            # Handle error 503 (Model loading)
            if "503" in error_msg or "loading" in error_msg.lower():
                print(f"   Model loading... (Attempt {attempt+1}/3)")
                time.sleep(15)
                continue
            
            # Handle 404/400 (Model compatibility issues)
            if "404" in error_msg:
                 print(f"   Error 404: Model unavailable.")
                 summary = "Model not found."
                 break

            print(f"   Error: {e}")
            summary = "API Error"
            break
    else:
        summary = "Server busy, try again."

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
        "sqlite indexer implementing",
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

if __name__ == "__main__":
    # Test request
    mock_req = SummaryRequest(
        file_name="math_utils.py",
        extension=".py",
        language="python",
        size_bytes=1024,
        chunks=[
            {
                "text": "def add(a, b):\n    \"\"\"Adds two numbers.\"\"\"\n    return a + b\n\ndef multiply(x, y):\n    return x * y",
                "importance_score": 0.9,
                "selection_reason": "core functions"
            }
        ]
    )
    
    print("\n--- Testing generate_summary ---")
    try:
        result = generate_summary(mock_req)
        print(f"\nResulting Summary:\n{result}")
    except Exception as e:
        print(f"\nFailed: {e}")
