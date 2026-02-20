from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.core.database import get_db
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.schemas.semantic_analysis import NoteList, SearchRequest
from app.models.note import Note
from app.services.semantic_analysis.embedding import get_embedding_model
from app.services.semantic_analysis.summary import infer_semantic_text
from app.core.auth_dependency import get_current_user

router = APIRouter(prefix="/semantic-analyzer", tags=["Semantic Analyzer"])

@router.post("/insert")
async def insert_semantic(req: NoteList, user = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        texts = [n.content for n in req.notes]
        clean_texts = [" ".join(t.strip().lower().split()) for t in texts]
        
        summaries = []
        for t in clean_texts:
            summaries.append(infer_semantic_text(t)[0])
        
        embeddings = get_embedding_model(summaries)
        
        for i, note in enumerate(req.notes):
            db.add(Note(
                user_id=user.id,
                file_name=note.title,
                path=note.path,
                summary=summaries[i],
                embedding=embeddings[i],
            ))
        
        await db.commit()
        return {"success": True, "message": "Notes inserted successfully"}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/search")
async def text_embedding(
    req: SearchRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    try:
        # 1️⃣ Normalize query & embed
        query_text = " ".join(req.query.strip().lower().split())
        query_embedding = get_embedding_model([query_text])[0]

        # 2️⃣ Define distance expression ONCE
        distance = Note.embedding.cosine_distance(query_embedding)

        # 3️⃣ pgvector ANN query (index-safe)
        stmt = (
            select(
                Note,
                (1 - distance).label("similarity")   # similarity = 1 - cosine_distance
            )
            .where(Note.user_id == user.id)
            .order_by(distance)   # ⚠️ ORDER BY RAW EXPRESSION
            .limit(req.top_k)
        )

        result = await db.execute(stmt)

        # 4️⃣ Extract results properly
        notes_data = [
            {
                "id": str(note.id),
                "title": note.file_name,
                "path": note.path,
                "summary": note.summary,
                "similarity": float(similarity)
            }
            for note, similarity in result.all()
        ]

        return {"success": True, "notes": notes_data}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))