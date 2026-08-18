BASE_INSTRUCTION = "You are analyzing a single chunk of user activity captured by BrainOS."

FORMAT_INSTRUCTIONS = """Return ONLY in this exact format:

Title: <specific title describing what the user was doing>
ChunkType: <coding|browsing|writing|mixed|idle>
Summary: <2-3 line summary of the activity>
Importance: <0-1 number>"""

GENERAL_RULES = """Rules:
- NEVER return markdown
- NEVER add extra sections
- Mention actual platforms/tools/filenames
- Be concise but descriptive
- Infer user intent from events, apps, and file activity
- Consider which apps had the most focus time"""

SCORING_GUIDE = """Importance Rules:
0.9-1.0 → deep coding/building/debugging
0.7-0.9 → productive engineering/learning
0.5-0.7 → focused browsing/research
0.2-0.5 → casual browsing
0.0-0.2 → passive entertainment/idle"""

CHUNK_TYPE_GUIDE = """ChunkType Rules:
- 'coding' → IDE/editor focused, file edits, terminal commands
- 'browsing' → browser dominant, web research, reading docs
- 'writing' → document editing, note-taking, email composing
- 'mixed' → combination of multiple activity types
- 'idle' → minimal activity, mostly unfocused"""

DYNAMIC_CONTEXT = """Activity Data:
{context}"""

memory_chunk_prompt = "\n\n".join([
    BASE_INSTRUCTION,
    FORMAT_INSTRUCTIONS,
    GENERAL_RULES,
    SCORING_GUIDE,
    CHUNK_TYPE_GUIDE,
    DYNAMIC_CONTEXT
])
