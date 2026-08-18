import hashlib
import logging
from asyncio import get_event_loop
from functools import partial

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from app.core.errorState import ErrorState
from app.schemas.file_system import (
    ChunkListRequest,
    SummaryRequest,
    SummaryResponse,
)
from app.services.file_system.summary import generate_summary, _heuristic_fallback
from app.services.file_system.embedding import get_embedding_model

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/file-system", tags=["File System"])

_cache: dict[str, str] = {}


def _cache_key(req: SummaryRequest) -> str:
    content = "|".join(c["text"] for c in req.chunks)
    return hashlib.sha1(content.encode()).hexdigest()


# ── /summary ──────────────────────────────────────────────────


@router.post("/summary")
async def generate_file_summary(req: SummaryRequest):
    """Generate a 2-3 sentence summary + embedding for a scanned file."""
    try:
        if not req.chunks:
            error_res = ErrorState(
                success=False, message="No chunks provided", status_code=400
            )
            return JSONResponse(status_code=400, content=error_res.to_dict())

        # Cache hit — skip LLM entirely
        key = _cache_key(req)
        if key in _cache:
            logger.debug("[summary] Cache hit for %s", req.file_name)
            embedding = get_embedding_model(_cache[key])
            success_res = ErrorState(
                success=True,
                message="Summary retrieved from cache",
                status_code=200,
                summary=_cache[key],
                embedding=embedding,
            )
            return JSONResponse(status_code=200, content=success_res.to_dict())

        # Run the synchronous LLM call in a thread pool so we don't block
        # FastAPI's async event loop
        loop = get_event_loop()
        try:
            summary = await loop.run_in_executor(None, partial(generate_summary, req))
            _cache[key] = summary
        except Exception as e:
            logger.error(
                "[summary] LLM failed for %s — using heuristic. Error: %s",
                req.file_name,
                e,
            )
            summary = _heuristic_fallback(req)

        embedding = get_embedding_model(summary)
        success_res = ErrorState(
            success=True,
            message="Summary generated successfully",
            status_code=200,
            summary=summary,
            embedding=embedding,
        )
        return JSONResponse(status_code=200, content=success_res.to_dict())
    except Exception as e:
        error_res = ErrorState(
            success=False,
            message="An unexpected error occurred",
            status_code=500,
            details=str(e),
        )
        return JSONResponse(status_code=500, content=error_res.to_dict())


# ── /chunks-embed ─────────────────────────────────────────────


@router.post("/chunks-embed")
def get_chunk_embeddings(req: ChunkListRequest):
    """Generate embeddings for a list of string chunks."""
    try:
        if not req.chunks:
            error_res = ErrorState(
                success=False, message="No chunks provided", status_code=400
            )
            return JSONResponse(status_code=400, content=error_res.to_dict())

        embeddings = [get_embedding_model(chunk) for chunk in req.chunks]

        success_res = ErrorState(
            success=True,
            message="Embeddings generated successfully",
            status_code=200,
            embeddings=embeddings,
        )
        return JSONResponse(status_code=200, content=success_res.to_dict())
    except Exception as e:
        error_res = ErrorState(
            success=False,
            message="An unexpected error occurred",
            status_code=500,
            details=str(e),
        )
        return JSONResponse(status_code=500, content=error_res.to_dict())
