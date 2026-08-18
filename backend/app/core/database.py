from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
import re
import ssl
from app.core.config import settings

_raw_url = settings.DATABASE_URL
if _raw_url:
    if _raw_url.startswith("postgresql://"):
        _raw_url = _raw_url.replace("postgresql://", "postgresql+asyncpg://", 1)
    elif _raw_url.startswith("postgresql+psycopg2://"):
        _raw_url = _raw_url.replace("postgresql+psycopg2://", "postgresql+asyncpg://", 1)

# asyncpg does NOT support sslmode / channel_binding as URL query params.
# Strip them out and handle SSL via connect_args instead.
_clean_url = re.sub(r"[?&]sslmode=[^&]*", "", _raw_url)
_clean_url = re.sub(r"[?&]channel_binding=[^&]*", "", _clean_url)
# Clean up any trailing ? or & left over
_clean_url = re.sub(r"[?&]$", "", _clean_url)

# Neon requires SSL – pass an ssl context via connect_args
_ssl_ctx = ssl.create_default_context()

DATABASE_URL = _clean_url

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    connect_args={"ssl": _ssl_ctx},
)

AsyncSessionLocal = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

Base = declarative_base()

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session