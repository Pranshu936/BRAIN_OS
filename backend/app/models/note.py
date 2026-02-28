from sqlalchemy import (
    Column,
    String,
    Text,
    DateTime,
    ForeignKey,
    Index,
    text
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from pgvector.sqlalchemy import Vector

from app.core.database import Base


class Note(Base):
    __tablename__ = "notes"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()")
    )

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

#------------------------------------
    level = Column(
        String(20), 
        nullable=False, 
        default="file", 
        index=True
    )

    folder_name = Column(
        String(255), 
        nullable=True, 
        index=True
    )
#--------------------------------

    file_name = Column(String(255), nullable=False)
    summary = Column(Text, nullable=True)
    path = Column(Text, nullable=False)

    embedding = Column(
        Vector(384),
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    user = relationship(
        "User",
        back_populates="notes",
        lazy="joined"
    )

Index(
    "idx_notes_user_created_at",
    Note.user_id,
    Note.created_at.desc()
)