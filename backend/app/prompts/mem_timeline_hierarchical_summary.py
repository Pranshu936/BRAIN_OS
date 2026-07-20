CHUNK_BASE_INSTRUCTION = "You are analyzing multiple user sessions."

CHUNK_FORMAT = """Generate:

Title: <overall high level title>

Summary:
<overall combined summary>"""

CHUNK_RULES = """Focus on:
- repeated activities
- projects
- learning patterns
- technologies used
- progression of work

Just return the summary, do NOT include the individual session summaries in the output."""

CHUNK_DATA = """Sessions:
{text}"""

CHUNK_SUMMARY_PROMPT = "\n\n".join([
    CHUNK_BASE_INSTRUCTION,
    CHUNK_FORMAT,
    CHUNK_RULES,
    CHUNK_DATA
])

#----------------------------------------------------------#

FINAL_BASE_INSTRUCTION = "Generate a concise overall summary of the user's activity history."

FINAL_RULES = """Rules:
- single paragraph only
- highly informative
- short but meaningful
- mention repeated workflows/projects
- mention important technologies/tools
- infer main focus areas
- avoid generic wording
- avoid fluff
- sound like an intelligent activity recap"""

FINAL_DATA = """Activity Data:
{combined}"""

FINAL_SUMMARY_PROMPT = "\n\n".join([
    FINAL_BASE_INSTRUCTION,
    FINAL_RULES,
    FINAL_DATA
])
