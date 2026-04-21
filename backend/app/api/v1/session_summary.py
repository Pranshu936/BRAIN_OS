from app.schemas.session_summanry import SessionSummary
from app.services.summary_llm.groq import _call_groq, _build_prompt
from app.services.summary_llm.parser import parse_llm_response
from app.services.semantic_analysis.embedding import get_embedding_model
from fastapi import APIRouter

router = APIRouter(prefix="/session", tags=["Session Summary"])

@router.post("/summary")
def session_summary(session: SessionSummary):
    prompt = _build_prompt(session.session)
    raw = _call_groq(prompt)
    parsed = parse_llm_response(raw)
    embedding = get_embedding_model(parsed["title"] + "\n" + parsed["summary"])
    return {
        "title": parsed["title"],
        "summary": parsed["summary"],
        "importance": parsed["importance"],
        "embedding": embedding,
    }
