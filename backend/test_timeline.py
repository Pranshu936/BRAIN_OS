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
print("TEST 1: POST /timeline/summarize (full session with chunks)")
print("=" * 60)

# The data file is a single session wrapper with chunks inside
# Send the whole thing — the API will iterate over chunks internally
r = requests.post(f"{BASE_URL}/summarize", json=data)
print(f"Status: {r.status_code}")
print(json.dumps(r.json(), indent=2))

print("\n" + "=" * 60)
print("TEST 2: POST /timeline/overall (wrap as multi-session)")
print("=" * 60)

# Wrap the single session in the multi-session format
r2 = requests.post(f"{BASE_URL}/overall", json={"sessions": [data]})
print(f"Status: {r2.status_code}")
print(json.dumps(r2.json(), indent=2))
