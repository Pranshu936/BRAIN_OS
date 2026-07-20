import base64
from openai import OpenAI
from app.services.ocr_model.normalize import llm_parse
from app.core.config import settings

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=settings.OPEN_ROUTRE_KEY,
)

MODEL_NAME = "openai/gpt-4o-mini"

from backend.app.prompts.image_response import (
    JSON_SCHEMA,
    HUMANIZE_PROMPT,
    VISION_PROMPT_BASE,
    VISION_PROMPT_HINT,
    VISION_PROMPT_SUFFIX
)


def humanize_response(clean_text):

    # OpenRouter LLM interprets extracted text
    prompt = HUMANIZE_PROMPT.format(
        clean_text=clean_text, 
        json_schema=JSON_SCHEMA
    )

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
    )
    result = response.choices[0].message.content
    return llm_parse(result)


# OpenRouter directly analyzes the image.
# Can also take ocr_text as a hint.
def vision_summarize(
    image_bytes: bytes, mime_type: str = "image/png", ocr_text: str = None
):

    b64_image = base64.b64encode(image_bytes).decode("utf-8")
    data_url = f"data:{mime_type};base64,{b64_image}"

    prompt = VISION_PROMPT_BASE

    if ocr_text:
        prompt += VISION_PROMPT_HINT.format(ocr_text=ocr_text)

    prompt += VISION_PROMPT_SUFFIX.format(json_schema=JSON_SCHEMA)

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            }
        ],
    )
    result = response.choices[0].message.content
    return llm_parse(result)
