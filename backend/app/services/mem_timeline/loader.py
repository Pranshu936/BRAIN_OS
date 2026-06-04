import json
import os
import glob


class Event:
    def __init__(self, timestamp, text, app, window, event_type="unknown", extra=None):
        self.timestamp = timestamp
        self.text = text
        self.app = app
        self.window = window
        self.event_type = event_type
        self.extra = extra or {}


IGNORE_URLS = [
    "warmup.html",
    "chrome://",
    "about:blank",
    "newtab",
]

# System apps to filter out from app events (noise)
SYSTEM_APPS = [
    "Windows Shell Experience Host",
    "SearchHost.exe",
    "Windows Explorer",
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
    entry_type = entry.get("entryType")

    if entry_type == "terminal":
        return "TERMINAL"

    if entry_type == "browser":
        return "BROWSER"

    if entry_type == "file":
        return "FILE"

    return "UNKNOWN"


def normalize(entry):
    t = detect_type(entry)

    # Use timestamp_ms if available (new format), else timestamp (old format)
    ts = entry.get("timestamp_ms", entry.get("timestamp", 0))

    if t == "TERMINAL":
        return Event(
            timestamp=ts / 1000,
            text=f"Terminal: {entry.get('command', '')}",
            app="Terminal",
            window=entry.get("cwd"),
            event_type="terminal"
        )

    elif t == "BROWSER":

        if should_ignore_browser(entry):
            return None

        browser_text = browser_to_text(entry)

        return Event(
            timestamp=ts / 1000,
            text=browser_text[:1000],
            app="Browser",
            window=entry.get("title", "browser"),
            event_type="browser",
            extra={"duration": entry.get("duration", 0)}
        )

    elif t == "FILE":
        # New format uses "type" (e.g., "MODIFIED"), old uses "action"
        action = entry.get("type", entry.get("action", "FILE"))
        path = entry.get("path", "")
        name = entry.get("name", os.path.basename(path))

        return Event(
            timestamp=ts / 1000,
            text=f"{action}: {path}",
            app="Explorer",
            window=path,
            event_type="file",
            extra={"name": name, "dir": entry.get("dir", "")}
        )

    return None


def normalize_app(app_entry):
    """Normalize an app event from a chunk's apps[] array into an Event."""

    app_name = app_entry.get("appName", "")

    # Skip system noise
    if app_name in SYSTEM_APPS:
        return None

    focus_time = app_entry.get("focusTime", 0)
    duration = app_entry.get("durationSeconds", 0)
    title = app_entry.get("title", "")
    state = app_entry.get("state", "")
    started_at = app_entry.get("startedAt", 0)

    # Only include apps that actually had focus time
    if focus_time <= 0:
        return None

    text = f"App: {app_name} | Window: {title} | Focus: {focus_time // 1000}s | Duration: {duration}s | State: {state}"

    return Event(
        timestamp=started_at / 1000,
        text=text,
        app=app_name,
        window=title,
        event_type="app",
        extra={
            "pid": app_entry.get("pid"),
            "path": app_entry.get("path", ""),
            "focusTime": focus_time,
            "durationSeconds": duration,
            "state": state,
        }
    )


def extract_events_from_chunks(chunks):
    """Flatten all events and apps from all chunks into a single list."""

    all_events = []

    for chunk in chunks:
        # Regular events (terminal, browser, file)
        events = chunk.get("events", [])
        all_events.extend(events)

    return all_events


def extract_apps_from_chunks(chunks):
    """Extract and deduplicate app entries across all chunks."""

    seen_app_ids = set()
    all_apps = []

    for chunk in chunks:
        apps = chunk.get("apps", [])
        for app in apps:
            app_id = app.get("id", "")
            if app_id and app_id in seen_app_ids:
                continue
            seen_app_ids.add(app_id)
            all_apps.append(app)

    return all_apps


def extract_metadata_from_chunks(chunks):
    """Extract dirs, files, and dominantDir from chunks."""

    all_dirs = set()
    all_files = set()
    dominant_dir = None

    for chunk in chunks:
        for d in chunk.get("dirs", []):
            all_dirs.add(d)
        for f in chunk.get("files", []):
            all_files.add(f)

        chunk_dominant = chunk.get("dominantDir")
        if chunk_dominant and not dominant_dir:
            dominant_dir = chunk_dominant

    return {
        "dirs": list(all_dirs),
        "files": list(all_files),
        "dominantDir": dominant_dir,
    }


def load_session_file(path):
    """Load a single session JSON file (new omkar format).
    
    Returns a LIST of session dicts — one per chunk.
    Each chunk becomes its own session with:
        - events, apps, metadata, chunk_id, startedAt, endedAt, reason
    """

    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    session = data.get("session", data)

    # New chunked format — split into one session per chunk
    if "chunks" in session:
        chunks = session["chunks"]
        chunk_sessions = []

        for idx, chunk in enumerate(chunks):
            events = chunk.get("events", [])
            apps = chunk.get("apps", [])

            metadata = {
                "dirs": chunk.get("dirs", []),
                "files": chunk.get("files", []),
                "dominantDir": chunk.get("dominantDir"),
            }

            chunk_sessions.append({
                "events": events,
                "apps": apps,
                "metadata": metadata,
                "session_id": session.get("id", ""),
                "chunk_index": idx,
                "chunk_id": chunk.get("id", ""),
                "startedAt": chunk.get("startedAt"),
                "endedAt": chunk.get("endedAt"),
                "reason": chunk.get("reason", ""),
                "status": data.get("status", "unknown"),
                "summary": data.get("summary", ""),
            })

        return chunk_sessions

    # Old flat format (session.events[] directly)
    events = session.get("events", [])
    return [{
        "events": events,
        "apps": [],
        "metadata": {
            "dirs": session.get("dirs", []),
            "files": session.get("files", []),
            "dominantDir": session.get("dominantDir"),
        },
        "session_id": session.get("id", ""),
        "chunk_index": 0,
        "chunk_id": session.get("id", ""),
        "startedAt": session.get("startedAt"),
        "endedAt": session.get("endedAt"),
        "reason": session.get("reason", ""),
        "status": data.get("status", "unknown"),
        "summary": data.get("summary", ""),
    }]


def load_sessions(path="./omkar"):
    """Load sessions from a directory of individual JSON files (new format)
    or from a single JSON array file (old format).
    
    Returns a list of session dicts — one per chunk.
    """

    # Directory of individual session files (new omkar format)
    if os.path.isdir(path):
        sessions = []
        json_files = sorted(glob.glob(os.path.join(path, "*.json")))

        for json_file in json_files:
            try:
                chunk_sessions = load_session_file(json_file)
                sessions.extend(chunk_sessions)
            except Exception as e:
                print(f"Error loading {json_file}: {e}")

        return sessions

    # Single file (old format or migrated)
    if not os.path.exists(path):
        print(f"No session file found at {path}")
        return []

    return load_session_file(path)