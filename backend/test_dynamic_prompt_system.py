import os
import sys
import time
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8000"

CASES_TO_TEST = [
    {
        "name": "Davangere Murder Case",
        "description": "A murder occurred in a dark alleyway behind the cloth market in Davangere, Karnataka at 23:14 IST. The accused, Anand Verma, was seen fleeing the scene wearing a dark jacket. Forensic team recovered blood drops and CCTV captured blurred motion.",
        "preferred_side": "defense",
        "difficulty": "intermediate"
    },
    {
        "name": "Ancestral Property Dispute",
        "description": "Contested ancestral agricultural land partition in Survey No. 49/1B, Mysore, Karnataka. Elder brother claims full title based on an alleged registered gift deed from 2018, while younger brother disputes execution under Section 122 and 126 Transfer of Property Act.",
        "preferred_side": "plaintiff",
        "difficulty": "intermediate"
    },
    {
        "name": "Bengaluru Cybercrime Case",
        "description": "Unauthorized root server access and proprietary source code exfiltration from a cloud data center in Whitefield, Bengaluru at 02:45 IST via compromised SSH bastion. Digital forensics detected unauthorized file tarball transfer from IP 198.51.100.42.",
        "preferred_side": "defense",
        "difficulty": "expert"
    }
]

def make_request(endpoint, data=None):
    url = f"{BASE_URL}{endpoint}"
    req_data = json.dumps(data).encode("utf-8") if data else None
    headers = {"Content-Type": "application/json"} if data else {}
    req = urllib.request.Request(url, data=req_data, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode())

def run_test():
    print("=" * 70)
    print("TESTING DYNAMIC PROMPT SYSTEM & PROMPT.MD INTEGRATION")
    print("=" * 70)

    generated_cases = []

    for idx, case_input in enumerate(CASES_TO_TEST, 1):
        print(f"\n[{idx}/3] Generating Case: {case_input['name']}")
        payload = {
            "description": case_input["description"],
            "preferred_side": case_input["preferred_side"],
            "difficulty": case_input["difficulty"]
        }
        res = make_request("/api/custom-cases/generate-all", payload)
        case_id = res.get("id") or res.get("case_id")
        title = res.get("title")
        evidence_count = len(res.get("evidence", []))
        print(f"  -> Created Case ID: {case_id}")
        print(f"  -> Title: {title}")
        print(f"  -> Total Exhibits: {evidence_count}")
        generated_cases.append((case_input["name"], case_id, res))

    print("\nWaiting for media generation to process through ComfyUI & FFmpeg...")
    # Monitor media generation status
    for name, case_id, _ in generated_cases:
        print(f"\nMonitoring Media Generation for: {name} ({case_id})")
        start_time = time.time()
        while time.time() - start_time < 300:
            status_res = make_request(f"/api/custom-cases/{case_id}/media-status")
            status = status_res.get("status")
            progress = status_res.get("progress", 0)
            completed_items = status_res.get("completed_items", 0)
            total_items = status_res.get("total_items", 0)
            print(f"  Status: {status} | Progress: {progress}% ({completed_items}/{total_items})")
            if status in ("completed", "error"):
                break
            time.sleep(5)

    print("\n" + "=" * 70)
    print("ALL GENERATIONS COMPLETED OR REACHED FINAL STATE")
    print("=" * 70)

if __name__ == "__main__":
    run_test()
