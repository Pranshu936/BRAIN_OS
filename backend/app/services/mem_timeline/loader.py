import json
import os


class Event:
    def __init__(self, timestamp, text, app, window):
        self.timestamp = timestamp
        self.text = text
        self.app = app
        self.window = window


IGNORE_URLS = [
    "warmup.html",
    "chrome://",
    "about:blank",
    "newtab",
]


def should_ignore_browser(entry):
    url = entry.get("url", "").lower()

    return any(x in url for x in IGNORE_URLS)


def browser_to_text(entry):
    parts = []

    title = entry.get("title")
    description = entry.get("description")
    text = entry.get("text")
    url = entry.get("url")
    selected = entry.get("selected", [])

    if title:
        parts.append(f"Title: {title}")

    if description:
        parts.append(f"Description: {description}")

    if text:
        parts.append(f"Content: {text}")

    if selected:
        parts.append(f"Selected: {' '.join(selected)}")

    if url:
        parts.append(f"URL: {url}")

    return " | ".join(parts)


def detect_type(entry):

    if entry.get("entryType") == "terminal":
        return "TERMINAL"

    if entry.get("entryType") == "browser":
        return "BROWSER"

    if entry.get("entryType") == "file":
        return "FILE"

    return "UNKNOWN"


def normalize(entry):
    t = detect_type(entry)

    if t == "TERMINAL":
        return Event(
            timestamp=entry["timestamp"] / 1000,
            text=f"Terminal: {entry.get('command', '')}",
            app="Terminal",
            window=entry.get("cwd")
        )

    elif t == "BROWSER":

        if should_ignore_browser(entry):
            return None

        browser_text = browser_to_text(entry)

        return Event(
            timestamp=entry["timestamp"] / 1000,
            text=browser_text[:1000],
            app="Browser",
            window=entry.get("title", "browser")
        )

    elif t == "FILE":
        return Event(
            timestamp=entry["timestamp"] / 1000,
            text=f"{entry.get('action', 'FILE')}: {entry.get('path', '')}",
            app="Explorer",
            window=entry.get("path", "")
        )

    return None


def load_sessions(path="./data_log/session-events.json"):

    if not os.path.exists(path):
        print("No session file found")
        return []

    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    sessions = []


# modular patch i used for some temp shits

    # NEW FORMAT: Single session in dict with "session" key
    if isinstance(data, dict) and "session" in data:
        sessions.append(data["session"]["events"])
        return sessions

    # NEW FORMAT: List of sessions, each with "session" key
    if isinstance(data, list) and len(data) > 0 and isinstance(data[0], dict) and "session" in data[0]:
        for session_obj in data:
            sessions.append(session_obj["session"]["events"])
        return sessions

    # OLD FORMAT: List of events directly
    if isinstance(data, list):
        return [data]

    return sessions