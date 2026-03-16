import google.generativeai as genai
from app.services.ocr_model.normalize import llm_parse
from app.core.config import settings

GAPI_KEY = settings.GAPI_KEY

genai.configure(api_key=GAPI_KEY)

model = genai.GenerativeModel("gemini-flash-latest")


def humanize_response(clean_text):

    prompt = f"""

    OCR Text:
    \"\"\"
    {clean_text}
    \"\"\"

    Return ONLY JSON.

    {{
        "explanation": "Explain what the image represents in simple human language.",
        "one_line_summary": "One short sentence describing the type of image.",
        "platform": "Which platform/app is visible.",
        "main_topics": ["List of key topics from the image"]
    }}

    Respond clearly and concisely.
    Do NOT wrap JSON in markdown.
    Return raw JSON object only.
    """

    response = model.generate_content(prompt)
    result = response.text
    return llm_parse(result)