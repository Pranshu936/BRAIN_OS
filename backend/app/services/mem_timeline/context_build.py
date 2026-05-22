IGNORE_WORDS = [
    "warmup",
    "chrome://",
    "new tab",
]


def clean_browser_text(text):

    text = text.replace("\n", " ")
    text = " ".join(text.split())

    return text[:1200]


def extract_context(session):
    texts = []

    for entry in session:

        entry_type = entry.get("entryType")

        # TERMINAL
        if entry_type == "terminal":

            cmd = entry.get("command", "").strip()

            if cmd:
                texts.append(f"Terminal: {cmd}")

        # BROWSER
        elif entry_type == "browser":

            title = entry.get("title", "")
            description = entry.get("description", "")
            text = entry.get("text", "")
            url = entry.get("url", "")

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
                texts.append(f"Browser: {combined}")

        # FILE EVENTS
        elif entry_type == "file":

            action = entry.get("action", "MODIFIED")
            path = entry.get("path", "")

            texts.append(f"{action}: {path}")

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

    return cleaned[:50]


def build_context(session):

    texts = extract_context(session)

    texts = filter_context(texts)

    return "Session Activity:\n" + "\n".join(texts)