from pydantic import BaseModel
from typing import Optional


class PlanRequest(BaseModel):
    prompt: str


class PlanResponse(BaseModel):
    plan: str


class AnswerRequest(BaseModel):
    # Old format (from existing JS frontend)
    data: Optional[str] = None
    # New format (for memory-enriched answers)
    user_id: Optional[str] = None
    chat_id: Optional[str] = None
    prompt: Optional[str] = None
    context: Optional[str] = None


class UpdateRequest(BaseModel):
    user_id: str
    chat_id: str
    message: str


class AnswerResponse(BaseModel):
    response: dict


class QueryResultSource(BaseModel):
    path: str
    name: Optional[str] = None
    summary: Optional[str] = None
    last_accessed: Optional[str] = None
    deleted: bool = False
    deleted_at: Optional[str] = None
    passage: Optional[str] = None
    score: float = 0.0


class QueryAnswerRequest(BaseModel):
    query: str
    intent: str
    confidence: str
    expanded: bool = False
    time_range: Optional[str] = None
    results: list[QueryResultSource]


class QueryAnswerResponse(BaseModel):
    answer: str
