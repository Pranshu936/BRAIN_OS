from fastapi import APIRouter, HTTPException

from app.schemas.timeline import TimelineSessionRequest, TimelineMultiSessionRequest
from app.services.mem_timeline.summary import summarize
from app.services.mem_timeline.hierarchical_summary import generate_final_summary
from app.services.file_system.embedding import get_embedding_model

router = APIRouter(prefix="/timeline", tags=["Timeline"])


@router.post("/summarize")
def timeline_summarize(request: TimelineSessionRequest):
    """Summarize a single session of activity events."""
    try:
        result = summarize(request.session.events)

        return {
            "title": result["title"],
            "chunkType": result["sessionType"],
            "summary": result["summary"],
            "importance": result["importance"],
            "embedding": result["embedding"],
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/overall")
def timeline_overall(request: TimelineMultiSessionRequest):
    """Generate a hierarchical summary across multiple sessions."""
    try:
        events_list = [req.session.events for req in request.sessions]
        result = generate_final_summary(events_list)

        return {
            "summary": result["summary"],
            "embedding": result["embedding"],
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
