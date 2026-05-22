from app.services.mem_timeline.loader import load_sessions
from app.services.mem_timeline.summary import summarize
from app.services.mem_timeline.hierarchical_summary import generate_final_summary

import json

sessions = load_sessions("./data_log/session-events.json")

print("Number of sessions:", len(sessions))

for i, session in enumerate(sessions):
    print(f"\n--- Session {i} ---")

    result = summarize(session)

    print(json.dumps(result, indent=2))
    

print("\n--- Final Overall Summary ---")

final_result = generate_final_summary(sessions)

print(json.dumps(final_result, indent=2))





