import os
import sys
import re
from logging.config import fileConfig

from sqlalchemy import engine_from_config
from sqlalchemy import pool

from alembic import context

# ---------------------------------------------------------------------------
# Make the app package importable
# ---------------------------------------------------------------------------
# Add the backend root directory to sys.path so "from app.xxx import ..." works.
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# ---------------------------------------------------------------------------
# Load .env
# ---------------------------------------------------------------------------
from dotenv import load_dotenv
load_dotenv(os.path.join(BASE_DIR, ".env"))

# ---------------------------------------------------------------------------
# Import models so Alembic can detect them during autogenerate
# ---------------------------------------------------------------------------
from app.core.database import Base   # noqa: F401  – registers the metadata
import app.models.user               # noqa: F401
import app.models.note               # noqa: F401
import app.models.context            # noqa: F401

# ---------------------------------------------------------------------------
# Alembic Config
# ---------------------------------------------------------------------------
config = context.config

# Interpret the config file for Python logging.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


# ---------------------------------------------------------------------------
# Build a synchronous (psycopg2) URL from the asyncpg DATABASE_URL
# ---------------------------------------------------------------------------
def get_sync_url() -> str:
    url = os.getenv("DATABASE_URL", "")

    # Replace asyncpg driver with psycopg2
    url = url.replace("postgresql+asyncpg://", "postgresql+psycopg2://")
    # Also handle plain postgresql:// (no explicit driver)
    url = re.sub(r"^postgresql://", "postgresql+psycopg2://", url)

    # Remove query params that psycopg2 does not understand
    # (channel_binding is Neon-specific and unsupported by psycopg2)
    url = re.sub(r"[&?]channel_binding=[^&]*", "", url)

    return url


# ---------------------------------------------------------------------------
# Offline mode
# ---------------------------------------------------------------------------
def run_migrations_offline() -> None:
    """Run migrations without a live DB connection."""
    url = get_sync_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


# ---------------------------------------------------------------------------
# Online mode
# ---------------------------------------------------------------------------
def run_migrations_online() -> None:
    """Run migrations with a live DB connection."""
    # Override the sqlalchemy.url from alembic.ini with our dynamic one
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = get_sync_url()

    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
