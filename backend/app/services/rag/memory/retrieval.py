from __future__ import annotations
import json
from uuid import UUID
import sqlite_vec
from app.core.rag_database import get_sqlite
from app.core.config import settings
from app.services.rag.embeddings.client import embed

async def retrieve_context(user_message: str, user_id: UUID, chat_id: UUID | None) -> dict:
    vector = embed(user_message)
    emb_bytes = sqlite_vec.serialize_float32(vector)
    
    threshold = settings.CONFIDENCE_THRESHOLD
    max_dist = 1.0 - threshold
    
    global_facts = []
    chat_facts = []
    episodes = []
    working_memory = None

    conn = await get_sqlite()
    try:
        # Global semantic
        cursor = await conn.execute("""
            SELECT content, importance, (1 - vec_distance_cosine(embedding, ?)) AS score
            FROM semantic_memories
            WHERE user_id = ? AND scope = 'global'
            AND vec_distance_cosine(embedding, ?) <= ?
            ORDER BY score DESC LIMIT 5
        """, (emb_bytes, str(user_id), emb_bytes, max_dist))
        
        for r in await cursor.fetchall():
            global_facts.append({"content": r["content"], "event": r["content"], "score": r["score"], "importance": r["importance"]})

        # Chat semantic
        if chat_id:
            cursor = await conn.execute("""
                SELECT content, importance, (1 - vec_distance_cosine(embedding, ?)) AS score
                FROM semantic_memories
                WHERE user_id = ? AND scope = ?
                AND vec_distance_cosine(embedding, ?) <= ?
                ORDER BY score DESC LIMIT 5
            """, (emb_bytes, str(user_id), str(chat_id), emb_bytes, max_dist))
            
            for r in await cursor.fetchall():
                chat_facts.append({"content": r["content"], "event": r["content"], "score": r["score"], "importance": r["importance"]})

        # Episodic
        cursor = await conn.execute("""
            SELECT event AS content, importance, (1 - vec_distance_cosine(embedding, ?)) AS score
            FROM episodic_memories
            WHERE user_id = ?
            AND vec_distance_cosine(embedding, ?) <= ?
            ORDER BY score DESC LIMIT 5
        """, (emb_bytes, str(user_id), emb_bytes, max_dist))
        
        for r in await cursor.fetchall():
            episodes.append({"content": r["content"], "event": r["content"], "score": r["score"], "importance": r["importance"]})

        # Working memory
        if chat_id:
            cursor = await conn.execute("SELECT * FROM working_memory WHERE chat_id = ?", (str(chat_id),))
            row = await cursor.fetchone()
            if row:
                working_memory = dict(row)
                if working_memory.get("entities_in_focus"):
                    working_memory["entities_in_focus"] = json.loads(working_memory["entities_in_focus"])
                if working_memory.get("open_questions"):
                    working_memory["open_questions"] = json.loads(working_memory["open_questions"])
    finally:
        await conn.close()

    return {
        "global_facts": global_facts,
        "chat_facts": chat_facts,
        "episodes": episodes,
        "working_memory": working_memory
    }

