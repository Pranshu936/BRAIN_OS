from app.services.mem_timeline.context_build import classify_app
# from context_build import classify_app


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


def detect_session_type_counts(session_data):
    """Accepts the new session dict format with events, apps, metadata."""

    counts = {
        "coding": 0,
        "browsing": 0,
        "writing": 0,
        "mixed": 0,
        "entertainment": 0,
        "communication": 0,
    }

    events = session_data.get("events", [])
    apps = session_data.get("apps", [])

    # ---------- Score from regular events ----------

    for entry in events:

        entry_type = entry.get("entryType")

        # TERMINAL = coding
        if entry_type == "terminal":
            cmd = entry.get("command", "")
            # Skip VS Code shell integration
            if "shellIntegration" in cmd:
                continue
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

    # ---------- Score from app events (new format) ----------

    for app in apps:
        app_name = app.get("appName", "")
        focus_time = app.get("focusTime", 0)

        # # Skip apps with minimal focus
        # if focus_time < 2000:
        #     continue

        category = classify_app(app_name)

        # Weight by focus time (more focus = stronger signal)
        weight = 1
        if focus_time > 60000:   # > 1 min
            weight = 2
        if focus_time > 300000:  # > 5 min
            weight = 3

        if category == "coding":
            counts["coding"] += 3 * weight

        elif category == "dev_tool":
            counts["coding"] += 2 * weight

        elif category == "ai_tool":
            counts["coding"] += 2 * weight

        elif category == "browser":
            # Browser app itself doesn't tell us much,
            # browser events above already scored content
            pass

        elif category == "communication":
            counts["communication"] += 2 * weight

        elif category == "design":
            counts["writing"] += 2 * weight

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
        "communication",
        "browsing"
    ]

    for p in priority:
        if counts[p] == top_score:
            return p

    return top_type