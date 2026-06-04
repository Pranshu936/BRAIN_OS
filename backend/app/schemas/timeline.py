from pydantic import BaseModel
from typing import Optional


class ChunkDetails(BaseModel):
    id: Optional[str] = None
    startedAt: Optional[int] = None
    events: list[dict] = []
    dirs: Optional[list[str]] = None
    files: Optional[list[str]] = None
    apps: Optional[list[dict]] = None
    endedAt: Optional[int] = None
    reason: Optional[str] = None
    dominantDir: Optional[str] = None


class SessionDetails(BaseModel):
    id: str
    startedAt: int
    chunks: list[ChunkDetails]


class TimelineSessionRequest(BaseModel):
    version: Optional[int] = None
    status: Optional[str] = None
    updatedAt: Optional[int] = None
    session: SessionDetails
    closedAt: Optional[int] = None


class TimelineMultiSessionRequest(BaseModel):
    sessions: list[TimelineSessionRequest]
