import base64
from openai import OpenAI
from app.services.ocr_model.normalize import llm_parse
from app.core.config import settings

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=settings.OPEN_ROUTRE_KEY,
)

MODEL_NAME = "mistralai/ministral-3b-2512"

JSON_SCHEMA = """{
    "explanation": "Explain what the image represents in simple human language.",
    "one_line_summary": "One short sentence describing the type of image.",
    "platform": "Which platform/app is visible.",
    "main_topics": ["List of key topics from the image"]
}"""


def humanize_response(clean_text):
    """OCR text path: OpenRouter LLM interprets extracted text."""

    prompt = f"""
    OCR Text:
    \"\"\"
    {clean_text}
    \"\"\"

    Return ONLY JSON.

    {JSON_SCHEMA}

    Respond clearly and concisely.
    Do NOT wrap JSON in markdown.
    Return raw JSON object only.
    """

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
    )
    result = response.choices[0].message.content
    return llm_parse(result)


def vision_summarize(image_bytes: bytes, mime_type: str = "image/png"):
    """Vision path: OpenRouter directly analyzes the image when no OCR text is found.
    Note: The chosen model must support vision capabilities.
    """
    
    b64_image = base64.b64encode(image_bytes).decode("utf-8")
    data_url = f"data:{mime_type};base64,{b64_image}"

    prompt = f"""Analyze this image and return ONLY JSON.

    {JSON_SCHEMA}

    Respond clearly and concisely.
    Do NOT wrap JSON in markdown.
    Return raw JSON object only.
    """

    response = client.chat.completions.create(
        model="meta-llama/llama-3.2-11b-vision-instruct:free",
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": data_url}
                    }
                ]
            }
        ],
    )
    result = response.choices[0].message.content
    return llm_parse(result)