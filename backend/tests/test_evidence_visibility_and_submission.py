import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.data.cases import get_all_cases, get_case_by_id
from app.models.case import LawyerSide, DifficultyLevel
from app.models.trial import TrialPhase, SpeakerType

client = TestClient(app)

def test_predefined_case_evidence_visibility_and_submission():
    """Scenario 1: Predefined case evidence appears, is submitted, Judge admits it with verbal statement & trial record."""
    cases = get_all_cases()
    assert len(cases) > 0, "No cases found in registry"
    test_case = cases[0]
    assert len(test_case.evidence) > 0, f"Case {test_case.id} has no evidence items"

    # Create session
    resp = client.post("/api/sessions", json={
        "case_id": test_case.id,
        "player_side": "plaintiff",
        "difficulty": "intermediate"
    })
    assert resp.status_code == 200
    session_data = resp.json()["session"]
    session_id = session_data["session_id"]
    evidence_registry = session_data["evidence_registry"]
    
    assert len(evidence_registry) >= len(test_case.evidence), "Evidence registry not populated"

    # Pick first exhibit
    exhibit_id = test_case.evidence[0].id
    exhibit_item = evidence_registry[exhibit_id]
    assert exhibit_item["status"] in ["unsubmitted", "pending"]

    # Submit evidence to Judge
    present_resp = client.post(f"/api/sessions/{session_id}/evidence/present", json={
        "exhibit_id": exhibit_id,
        "explanation": "Your Honor, this exhibit demonstrates conclusive proof of the sequence of events without tampering."
    })
    assert present_resp.status_code == 200, f"Failed to present evidence: {present_resp.text}"
    pres_data = present_resp.json()
    
    # Verify Judge statement is returned
    assert pres_data["judge_statement"] is not None
    assert len(pres_data["judge_statement"]) > 10
    
    # Verify exhibit status in updated session
    updated_session = pres_data["session"]
    assert updated_session["evidence_registry"][exhibit_id]["status"] == "accepted"
    
    # Verify trial record dialogue entries
    dialogue = updated_session["dialogue_history"]
    judge_entries = [e for e in dialogue if e["speaker"] == "judge" and e.get("cited_exhibit_id") == exhibit_id]
    assert len(judge_entries) > 0, "No judge dialogue entry found for admitted exhibit"
    assert "admit" in judge_entries[0]["text"].lower() or "received" in judge_entries[0]["text"].lower() or "exhibit" in judge_entries[0]["text"].lower()

def test_custom_case_evidence_generation_and_submission():
    """Scenario 2: Custom generated case has dynamic exhibits that can be submitted to Judge."""
    gen_resp = client.post("/api/custom-cases/generate-all", json={
        "description": "Criminal case of warehouse burglary in Peenya Industrial Area Bangalore involving digital lock tampering and CCTV footage.",
        "difficulty": "intermediate",
        "preferred_side": "defense"
    })
    assert gen_resp.status_code == 200, f"Failed to generate custom case: {gen_resp.text}"
    case_data = gen_resp.json()
    case_id = case_data["id"]
    assert len(case_data["evidence"]) > 0

    # Start session with custom case
    resp = client.post("/api/sessions", json={
        "case_id": case_id,
        "player_side": "defense",
        "difficulty": "intermediate"
    })
    assert resp.status_code == 200
    session_data = resp.json()["session"]
    session_id = session_data["session_id"]
    
    # Verify evidence in registry
    first_exhibit = case_data["evidence"][0]
    assert first_exhibit["id"] in session_data["evidence_registry"]
    
    # Submit evidence to Judge
    pres_resp = client.post(f"/api/sessions/{session_id}/evidence/present", json={
        "exhibit_id": first_exhibit["id"],
        "explanation": "Your Honor, this evidence establishes that the defendant was not present at the warehouse during the incident."
    })
    assert pres_resp.status_code == 200
    pres_data = pres_resp.json()
    assert pres_data["judge_statement"] is not None
    assert pres_data["session"]["evidence_registry"][first_exhibit["id"]]["status"] == "accepted"

def test_rag_case_evidence_submission():
    """Scenario 3: RAG-based Indian legal case retrieval has exhibits and allows submission."""
    # Search for Karnataka High Court case
    search_resp = client.get("/api/search?q=State+of+Karnataka+motor+accident+claims")
    assert search_resp.status_code == 200
    results = search_resp.json()
    assert len(results["cases"]) > 0
    rag_case = results["cases"][0]

    # Convert candidate to active simulation
    conv_resp = client.post("/api/real-cases/simulate", json={
        "candidate_id": rag_case["id"],
        "player_side": "defense",
        "difficulty": "expert"
    })
    assert conv_resp.status_code == 200
    sim_data = conv_resp.json()
    scenario_dict = sim_data["case"]
    assert len(scenario_dict["evidence"]) > 0

    # Start session
    sess_resp = client.post("/api/sessions", json={
        "case_id": scenario_dict["id"],
        "player_side": "defense",
        "difficulty": "expert"
    })
    assert sess_resp.status_code == 200
    session = sess_resp.json()["session"]
    
    exhibit_id = scenario_dict["evidence"][0]["id"]
    pres_resp = client.post(f"/api/sessions/{session['session_id']}/evidence/present", json={
        "exhibit_id": exhibit_id,
        "explanation": "Your Honor, this forensic analysis and site inspection clarifies statutory liability."
    })
    assert pres_resp.status_code == 200
    pres_data = pres_resp.json()
    assert pres_data["judge_statement"] is not None
    assert pres_data["session"]["evidence_registry"][exhibit_id]["status"] == "accepted"

def test_evidence_in_final_verdict_evaluation():
    """Scenario 5: Admitted evidence is factored into final verdict decree."""
    cases = get_all_cases()
    test_case = cases[0]
    
    resp = client.post("/api/sessions", json={
        "case_id": test_case.id,
        "player_side": "plaintiff",
        "difficulty": "beginner"
    })
    session_id = resp.json()["session"]["session_id"]

    # Submit argument
    client.post(f"/api/sessions/{session_id}/argue", json={
        "text": "Your Honor, the prosecution asserts complete liability based on unimpeachable documentary and physical exhibits."
    })

    # Submit exhibits to judge
    for ex in test_case.evidence:
        client.post(f"/api/sessions/{session_id}/evidence/present", json={
            "exhibit_id": ex.id,
            "explanation": f"Submitting {ex.title} for full admission into the trial record."
        })

    # Request verdict confirmation
    req_resp = client.post(f"/api/sessions/{session_id}/verdict/request")
    assert req_resp.status_code == 200

    # Confirm final verdict
    verdict_resp = client.post(f"/api/sessions/{session_id}/verdict/confirm")
    assert verdict_resp.status_code == 200
    verdict_data = verdict_resp.json()
    
    assert verdict_data is not None
    assert "evaluated_evidence" in verdict_data
    assert len(verdict_data["evaluated_evidence"]) > 0
    # Check that at least one exhibit was evaluated with positive judicial weight
    admitted_weights = [item["judicial_weight"] for item in verdict_data["evaluated_evidence"]]
    assert any(w > 0 for w in admitted_weights)
