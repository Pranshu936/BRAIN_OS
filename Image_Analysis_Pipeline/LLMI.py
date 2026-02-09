import google.generativeai as genai
from normalize import llm_parse

genai.configure(api_key="AIzaSyAUjN-dwX47F3HgjbMswo11T-DATQqrxEo")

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