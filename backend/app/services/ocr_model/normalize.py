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

    parsed = json.loads(cleaned)

    if isinstance(parsed, list):
        return parsed[0] if parsed else {}

    return parsed
