from sqlalchemy import Column, String, DateTime, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base


class Context(Base):
    __tablename__ = "context"

    id = Column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )

    url: Column(String)
    title: Column(String)
    content: Column(String)

    notes = relationship("User", back_populates="context", cascade="all, delete-orphan")
