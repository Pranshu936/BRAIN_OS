from fastapi import APIRouter
from app.schemas.context import ContextRequest
from sqlalchemy.ext.asyncio import AsyncSession


router = APIRouter(prefix="/browser", tags=["Context"])


@router.post("/context")
async def save_context(context: ContextRequest):
    print("What i got in backend \n", context)
