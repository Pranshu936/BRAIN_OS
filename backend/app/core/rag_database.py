import os
import aiosqlite
import sqlite_vec
from pathlib import Path

# Store RAG database in the backend's local_appdata folder.
# This keeps it simple for all developers — no system path resolution needed.
DATA_DIR = Path(__file__).resolve().parent.parent.parent / "local_appdata"
DATA_DIR.mkdir(parents=True, exist_ok=True)

SQLITE_PATH = DATA_DIR / "rag_chats.sqlite"

async def get_sqlite():
    """Returns an aiosqlite connection with sqlite-vec loaded."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = await aiosqlite.connect(str(SQLITE_PATH), timeout=15.0)
    await conn.enable_load_extension(True)
    await conn.execute("SELECT load_extension(?)", (sqlite_vec.loadable_path(),))
    await conn.enable_load_extension(False)
    conn.row_factory = aiosqlite.Row
    return conn

async def init_db() -> None:
    """Initialize the SQLite tables including vector columns."""
    conn = await get_sqlite()
    try:
        try:
            await conn.execute("PRAGMA journal_mode=WAL;")
            await conn.execute("PRAGMA synchronous=NORMAL;")
        except Exception:
            pass # If it's locked by another reader, WAL mode is likely already set anyway
            
        await conn.executescript('''
            CREATE TABLE IF NOT EXISTS chats (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                title TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                chat_id TEXT,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(chat_id) REFERENCES chats(id)
            );

            CREATE TABLE IF NOT EXISTS working_memory (
                id TEXT PRIMARY KEY,
                chat_id TEXT UNIQUE,
                active_task TEXT,
                entities_in_focus TEXT,
                open_questions TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                expires_at DATETIME,
                FOREIGN KEY(chat_id) REFERENCES chats(id)
            );
            
            CREATE TABLE IF NOT EXISTS semantic_memories (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                scope TEXT,
                content TEXT,
                importance REAL,
                embedding F32_BLOB(384)
            );
            
            CREATE TABLE IF NOT EXISTS episodic_memories (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                event TEXT,
                importance REAL,
                embedding F32_BLOB(384)
            );
        ''')
        await conn.commit()
    finally:
        await conn.close()

async def close_pool() -> None:
    pass
