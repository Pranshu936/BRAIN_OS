import json
import uuid
import logging
import sqlite_vec
from app.core.rag_database import get_sqlite
from app.core.config import settings
from app.services.rag.embeddings.client import batch_embed
from app.services.rag.memory.local_models import extract_candidates, classify, importance_score

logger = logging.getLogger(__name__)

async def run_orchestrator(message: str, user_id: str, chat_id: str):
    logger.info(f'Extracting memories for chat={chat_id}')
    
    conn = await get_sqlite()
    try:
        from app.services.rag.llm.client import structured_call
        
        cursor = await conn.execute('SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT 6', (chat_id,))
        recent_msgs = await cursor.fetchall()
        recent_text = '\n'.join([f'{r["role"]}: {r["content"]}' for r in reversed(recent_msgs)])
        
        schema = '{"active_task": "Short sentence", "entities_in_focus": ["list", "of", "keywords"], "open_questions": ["list", "of", "questions"]}'
        prompt = f"Analyze this recent chat transcript and identify the user's current overarching task, key entities, and unanswered questions.\n\nTranscript:\n{recent_text}"
        
        wm_json = structured_call(prompt, schema)
        if wm_json:
            active_task = wm_json.get('active_task', '')
            entities = json.dumps(wm_json.get('entities_in_focus', []))
            questions = json.dumps(wm_json.get('open_questions', []))
            await conn.execute('''
                INSERT INTO working_memory (id, chat_id, active_task, entities_in_focus, open_questions)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(chat_id) DO UPDATE SET
                    active_task = excluded.active_task,
                    entities_in_focus = excluded.entities_in_focus,
                    open_questions = excluded.open_questions,
                    updated_at = CURRENT_TIMESTAMP
            ''', (str(uuid.uuid4()), chat_id, active_task, entities, questions))
        
        candidates = extract_candidates(message)
        if not candidates:
            await conn.commit()
            return

        semantics = []
        episodes = []

        for cand in candidates:
            mem_type, conf = classify(cand)
            score = importance_score(cand)
            
            # If the powerful LLM explicitly classified this as a global memory, 
            # trust it and bypass the weak heuristic threshold
            if mem_type == 'GLOBAL_SEMANTIC':
                score = max(score, 0.85)
            elif mem_type == 'GLOBAL_EPISODIC':
                score = max(score, 0.70)
                
            if score < settings.IMPORTANCE_THRESHOLD:
                continue
            if mem_type in ('GLOBAL_SEMANTIC', 'CHAT_SEMANTIC'):
                semantics.append({'content': cand['text'], 'importance': score, 'is_global': mem_type == 'GLOBAL_SEMANTIC'})
            elif mem_type == 'GLOBAL_EPISODIC':
                episodes.append({'event': cand['text'], 'importance': score})

        if semantics:
            texts = [s['content'] for s in semantics]
            embeddings = batch_embed(texts).tolist()
            for s, emb in zip(semantics, embeddings):
                scope = 'global' if s['is_global'] else chat_id
                emb_bytes = sqlite_vec.serialize_float32(emb)
                cursor = await conn.execute('''
                    SELECT id, vec_distance_cosine(embedding, ?) AS dist
                    FROM semantic_memories 
                    WHERE user_id = ? AND scope = ?
                    ORDER BY dist ASC LIMIT 1
                ''', (emb_bytes, user_id, scope))
                row = await cursor.fetchone()
                if row and row['dist'] <= (1.0 - settings.CONFLICT_THRESHOLD):
                    await conn.execute('UPDATE semantic_memories SET embedding = ?, content = ?, importance = ? WHERE id = ?', (emb_bytes, s['content'], float(s['importance']), row['id']))
                else:
                    await conn.execute('INSERT INTO semantic_memories (id, user_id, scope, content, importance, embedding) VALUES (?, ?, ?, ?, ?, ?)', (str(uuid.uuid4()), user_id, scope, s['content'], float(s['importance']), emb_bytes))

        if episodes:
            texts = [e['event'] for e in episodes]
            embeddings = batch_embed(texts).tolist()
            for e, emb in zip(episodes, embeddings):
                emb_bytes = sqlite_vec.serialize_float32(emb)
                await conn.execute('INSERT INTO episodic_memories (id, user_id, event, importance, embedding) VALUES (?, ?, ?, ?, ?)', (str(uuid.uuid4()), user_id, e['event'], float(e['importance']), emb_bytes))
                
        await conn.commit()
    finally:
        await conn.close()
    return
