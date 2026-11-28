import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.models.case import LawyerSide, DifficultyLevel
from app.models.trial import TrialPhase, ObjectionType
from app.data.cases import get_all_cases, get_case_by_id

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

def test_list_cases_masks_ground_truth():
    response = client.get("/api/cases")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 3
    for c in data:
        assert "id" in c
        assert "title" in c
        assert "hidden_ground_truth" not in c
        assert len(c["evidence"]) >= 3

def test_get_case_detail():
    response = client.get("/api/cases/case_01")
    assert response.status_code == 200
    c = response.json()
    assert c["title"] == "The Rainy Intersection"
    assert "hidden_ground_truth" not in c
    assert len(c["witnesses"]) >= 2
    assert len(c["timeline"]) >= 4

def test_full_trial_flow():
    # 1. Create Session
    create_payload = {
        "case_id": "case_01",
        "player_side": "defense",
        "difficulty": "intermediate"
    }
    create_resp = client.post("/api/sessions", json=create_payload)
    assert create_resp.status_code == 200
    session_data = create_resp.json()
    session_id = session_data["session"]["session_id"]
    assert session_id.startswith("session_")
    assert session_data["session"]["current_phase"] == "opening_statements"
    assert len(session_data["suggested_starters"]) > 0

    # 2. Submit Argument in Phase 1
    arg_payload = {
        "text": "Your Honor, the defense will prove that Carlos Vega had already entered the intersection under caution.",
        "cited_exhibit_id": "EXHIBIT_A"
    }
    arg_resp = client.post(f"/api/sessions/{session_id}/arguments", json=arg_payload)
    assert arg_resp.status_code == 200
    state = arg_resp.json()
    assert len(state["session"]["dialogue_history"]) >= 3  # Judge intro + Player + AI

    # 3. Test Objection
    obj_payload = {
        "objection_type": "contradicts_evidence",
        "reason": "Counsel misstates the yellow light timing"
    }
    obj_resp = client.post(f"/api/sessions/{session_id}/objections", json=obj_payload)
    assert obj_resp.status_code == 200
    obj_state = obj_resp.json()
    assert obj_state["session"]["objections_count"] == 1

    # 4. Advance through phases by submitting arguments
    for _ in range(5):
        resp = client.post(f"/api/sessions/{session_id}/arguments", json={
            "text": "Exhibit A and Exhibit D verify the wet asphalt stopping distance.",
            "cited_exhibit_id": "EXHIBIT_D"
        })
        assert resp.status_code == 200

    # 5. Deliver Verdict
    verdict_resp = client.post(f"/api/sessions/{session_id}/verdict")
    assert verdict_resp.status_code == 200
    verdict = verdict_resp.json()
    assert verdict["player_score"] >= 20
    assert verdict["stars"] in [1, 2, 3]
    assert verdict["xp_earned"] > 0
    assert len(verdict["unlocked_achievements"]) > 0
    assert "Ground Truth Reality" in verdict["hidden_ground_truth_revealed"]

def test_invalid_exhibit_rejection():
    # Create session
    create_resp = client.post("/api/sessions", json={
        "case_id": "case_02",
        "player_side": "plaintiff",
        "difficulty": "expert"
    })
    session_id = create_resp.json()["session"]["session_id"]

    # Submit invalid exhibit
    bad_resp = client.post(f"/api/sessions/{session_id}/arguments", json={
        "text": "I cite this fake evidence",
        "cited_exhibit_id": "NON_EXISTENT_EXHIBIT"
    })
    assert bad_resp.status_code == 400

def test_ai_status_endpoint():
    resp = client.get("/api/ai/status")
    assert resp.status_code == 200
    data = resp.json()
    assert "provider" in data
    assert "is_live" in data
    assert "display_name" in data
    assert data["provider"] in ["gemini", "mock"]

def test_gemini_provider_initialization_and_mock_fallback():
    from app.ai.gemini_provider import GeminiAIProvider
    provider = GeminiAIProvider(api_key="mock-gemini-key-for-test", model="gemini-2.5-flash")
    case = get_case_by_id("case_01")
    
    # Test Defense role opposing Plaintiff
    resp_defense = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        player_latest_text="The white sedan entered the intersection on green.",
        dialogue_history=[]
    )
    assert resp_defense.spoken_argument is not None
    assert len(resp_defense.spoken_argument) > 10

    # Test Plaintiff role opposing Defense
    resp_plaintiff = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.EXPERT,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text="The dashcam shows speed was under the limit.",
        dialogue_history=[]
    )
    assert resp_plaintiff.spoken_argument is not None

def test_gemini_provider_multilingual_handling():
    from app.ai.gemini_provider import GeminiAIProvider
    provider = GeminiAIProvider(api_key="mock-key-test")
    case = get_case_by_id("case_01")

    # Hindi / Hinglish argument input
    hindi_arg = "आपत्ति योर ऑनर! सफेद गाड़ी ने सिग्नल नहीं तोड़ा था।"
    resp = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.COUNTERARGUMENTS,
        player_latest_text=hindi_arg,
        dialogue_history=[]
    )
    assert resp.spoken_argument is not None
