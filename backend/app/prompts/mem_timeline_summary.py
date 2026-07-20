BASE_INSTRUCTION = "You are analyzing a user's activity session."

FORMAT_INSTRUCTIONS = """Return ONLY in this exact format:

Title: <specific title>
Summary: <2-3 line summary>
Importance: <0-1 number>"""

GENERAL_RULES = """Rules:
- NEVER return markdown
- NEVER add extra sections
- Mention actual platforms/tools
- Be concise but descriptive
- Infer user intent from browser titles, commands, and active applications
- Consider which apps had the most focus time"""

SCORING_GUIDE = """Importance Rules:
0.9-1.0 → deep coding/building/debugging
0.7-0.9 → productive engineering/learning
0.5-0.7 → focused browsing/research
0.2-0.5 → casual browsing
0.0-0.2 → passive entertainment"""

DYNAMIC_CONTEXT = """Session Type Detected:
{session_type}

Category Scores:
{counts}
{app_info}
{project_info}

Session Data:
{context}"""

SINGLE_SUMMARY = "\n\n".join([
    BASE_INSTRUCTION,
    FORMAT_INSTRUCTIONS,
    GENERAL_RULES,
    SCORING_GUIDE,
    DYNAMIC_CONTEXT
])
