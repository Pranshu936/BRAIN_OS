BASE_INSTRUCTION = "You are analyzing a user's activity session."

FORMAT_INSTRUCTIONS = """Return ONLY in this format:

Title: <specific, meaningful title (mention actual platforms like GitHub, Google, remove.bg, etc)>
Summary: <2-3 lines describing what the user actually did>
Importance: <number between 0 and 1>"""

GENERAL_RULES = """Rules:
- Do NOT add extra sections.
- Title must NOT be generic (avoid "User Activity").
- Mention real platforms/tools if present."""

IMPORTANCE_RULES = """Importance Rules (VERY IMPORTANT):
- Importance is based on IMPACT and DEPTH of activity, NOT duration or number of actions.
- Do NOT judge importance based on platform (e.g., GitHub, browser).
- Judge based on what the user actually did."""

SCORING_GUIDE = """Scoring Guide:
- 0.8 - 1.0: Deep work (coding, building, debugging, creating content, editing files)
- 0.6 - 0.8: Productive tasks (learning, structured exploration, meaningful interaction)
- 0.3 - 0.6: Light exploration (searching, browsing with some intent)
- 0.0 - 0.3: Passive activity (scrolling, random navigation)

Important:
- A short but focused coding session = HIGH importance
- A long browsing session = LOW importance"""

# Compose the final prompt
PROMPT_TEMPLATE = "\n\n".join([
    BASE_INSTRUCTION,
    FORMAT_INSTRUCTIONS,
    GENERAL_RULES,
    IMPORTANCE_RULES,
    SCORING_GUIDE,
    "{context}"
])