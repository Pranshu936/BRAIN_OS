from fastapi import APIRouter, HTTPException

from app.schemas.timeline import TimelineSessionRequest, TimelineMultiSessionRequest
from app.services.mem_timeline.summary import summarize
from app.services.mem_timeline.hierarchical_summary import generate_final_summary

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

        return {"chunks": results}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/overall")
def timeline_overall(request: TimelineMultiSessionRequest):
    try:
        all_session_dicts = []
        for req in request.sessions:
            session = req.session
            for chunk in session.chunks:
                all_session_dicts.append(
                    _build_session_data(session, chunk)
                )

        result = generate_final_summary(all_session_dicts)

        return {"summary": result["summary"]}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
