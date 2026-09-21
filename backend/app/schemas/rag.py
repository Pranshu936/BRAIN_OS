from __future__ import annotations
from uuid import UUID

from pydantic import BaseModel


class ChatRequest(BaseModel):
    message: str
    chatId: UUID
    userId: UUID


class ChatResponse(BaseModel):
    response: str


class CreateChatRequest(BaseModel):
    userId: UUID


class CreateChatResponse(BaseModel):
    chatId: str


class ChatSummary(BaseModel):
    chatId: str
    title: str | None
    createdAt: str

