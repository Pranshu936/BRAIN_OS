import json


def parse_llm_response(response):

    data = {
        "title": "",
        "summary": "",
        "importance": 0.5
    }

    for line in response.split("\n"):

        line = line.strip()

        if not line:
            continue

        line = line.replace("*", "").strip()

        lower = line.lower()

        try:

            if lower.startswith("title"):
                data["title"] = line.split(":", 1)[1].strip()

            elif lower.startswith("summary"):
                data["summary"] = line.split(":", 1)[1].strip()

            elif lower.startswith("importance"):

                value = (
                    line.split(":", 1)[1]
                    .strip()
                    .split()[0]
                )

                importance = float(value)

                importance = max(0.0, min(1.0, importance))

                data["importance"] = importance

        except:
            pass

    # FALLBACKS

    if not data["title"]:
        data["title"] = "Activity Session"

    if not data["summary"]:
        data["summary"] = "User performed various activities."

    return data


def parse_final_summary(response):

    try:

        data = json.loads(response)

        if isinstance(data, dict):

            return {
                "summary": data.get("summary", "").strip()
            }

    except:
        pass

    # fallback
    return {
        "summary": response.strip()
    }