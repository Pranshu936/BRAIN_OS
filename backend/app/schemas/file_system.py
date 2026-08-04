from pydantic import BaseModel
from typing import Optional


class SummaryRequest(BaseModel):
    file_name: str
    extension: str  # e.g. ".py" ".md" ".js"
    language: str  # e.g. "python" "markdown"
    size_bytes: int
    chunks: list[dict]
    # each chunk: { text: str, selection_reason: str, importance_score: float }


class SummaryResponse(BaseModel):
    summary: str
    embedding: list[float]


class chunkRequest(BaseModel):
    text: str


class ChunkListRequest(BaseModel):
    chunks: list[str]
