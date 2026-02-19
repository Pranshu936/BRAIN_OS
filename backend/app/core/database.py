from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
import os
import re
import ssl
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "../../.env"))

_raw_url = os.getenv("DATABASE_URL", "")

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