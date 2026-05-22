import requests
import json
import os

BASE_URL = "http://127.0.0.1:8000/api/v1/timeline"
DATA_FILE = "app/services/mem_timeline/data_log/session-events.json"

if not os.path.exists(DATA_FILE):
    print(f"Error: Could not find {DATA_FILE}")
    exit(1)

with open(DATA_FILE, "r", encoding="utf-8") as f:
    data = json.load(f)

print("=" * 60)
print("TEST 1: POST /timeline/summarize (Looping all individual sessions)")
print("=" * 60)

for i, session_data in enumerate(data):
    print(f"\n--- Processing Session {i + 1} ({session_data['session']['id']}) ---")
    r = requests.post(f"{BASE_URL}/summarize", json=session_data)
    print(f"Status: {r.status_code}")
    print(json.dumps(r.json(), indent=2))

print("\n" + "=" * 60)
print("TEST 2: POST /timeline/overall (All sessions)")
print("=" * 60)

# Pass all session wrappers in the "sessions" list
r2 = requests.post(f"{BASE_URL}/overall", json={"sessions": data})
print(f"Status: {r2.status_code}")
print(json.dumps(r2.json(), indent=2))
