def detect_session_type_counts(session):
    counts = {
        "coding": 0,
        "browsing": 0,
        "writing": 0
    }

    for i in session:

        if i.get("command"):
            counts["coding"] += 1

        elif i.get("type") == "BROWSER_CONTEXT":
            counts["browsing"] += 1

        elif i.get("type") in ["CREATED", "MODIFIED" , "DELETED"]:
            counts["writing"] += 1

    return counts


def decide_session_type(counts):
    total = sum(counts.values())
    if total == 0:
        return "browsing"

    main_type = max(counts, key=counts.get)
    main_ratio = counts[main_type] / total

    if main_ratio >= 0.6:
        return main_type
    else:
        return "mixed"