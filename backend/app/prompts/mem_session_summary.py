BASE_INSTRUCTION = "You are summarizing an entire user work session from its individual chunk summaries."

FORMAT_INSTRUCTIONS = """Return ONLY in this exact format:

Title: <overall session title>
Summary: <3-5 line summary of the entire session>
Importance: <0-1 number, weighted average of chunk importances>"""

GENERAL_RULES = """Rules:
- NEVER return markdown
- NEVER add extra sections
- Combine chunk summaries into a coherent narrative
- Highlight the most significant activities
- Mention transitions between different types of work
- Be concise but comprehensive"""

SCORING_GUIDE = """Importance Rules:
0.9-1.0 → deeply productive session with significant output
0.7-0.9 → productive session with clear progress
0.5-0.7 → moderately productive, mix of work and browsing
0.2-0.5 → light session, mostly casual activity
0.0-0.2 → idle or minimal activity session"""

DYNAMIC_CONTEXT = """Chunk Summaries:
{chunks}"""

memory_session_prompt = "\n\n".join([
    BASE_INSTRUCTION,
    FORMAT_INSTRUCTIONS,
    GENERAL_RULES,
    SCORING_GUIDE,
    DYNAMIC_CONTEXT
])
