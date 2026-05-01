import traceback
import logging
from json import JSONDecodeError
from app.schemas.file_system import SummaryResponse
from app.services.file_system.embedding import get_embedding_model
from app.services.ocr_model.LLMI import humanize_response
from app.services.ocr_model.normalize import clean_ocr_text
from fastapi import APIRouter, UploadFile, File, HTTPException
import requests
from app.core.config import settings

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/image", tags=["Image"])

url = "https://api.ocr.space/parse/image"
payload = {
    "apikey": settings.OCR_API_KEY,
    "language": "eng",
    "isOverlayRequired": "false",
}


@router.post("/summarize", response_model=SummaryResponse)
async def analyze_image(image: UploadFile = File(...)):
    try:
        response = requests.post(
            url,
            files={"file": (image.filename, image.file, image.content_type)},
            data=payload,
            timeout=settings.REQUEST_TIMEOUT_SECONDS,
        )
        try:
            response.raise_for_status()
        except requests.HTTPError as e:
            logger.warning("OCR service HTTP error: status=%s body=%s", response.status_code, response.text[:500])
            raise HTTPException(status_code=502, detail=f"OCR service HTTP error: {e}")

        result = response.json()
        if result.get("IsErroredOnProcessing"):
            error_message = result.get("ErrorMessage") or result.get("ErrorDetails") or "OCR processing failed"
            if isinstance(error_message, list):
                error_message = "; ".join(str(message) for message in error_message)
            logger.warning("OCR processing error: %s", error_message)
            raise HTTPException(status_code=502, detail=str(error_message))

        parsed_results = result.get("ParsedResults") or []
        if not parsed_results:
            raise HTTPException(status_code=422, detail="No readable text was found in the image")

        text = parsed_results[0].get("ParsedText", "")
        
        cleaned_text = clean_ocr_text(text)
        if not cleaned_text:
            raise HTTPException(status_code=422, detail="No readable text was found in the image")

        image_data = humanize_response(cleaned_text)
        summary = image_data["one_line_summary"]
        embedding = get_embedding_model(summary)
        
        return SummaryResponse(summary=summary, embedding=embedding)
    except HTTPException:
        raise
    except JSONDecodeError:
        raise HTTPException(status_code=502, detail="OCR service returned an invalid response")
    except requests.RequestException as e:
        raise HTTPException(status_code=502, detail=f"OCR service request failed: {e}")
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
