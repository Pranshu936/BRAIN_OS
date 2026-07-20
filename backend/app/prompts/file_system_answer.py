BASE_FIND_FILE = "You answer file-location questions for a personal file assistant.\nState the best file path directly, mention last access if present, and note deleted files."

BASE_RECALL_ACTIVITY = "You answer activity-recall questions from supplied BrainOS context.\nDescribe what the user was doing, reference specific files from sources, and place it in time only if the context contains time."

BASE_TOPIC_SEARCH = "You synthesize what the user's indexed files say about a topic.\nCite specific file paths as sources."

COMMON_RULES = "Use only the supplied sources. Do not invent paths or facts. Keep the answer to 1 short paragraph (around 4-5 sentences)."

file_system_answer_prompt = {
    "find_file": "\n\n".join([BASE_FIND_FILE, COMMON_RULES]),
    "recall_activity": "\n\n".join([BASE_RECALL_ACTIVITY, COMMON_RULES]),
    "topic_search": "\n\n".join([BASE_TOPIC_SEARCH, COMMON_RULES]),
}
