import json
import sys
import urllib.error
import urllib.request
from session_type import decide_session_type, detect_session_type_counts

def backend_call(session):
    request = urllib.request.Request(
        "https://brain-os-t76v.onrender.com/api/v1/session/summary",
        data=json.dumps({"session": session}).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        body = json.loads(response.read().decode("utf-8"))
    return body

def summarize(session):
    counts = detect_session_type_counts(session)
    llm_response = backend_call(session)
    llm_response["sessionType"] = decide_session_type(counts)

    return llm_response


def main():
    try:
        data = json.loads(sys.stdin.read())
        json.dump(summarize(data), sys.stdout, separators=(",", ":"))
        sys.stdout.write("\n")
        return 0
    except json.JSONDecodeError:
        json.dump({"error": "Invalid JSON"}, sys.stdout, separators=(",", ":"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        json.dump(
            {"error": f"HTTP {exc.code} {exc.reason}", "details": body},
            sys.stdout,
            separators=(",", ":"),
        )
    except (KeyError, RuntimeError, urllib.error.URLError, TimeoutError) as exc:
        json.dump({"error": str(exc)}, sys.stdout, separators=(",", ":"))

    sys.stdout.write("\n")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
