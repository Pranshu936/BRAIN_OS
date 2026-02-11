from fastapi import APIRouter
from pydantic import BaseModel
from services.llm_service_hf import infer_semantic_text
from services.embedding_service_hf import get_embedding_model

router = APIRouter()

class TextRequest(BaseModel):
    content: str

@router.post("/infer")
def infer_semantic(req: TextRequest):
    return {"summary": infer_semantic_text(req.content)}

@router.post("/embed")
def text_embedding(req: TextRequest):
    return {"embedding": get_embedding_model(req.content)}
