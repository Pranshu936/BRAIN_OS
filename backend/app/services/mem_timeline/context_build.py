IGNORE_WORDS = [
    "warmup",
    "chrome://",
    "new tab",
]

# App categories for classification
CODING_APPS = [
    "visual studio code",
    "intellij",
    "pycharm",
    "webstorm",
    "android studio",
    "sublime text",
    "atom",
    "vim",
    "neovim",
]

BROWSER_APPS = [
    "google chrome",
    "firefox",
    "microsoft edge",
    "brave browser",
    "safari",
    "opera",
]

COMMUNICATION_APPS = [
    "whatsapp",
    "discord",
    "slack",
    "telegram",
    "microsoft teams",
    "zoom",
]

DEV_TOOL_APPS = [
    "postman",
    "docker desktop",
    "pgadmin",
    "mongodb compass",
    "redis insight",
    "github desktop",
    "gitkraken",
    "warp",
    "windows terminal",
]

DESIGN_APPS = [
    "figma",
    "adobe xd",
    "sketch",
    "canva",
    "photoshop",
]

AI_APPS = [
    "antigravity",
    "chatgpt",
    "cursor",
    "copilot",
]


def clean_browser_text(text):

    text = text.replace("\n", " ")
    text = " ".join(text.split())

    return text[:1200]


def classify_app(app_name):
    """Classify an app into a category based on its name."""
    
    name = app_name.lower()

    for app in CODING_APPS:
        if app in name:
            return "coding"

    for app in DEV_TOOL_APPS:
        if app in name:
            return "dev_tool"

    for app in BROWSER_APPS:
        if app in name:
            return "browser"

    for app in COMMUNICATION_APPS:
        if app in name:
            return "communication"

    for app in DESIGN_APPS:
        if app in name:
            return "design"

    for app in AI_APPS:
        if app in name:
            return "ai_tool"

    return "other"


def extract_context(session_data):
    """Extract context from a session dict (new format with events + apps)."""

    texts = []
    events = session_data.get("events", [])
    apps = session_data.get("apps", [])
    metadata = session_data.get("metadata", {})

    # ---------- Regular events (terminal, browser, file) ----------

    for entry in events:

        entry_type = entry.get("entryType")

        # TERMINAL
        if entry_type == "terminal":

            cmd = entry.get("command", "").strip()

            # Skip VS Code shell integration commands
            if "shellIntegration" in cmd:
                continue

            if cmd:
                texts.append(f"Terminal: {cmd}")

        # BROWSER
        elif entry_type == "browser":

            title = entry.get("title", "")
            description = entry.get("description", "")
            text = entry.get("text", "")
            url = entry.get("url", "")
            duration = entry.get("duration", 0)

            combined = f"""
            Title: {title}
            Description: {description}
            Content: {text}
            URL: {url}
            """

            combined = clean_browser_text(combined)

            if any(x in combined.lower() for x in IGNORE_WORDS):
                continue

            if len(combined.strip()) > 20:
                duration_str = f" ({duration}s)" if duration else ""
                texts.append(f"Browser{duration_str}: {combined}")

        # FILE EVENTS
        elif entry_type == "file":

            action = entry.get("type", entry.get("action", "MODIFIED"))
            path = entry.get("path", "")
            name = entry.get("name", "")

            display = name if name else path
            texts.append(f"{action}: {display}")

    # ---------- App events (new format) ----------

    if apps:
        app_summary_parts = []

        for app in apps:
            app_name = app.get("appName", "")
            title = app.get("title", "")
            focus_time = app.get("focusTime", 0)
            duration = app.get("durationSeconds", 0)
            state = app.get("state", "")

            # Skip system noise
            if app_name in [
                "Windows Shell Experience Host",
                "SearchHost.exe",
                "Windows Explorer",
            ]:
                continue

            # Skip apps with minimal focus
            # if focus_time < 2000:  # less than 2 seconds
            #     continue

            focus_min = round(focus_time / 60000, 1)
            dur_min = round(duration / 60, 1) if duration else 0

            category = classify_app(app_name)
            app_summary_parts.append(
                f"App [{category}]: {app_name} - \"{title}\" (focus: {focus_min}min, active: {dur_min}min)"
            )

        if app_summary_parts:
            texts.append("--- Active Applications ---")
            texts.extend(app_summary_parts)

    # ---------- Project metadata ----------

    dominant_dir = metadata.get("dominantDir")
    if dominant_dir:
        texts.append(f"Project Directory: {dominant_dir}")

    dirs = metadata.get("dirs", [])
    if dirs:
        texts.append(f"Working Directories: {', '.join(dirs)}")

    return texts


def filter_context(texts):

    cleaned = []

    seen = set()

    for t in texts:

        if t in seen:
            continue

        seen.add(t)

        if len(t.strip()) > 10:
            cleaned.append(t)

    return cleaned[:80]  # bumped from 50 to 80 to accommodate app events


def build_context(session_data):

    texts = extract_context(session_data)

    texts = filter_context(texts)

    return "Session Activity:\n" + "\n".join(texts)