def _sanitize(text: str) -> str:
    """Strip lone surrogate characters that are invalid UTF-8.

    Windows terminal output can contain bytes decoded via surrogateescape
    (e.g. \udc81). These pass through Python strings fine but cause
    UnicodeEncodeError when the Groq client encodes the prompt as UTF-8 JSON.
    Round-tripping through UTF-8 with 'replace' removes them safely.
    """
    return text.encode("utf-8", errors="replace").decode("utf-8")


def extract_context(session):
    texts = []

    for entry in session:
        if "command" in entry:
            texts.append(f"Terminal: {_sanitize(entry['command'])}")

        elif entry.get("type") == "BROWSER_CONTEXT":
            text = _sanitize(entry.get("text", ""))

            clean = text.replace("\n", " ")
            clean = " ".join(clean.split())
            clean = clean[:500]

            if clean:
                texts.append(f"Browser: {clean}")

        elif entry.get("type") in ["CREATED", "MODIFIED"]:
            texts.append(f"{entry['type']}: {_sanitize(entry.get('name', ''))}")

    return texts


def filter_context(texts):
    return [t for t in texts if len(t.strip()) > 5][:30]


def build_context(session):
    texts = extract_context(session)
    texts = filter_context(texts)
    return "Session Activity:\n" + "\n".join(texts)
