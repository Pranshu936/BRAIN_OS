import re

def clean_ocr_text(text):
    text = re.sub(r'\b\d+\b', '', text)
    text = re.sub(r'[^\x00-\x7F]+', '', text)
    text = re.sub(r'\n+', '\n', text)
    text = text.strip()
    return text

# clean_text = clean_ocr_text(raw_text)
# print(clean_text)


import json

def llm_parse(response_text):
    cleaned = re.sub(r'```json|```', '', response_text).strip()

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        # Fallback: try to extract a JSON block using regex if the LLM added conversational text
        match = re.search(r'\{.*\}', cleaned, re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group(0))
            except json.JSONDecodeError:
                parsed = None
        else:
            parsed = None
            
    # Ultimate fallback if completely unparseable
    if not parsed:
        parsed = {
            "explanation": "Image analyzed, but the AI returned an unparseable response.",
            "one_line_summary": "Processed image (unparseable output).",
            "platform": "Unknown",
            "main_topics": []
        }

    if isinstance(parsed, list):
        return parsed[0] if parsed else {}

    return parsed
