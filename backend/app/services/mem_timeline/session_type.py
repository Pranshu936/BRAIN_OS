ENTERTAINMENT_KEYWORDS = [
    "anime",
    "youtube",
    "netflix",
    "spotify",
    "movie",
    "music",
    "episode",
    "watch",
    "stream",
    "video",
    "donghua",
    "crunchyroll",
    "prime video",
    "hotstar",
    "disney+",
    "tv show",
    "manga",
]

CODING_KEYWORDS = [
    "github",
    "leetcode",
    "codeforces",
    "vscode",
    "python",
    "npm",
    "git",
    "debug",
    "terminal",
    "stack overflow",
    "programming",
]

WRITING_KEYWORDS = [
    "docs",
    "notion",
    "google docs",
    "medium",
    "linkedin",
]

PRODUCTIVE_BROWSING_KEYWORDS = [
    "documentation",
    "tutorial",
    "guide",
    "research",
    "learning",
]


def contains_keywords(text, keywords):

    text = text.lower()

    return any(k in text for k in keywords)


def detect_session_type_counts(session):

    counts = {
        "coding": 0,
        "browsing": 0,
        "writing": 0,
        "mixed": 0,
        "entertainment": 0
    }

    for entry in session:

        entry_type = entry.get("entryType")

        # TERMINAL = coding
        if entry_type == "terminal":
            counts["coding"] += 3
            continue

        # FILE EVENTS = writing/coding
        if entry_type == "file":
            counts["writing"] += 2
            counts["coding"] += 1
            continue

        # BROWSER
        if entry_type == "browser":

            title = entry.get("title", "")
            description = entry.get("description", "")
            text = entry.get("text", "")
            url = entry.get("url", "")

            combined = f"{title} {description} {text} {url}".lower()

            # ENTERTAINMENT
            if contains_keywords(combined, ENTERTAINMENT_KEYWORDS):
                counts["entertainment"] += 3
                continue

            # CODING
            if contains_keywords(combined, CODING_KEYWORDS):
                counts["coding"] += 2
                continue

            # WRITING
            if contains_keywords(combined, WRITING_KEYWORDS):
                counts["writing"] += 2
                continue

            # PRODUCTIVE BROWSING
            if contains_keywords(combined, PRODUCTIVE_BROWSING_KEYWORDS):
                counts["browsing"] += 2
                continue

            # NORMAL BROWSING
            counts["browsing"] += 1

    return counts


def decide_session_type(counts):


    sorted_counts = sorted(
        counts.items(),
        key=lambda x: x[1],
        reverse=True
    )

    top_type, top_score = sorted_counts[0]
    second_type, second_score = sorted_counts[1]

    if top_score == 0:
        return "browsing"

    # strong dominant category
    if top_score >= second_score * 1.35:
        return top_type

    # special priorities
    priority = [
        "coding",
        "writing",
        "entertainment",
        "browsing"
    ]

    for p in priority:
        if counts[p] == top_score:
            return p

    return top_type