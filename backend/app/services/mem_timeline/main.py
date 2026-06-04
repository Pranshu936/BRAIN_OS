from app.services.mem_timeline.loader import load_sessions
from app.services.mem_timeline.summary import summarize
from app.services.mem_timeline.hierarchical_summary import generate_final_summary

import json
import os

# Resolve path relative to this file so CWD doesn't matter
DATA_DIR = os.path.join(os.path.dirname(__file__), "data_log")

sessions = load_sessions(DATA_DIR)

print("Number of chunks loaded:", len(sessions))

for i, session_data in enumerate(sessions):
    chunk_idx = session_data.get("chunk_index", i)
    reason = session_data.get("reason", "")
    print(f"\n--- Chunk {chunk_idx} (reason: {reason}) ---")
    print(f"    Events: {len(session_data.get('events', []))}")
    print(f"    Apps: {len(session_data.get('apps', []))}")
    print(f"    Project: {session_data.get('metadata', {}).get('dominantDir', 'N/A')}")

    result = summarize(session_data)

    print(json.dumps(result, indent=2))


print("\n--- Final Overall Summary ---")

final_result = generate_final_summary(sessions)

print(json.dumps(final_result, indent=2))
