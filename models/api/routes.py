from fastapi import APIRouter
from pydantic import BaseModel
from services.llm_service import infer_semantic_text
from services.embedding_service import embed_text

router = APIRouter()

class TextRequest(BaseModel):
    content: str

@router.post("/infer")
def infer_semantic(req: TextRequest):
    return {"summary": infer_semantic_text(req.content)}

@router.post("/embed")
def text_embedding(req: TextRequest):
    return {"embedding": embed_text(req.content)}
