from pydantic import BaseModel
from typing import Optional


class SessionDetails(BaseModel):
    id: str
    startedAt: int
    events: list[dict]
    dirs: Optional[list[str]] = None
    files: Optional[list[str]] = None
    dominantDir: Optional[str] = None
    endedAt: Optional[int] = None
    reason: Optional[str] = None


class TimelineSessionRequest(BaseModel):
    version: Optional[int] = None
    status: Optional[str] = None
    updatedAt: Optional[int] = None
    session: SessionDetails
    closedAt: Optional[int] = None


class TimelineMultiSessionRequest(BaseModel):
    sessions: list[TimelineSessionRequest]
