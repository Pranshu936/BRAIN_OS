import traceback
import logging
from json import JSONDecodeError
from typing import Optional
from app.schemas.file_system import SummaryResponse
from app.services.file_system.embedding import get_embedding_model
from app.services.ocr_model.LLMI import humanize_response, vision_summarize
from app.services.ocr_model.normalize import clean_ocr_text
from fastapi import APIRouter, UploadFile, File
from fastapi.responses import JSONResponse
import requests
from app.core.config import settings
from app.core.errorState import ErrorState

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/image", tags=["Image"])

OCR_URL = "https://api.ocr.space/parse/image"
OCR_PAYLOAD = {
    "apikey": settings.OCR_API_KEY,
    "language": "eng",
    "isOverlayRequired": "false",
}

# ── MIME helpers ──────────────────────────────────────────────────────────────

from io import BytesIO
from PIL import Image


def _compress_image_bytes(raw_bytes: bytes) -> bytes:
    # Resizes and compresses an image to fit inside API payload limits.
    img = Image.open(BytesIO(raw_bytes))
    if img.mode != "RGB":
        img = img.convert("RGB")

    # Resize down to max 1024x1024
    img.thumbnail((1024, 1024), Image.Resampling.LANCZOS)

    # Save as compressed JPEG
    buffer = BytesIO()
    img.save(buffer, format="JPEG", quality=85)
    return buffer.getvalue()


_EXT_TO_MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".webp": "image/webp",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".svg": "image/svg+xml",
}


def _resolve_mime(upload: UploadFile) -> str:
    # Best-effort MIME type from the upload metadata or filename.
    if upload.content_type and upload.content_type != "application/octet-stream":
        return upload.content_type
    if upload.filename:
        ext = (
            "." + upload.filename.rsplit(".", 1)[-1].lower()
            if "." in upload.filename
            else ""
        )
        return _EXT_TO_MIME.get(ext, "image/png")
    return "image/png"


# ── OCR helper ────────────────────────────────────────────────────────────────


def _try_ocr(filename: str, file_bytes: bytes, content_type: str) -> Optional[str]:
    # Attempt OCR; return cleaned text or None if no text was found.
    try:
        response = requests.post(
            OCR_URL,
            files={"file": (filename, file_bytes, content_type)},
            data=OCR_PAYLOAD,
            timeout=settings.REQUEST_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        result = response.json()

        if result.get("IsErroredOnProcessing"):
            logger.warning("OCR processing error: %s", result.get("ErrorMessage"))
            return None

        parsed_results = result.get("ParsedResults") or []
        if not parsed_results:
            return None

        raw_text = parsed_results[0].get("ParsedText", "")
        cleaned = clean_ocr_text(raw_text)
        return cleaned if cleaned else None

    except Exception as e:
        logger.warning("OCR attempt failed (non-fatal): %s", e)
        return None


# ── Endpoint ──────────────────────────────────────────────────────────────────


@router.post("/summarize")
async def analyze_image(image: UploadFile = File(...)):
    try:
        raw_bytes = await image.read()

        # Compress the image instantly
        compressed_bytes = _compress_image_bytes(raw_bytes)

        filename = "image.jpg"
        mime_type = "image/jpeg"

        ocr_text = _try_ocr(filename, compressed_bytes, mime_type)

        if ocr_text and len(ocr_text) > 150:
            # Text found → OCR + LLM text interpretation
            logger.info("Image has dense text, using OCR + LLM path")
            image_data = humanize_response(ocr_text)
        else:
            # No text or sparse text → send image directly to Vision LLM
            logger.info("Image has sparse or no text, using Vision LLM path")
            image_data = vision_summarize(
                compressed_bytes, mime_type, ocr_text=ocr_text
            )

        summary = image_data["one_line_summary"]
        embedding = get_embedding_model(summary)

        success_res = ErrorState(success=True, message="Image analyzed successfully", status_code=200, summary=summary, embedding=embedding)
        return JSONResponse(status_code=200, content=success_res.to_dict())

    except Exception as e:
        traceback.print_exc()
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())
