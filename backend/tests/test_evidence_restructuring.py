import pytest
import os
import io
from fastapi.testclient import TestClient
from app.main import app
from app.engine.evidence_planner import UniversalEvidencePlanner
from app.models.case import get_case_origin, CaseScenario, EvidenceItem

client = TestClient(app)

def test_rag_case_structure_and_evidence():
    """Test A: RAG-based real case evidence generation and source preservation"""
    # 1. Search for a real case candidate
    resp = client.post("/api/real-cases/search", json={"query": "medical negligence consumer protection act hospital liability", "limit": 3})
    assert resp.status_code == 200
    data = resp.json()
    assert "cases" in data and len(data["cases"]) > 0
    candidate = data["cases"][0]
    candidate_id = candidate["id"]

    # 2. Simulate the real case to produce the full playable case with exhibits
    sim_resp = client.post("/api/real-cases/simulate", json={"candidate_id": candidate_id, "player_side": "defense", "difficulty": "intermediate"})
    assert sim_resp.status_code == 200
    sim_data = sim_resp.json()
    case = sim_data["case"]
    
    # 3. Verify case origin is 'rag'
    assert case.get("case_origin") == "rag" or case.get("id", "").startswith("sim_")
    
    # 4. Verify evidence items are text-based paper exhibits
    exhibits = case.get("evidence", [])
    assert len(exhibits) >= 3
    
    for ex in exhibits:
        # Must be document/statement or paper exhibit, NOT video
        assert ex.get("evidence_type") in ("statement", "document", "ai_document")
        assert not ex.get("is_animated", False)
        # Must have readable document_content
        doc_content = ex.get("document_content")
        assert doc_content and len(doc_content) > 50
        # No ComfyUI video url
        assert not (ex.get("source_url") and ex.get("source_url").endswith(".mp4"))
        # Provenance must reference court record
        prov = (ex.get("provenance") or ex.get("description") or "").lower()
        assert any(k in prov for k in ("court", "authentic", "official", "precedent", "judicial", "record", "judgment", "kanoon"))

    # 5. Verify official judgment text preserved in research_dossier
    dossier = case.get("research_dossier", {})
    assert dossier.get("is_rag") is True
    assert "official_judgment_text" in dossier
    assert len(dossier["official_judgment_text"]) > 50

def test_custom_case_structure_and_evidence():
    """Test B: User-created fictional cases produce paper exhibits labelled as fictional"""
    req_body = {
        "description": "A disputed trade secret dispute between two tech startups over proprietary algorithmic trading software in Bengaluru",
        "preferred_side": "defense",
        "difficulty": "intermediate"
    }
    resp = client.post("/api/custom-cases/generate-all", json=req_body)
    assert resp.status_code == 200
    data = resp.json()
    case = data.get("case") or data
    
    # 1. Verify case origin is 'custom'
    assert case.get("case_origin") == "custom"
    
    # 2. Verify evidence items are paper exhibits
    exhibits = case.get("evidence", [])
    assert len(exhibits) >= 3
    
    for ex in exhibits:
        assert not ex.get("is_animated", False)
        doc_content = ex.get("document_content")
        assert doc_content and len(doc_content) > 50
        # Must contain prominent fictional disclaimer
        assert "[AI-GENERATED FICTIONAL EVIDENCE" in doc_content
        # No automatic video generation
        assert not (ex.get("source_url") and ex.get("source_url").endswith(".mp4"))

def test_predefined_case_regression():
    """Test C: Predefined cases retain existing animated / 3D evidence"""
    from app.api.cases import invalidate_cases_cache
    invalidate_cases_cache()
    resp = client.get("/api/cases")
    assert resp.status_code == 200
    cases = resp.json()
    trophy_case = next((c for c in cases if c["id"] == "case_trophy"), None)
    assert trophy_case is not None
    assert trophy_case.get("case_origin") == "predefined"
    
    # Predefined cases have visual / animated scene specs
    exhibit_a = trophy_case["evidence"][0]
    assert exhibit_a.get("evidence_type") == "video" or exhibit_a.get("source_url", "").endswith(".mp4") or exhibit_a.get("scene_spec") is not None

def test_rag_user_upload():
    """Test D: User can upload supporting document to RAG case without ComfyUI/FFmpeg"""
    # 1. Search and simulate a real case
    resp = client.post("/api/real-cases/search", json={"query": "motor vehicle accident compensation negligence", "limit": 1})
    assert resp.status_code == 200
    candidate = resp.json()["cases"][0]
    sim_resp = client.post("/api/real-cases/simulate", json={"candidate_id": candidate["id"]})
    assert sim_resp.status_code == 200
    case_id = sim_resp.json()["case"]["id"]
    
    # 2. Upload a document
    file_content = b"CERTIFIED REPAIR ESTIMATE REPORT\nDate: 12-05-2025\nTotal Assessment: INR 4,50,000"
    files = {"file": ("repair_estimate.txt", io.BytesIO(file_content), "text/plain")}
    
    upload_resp = client.post(f"/api/real-cases/{case_id}/upload", files=files)
    assert upload_resp.status_code == 200
    res_data = upload_resp.json()
    assert res_data.get("status") == "success"
    uploaded_exhibit = res_data.get("exhibit", {})
    assert uploaded_exhibit.get("provenance_type") == "user_uploaded"
    assert uploaded_exhibit.get("evidence_type") in ("statement", "ai_document", "document")
    assert "repair_estimate.txt" in uploaded_exhibit.get("document_content", "")

def test_trial_evidence_submission():
    """Test E: Paper exhibit submission to Judge works in session trial record"""
    # Start session with custom case
    custom_resp = client.post("/api/custom-cases/generate-all", json={
        "description": "Contractual breach regarding non-delivery of organic coffee beans in Coorg",
        "preferred_side": "defense",
        "difficulty": "intermediate"
    })
    assert custom_resp.status_code == 200
    data = custom_resp.json()
    case = data.get("case") or data
    case_id = case["id"]
    
    # Start trial
    trial_resp = client.post(f"/api/custom-cases/{case_id}/start-trial?player_side=defense&difficulty=intermediate")
    assert trial_resp.status_code == 200
    session_data = trial_resp.json().get("session", {})
    session_id = session_data["session_id"]
    
    # Present Exhibit A
    present_resp = client.post(f"/api/sessions/{session_id}/evidence/present", json={
        "exhibit_id": "EXHIBIT_A",
        "explanation": "Your Honor, Exhibit A contains the canonical First Information Report documenting the exact delivery schedule agreed between the parties.",
        "turn_id": "turn_1"
    })
    assert present_resp.status_code == 200
    p_data = present_resp.json()
    reg = p_data.get("session", {}).get("evidence_registry", {})
    assert "EXHIBIT_A" in reg
    assert reg["EXHIBIT_A"]["status"] in ("accepted", "clarification_required")
    assert reg["EXHIBIT_A"].get("judicial_explanation") is not None
