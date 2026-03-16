import traceback
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
import requests
from app.core.database import get_db
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.ocr_model.insert import insert_image
from app.core.config import settings
from app.core.auth_dependency import get_current_user

router = APIRouter(prefix="/image", tags=["Image"])

url = "https://api.ocr.space/parse/image"
payload = {
    "apikey": settings.OCR_API_KEY,
    "language": "eng",
    "isOverlayRequired": False,
}


@router.post("/insert-image")
async def analyze_image(image: UploadFile = File(...), user = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        response = requests.post(url, files={"file": (image.filename, image.file, image.content_type)}, data=payload)
        result = response.json()
        print("RESULT:", result)
        text = result["ParsedResults"][0]["ParsedText"]
        data = await insert_image(
            file_name=image.filename,
            text=text,
            path=f"{image.filename}",
            user_id=user.id,
            db=db
        )
        return data
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

