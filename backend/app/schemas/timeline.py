from pydantic import BaseModel, Field
from typing import Optional, Any, Literal
from uuid import UUID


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


# ── Memory Chunk ──────────────────────────────────────────────────────────────


class AppActivity(BaseModel):
    id: UUID
    pid: int
    app_name: str = Field(alias="appName")
    path: str
    title: str
    started_at: int = Field(alias="startedAt")
    focus_time: int = Field(alias="focusTime")
    state: Literal["FOCUSED", "CLOSED"]
    ended_at: Optional[int] = Field(default=None, alias="endedAt")
    duration_seconds: Optional[int] = Field(default=None, alias="durationSeconds")

    class Config:
        populate_by_name = True


class MemoryChunkRequest(BaseModel):
    id: UUID
    started_at: int = Field(alias="startedAt")
    events: list[dict[str, Any]] = Field(default_factory=list)
    dirs: list[str] = Field(default_factory=list)
    files: list[str] = Field(default_factory=list)
    apps: list[AppActivity] = Field(default_factory=list)
    ended_at: Optional[int] = Field(default=None, alias="endedAt")
    reason: Optional[str] = None
    dominant_dir: Optional[str] = Field(default=None, alias="dominantDir")

    class Config:
        populate_by_name = True


class MemoryChunkResponse(BaseModel):
    title: str
    chunkType: str
    importance: float
    summary: str
    embedding: list[float]


# ── Memory Session ────────────────────────────────────────────────────────────


class MemorySessionRequest(BaseModel):
    chunks: list[MemoryChunkResponse]

