import logging
import json
from fastapi import APIRouter
from fastapi.responses import JSONResponse
from app.core.errorState import ErrorState
from app.core.config import settings

from app.schemas.timeline import (
    TimelineSessionRequest,
    TimelineMultiSessionRequest,
    MemoryChunkRequest,
    MemorySessionRequest,
)
from app.services.mem_timeline.summary import summarize
from app.services.mem_timeline.hierarchical_summary import generate_final_summary
from app.services.mem_timeline.llm_parser import parse_llm_response
from app.services.file_system.embedding import get_embedding_model
from app.prompts.mem_chunk_summary import memory_chunk_prompt
from app.prompts.mem_session_summary import memory_session_prompt

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/timeline", tags=["Timeline"])


def _build_session_data(session, chunk):
    """Convert a SessionDetails + chunk into the dict format
    that summarize() expects: {events, apps, metadata, session_id, ...}."""

    return {
        "events": chunk.events or [],
        "apps": chunk.apps or [],
        "metadata": {
            "dirs": chunk.dirs or [],
            "files": chunk.files or [],
            "dominantDir": chunk.dominantDir,
        },
        "session_id": session.id,
        "chunk_id": chunk.id or "",
        "startedAt": chunk.startedAt,
        "endedAt": chunk.endedAt,
        "reason": chunk.reason or "",
    }


@router.post("/summarize")
def timeline_summarize(request: TimelineSessionRequest):
    try:
        session = request.session
        results = []

        for chunk in session.chunks:
            session_data = _build_session_data(session, chunk)
            result = summarize(session_data)
            results.append(result)

        success_res = ErrorState(success=True, message="Timeline chunks summarized", status_code=200, chunks=results)
        return JSONResponse(status_code=200, content=success_res.to_dict())

    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())


@router.post("/overall")
def timeline_overall(request: TimelineMultiSessionRequest):
    try:
        all_session_dicts = []
        for req in request.sessions:
            session = req.session
            for chunk in session.chunks:
                all_session_dicts.append(_build_session_data(session, chunk))

        result = generate_final_summary(all_session_dicts)

        success_res = ErrorState(success=True, message="Overall timeline summarized", status_code=200, summary=result["summary"])
        return JSONResponse(status_code=200, content=success_res.to_dict())

    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())


# ── /chunk ────────────────────────────────────────────────────────────────────


@router.post("/chunk")
def memory_chunk_summarize(req: MemoryChunkRequest):
    """Summarize a single chunk of user activity into title, type, importance, summary + embedding."""
    try:
        from groq import Groq

        if not settings.GROQ_API_KEY:
            error_res = ErrorState(success=False, message="GROQ_API_KEY is not configured", status_code=500)
            return JSONResponse(status_code=500, content=error_res.to_dict())

        # Build context string from the chunk data
        context_parts = []
        if req.apps:
            app_lines = [f"  - {a.app_name}: {round(a.focus_time / 60000, 1)} min focus" for a in req.apps if a.focus_time > 2000]
            if app_lines:
                context_parts.append("Apps:\n" + "\n".join(app_lines))
        if req.dirs:
            context_parts.append("Directories: " + ", ".join(req.dirs))
        if req.files:
            context_parts.append("Files: " + ", ".join(req.files[:20]))
        if req.events:
            event_lines = [json.dumps(e) for e in req.events[:15]]
            context_parts.append("Events:\n" + "\n".join(event_lines))
        if req.dominant_dir:
            context_parts.append(f"Dominant Directory: {req.dominant_dir}")
        if req.reason:
            context_parts.append(f"Chunk Reason: {req.reason}")

        context = "\n\n".join(context_parts) if context_parts else "No activity data available."

        prompt = memory_chunk_prompt.format(context=context)

        client = Groq(api_key=settings.GROQ_API_KEY)
        completion = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=512,
        )
        llm_response = completion.choices[0].message.content

        # Parse the LLM response (reuse existing parser + extract chunkType)
        parsed = parse_llm_response(llm_response)

        # Extract chunkType from response
        chunk_type = "mixed"
        for line in llm_response.split("\n"):
            line = line.strip().replace("*", "").strip()
            if line.lower().startswith("chunktype"):
                chunk_type = line.split(":", 1)[1].strip().lower()
                break

        embedding = get_embedding_model(parsed["summary"])

        result = {
            "title": parsed["title"],
            "chunkType": chunk_type,
            "importance": parsed["importance"],
            "summary": parsed["summary"],
            "embedding": embedding,
        }

        success_res = ErrorState(success=True, message="Chunk summarized successfully", status_code=200, **result)
        return JSONResponse(status_code=200, content=success_res.to_dict())

    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())


# ── /session ──────────────────────────────────────────────────────────────────


@router.post("/session")
def memory_session_summarize(req: MemorySessionRequest):
    """Summarize an entire session from its already-summarized chunks."""
    try:
        from groq import Groq

        if not settings.GROQ_API_KEY:
            error_res = ErrorState(success=False, message="GROQ_API_KEY is not configured", status_code=500)
            return JSONResponse(status_code=500, content=error_res.to_dict())

        if not req.chunks:
            error_res = ErrorState(success=False, message="No chunks provided", status_code=400)
            return JSONResponse(status_code=400, content=error_res.to_dict())

        # Build chunk summaries string for the prompt
        chunk_lines = []
        for i, chunk in enumerate(req.chunks, 1):
            chunk_lines.append(
                f"Chunk {i}:\n"
                f"  Title: {chunk.title}\n"
                f"  Type: {chunk.chunkType}\n"
                f"  Summary: {chunk.summary}\n"
                f"  Importance: {chunk.importance}"
            )
        chunks_text = "\n\n".join(chunk_lines)

        prompt = memory_session_prompt.format(chunks=chunks_text)

        client = Groq(api_key=settings.GROQ_API_KEY)
        completion = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=512,
        )
        llm_response = completion.choices[0].message.content

        parsed = parse_llm_response(llm_response)
        embedding = get_embedding_model(parsed["summary"])

        result = {
            "title": parsed["title"],
            "summary": parsed["summary"],
            "importance": parsed["importance"],
            "embedding": embedding,
        }

        success_res = ErrorState(success=True, message="Session summarized successfully", status_code=200, **result)
        return JSONResponse(status_code=200, content=success_res.to_dict())

    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())
