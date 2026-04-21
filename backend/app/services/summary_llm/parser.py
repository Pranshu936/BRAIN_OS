def parse_llm_response(response: str) -> dict:
    data = {
        "title": "",
        "summary": "",
        "importance": 0.5,
    }

    for line in response.split("\n"):
        line = line.strip()
        if not line:
            continue

        # strip markdown bold like **Title**
        line = line.replace("*", "").strip()

        if line.lower().startswith("title"):
            data["title"] = line.split(":", 1)[1].strip()
        elif line.lower().startswith("summary"):
            data["summary"] = line.split(":", 1)[1].strip()
        elif line.lower().startswith("importance"):
            try:
                value = line.split(":", 1)[1].strip().split()[0]
                data["importance"] = float(value)
            except Exception:
                data["importance"] = 0.5

    # fallback safety
    if not data["title"]:
        data["title"] = "User Activity Session"
    if not data["summary"]:
        data["summary"] = "User performed various activities."

    return data
