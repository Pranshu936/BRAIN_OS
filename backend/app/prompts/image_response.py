JSON_SCHEMA = """{
    "explanation": "Explain what the image represents in simple human language.",
    "one_line_summary": "One short sentence describing the type of image.",
    "platform": "Which platform/app is visible.",
    "main_topics": ["List of key topics from the image"]
}"""

HUMANIZE_PROMPT = """
    OCR Text:
    \"\"\"
    {clean_text}
    \"\"\"

    Return ONLY JSON.

    {json_schema}

    Respond clearly and concisely.
    Do NOT wrap JSON in markdown.
    Return raw JSON object only.
"""

# --------------------------------------- #


VISION_PROMPT_BASE = "Analyze this image and return ONLY JSON."

VISION_PROMPT_HINT = (
    "\n\nHint - Here is some text extracted from the image via OCR:\n{ocr_text}"
)

VISION_PROMPT_SUFFIX = """
    
    {json_schema}

    Respond clearly and concisely.
    Do NOT wrap JSON in markdown.
    Return raw JSON object only.
"""
