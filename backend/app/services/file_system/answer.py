import logging

from groq import Groq

from app.core.config import settings
from app.schemas.file_system import QueryAnswerRequest

logger = logging.getLogger(__name__)


SYSTEM_PROMPTS = {
    "find_file": """You answer file-location questions for a personal file assistant.
State the best file path directly, mention last access if present, and note deleted files.
Use only the supplied sources. Do not invent paths or facts. Keep the answer under 200 tokens.""",
    "recall_activity": """You answer activity-recall questions from supplied BrainOS context.
Describe what the user was doing, reference specific files from sources, and place it in time only if the context contains time.
Use only supplied sources. Keep the answer under 200 tokens.""",
    "topic_search": """You synthesize what the user's indexed files say about a topic.
Cite specific file paths as sources. Use only supplied sources and be concise.
Keep the answer under 200 tokens.""",
}


def generate_query_answer(req: QueryAnswerRequest) -> str:
    if not settings.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is not set")

    client = Groq(api_key=settings.GROQ_API_KEY)
    system_prompt = SYSTEM_PROMPTS.get(req.intent, SYSTEM_PROMPTS["topic_search"])
    context = _build_context(req)

    response = client.chat.completions.create(
        model=settings.GROQ_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": context},
        ],
        temperature=0.15,
        max_tokens=200,
    )

    answer = response.choices[0].message.content.strip()
    logger.info("[query-answer] %s -> %r", req.intent, answer[:80])
    return answer


def _build_context(req: QueryAnswerRequest) -> str:
    result_lines = []
    for index, result in enumerate(req.results[:3], start=1):
        deleted = f" deleted on {result.deleted_at}" if result.deleted else ""
        passage = (result.passage or "").replace("\n", " ")[:700]
        result_lines.append(
            f"{index}. {result.path} - {result.summary or 'No summary'} - "
            f"last accessed {result.last_accessed or 'unknown'}{deleted}\n"
            f"Relevant passage: {passage}"
        )

    time_range = req.time_range or "not applicable"
    expansion_note = "Query expansion was used." if req.expanded else "No query expansion was used."
    return f"""Query: {req.query}
Intent: {req.intent}
Time range searched: {time_range}
Confidence: {req.confidence}
{expansion_note}

Top results:
{chr(10).join(result_lines)}

Answer with only facts grounded in these results."""
