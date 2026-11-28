import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.models.case import LawyerSide, DifficultyLevel

client = TestClient(app)

def test_property_fraud_prompt_triggers_relevant_research_and_exhibits():
    """
    Test 1: Property dispute prompts trigger Transfer of Property / Registration Act
    authorities and relevant deed / handwriting / revenue exhibits.
    """
    desc = "A disputed gift deed in Mysore where the elderly donor claims fraud and undue influence by a relative."
    resp = client.post("/api/custom-cases/interpret", json={
        "description": desc,
        "preferred_side": "plaintiff",
        "jurisdiction": "Indian Law"
    })
    assert resp.status_code == 200
    data = resp.json()
    assert "case_id" in data
    assert "research_dossier" in data
    dossier = data["research_dossier"]
    assert len(dossier["sources"]) >= 2
    # Verify property law citations
    sources_text = " ".join([s["title"] + " " + s["snippet"] for s in dossier["sources"]]).lower()
    assert "transfer of property" in sources_text or "registration" in sources_text or "gift deed" in sources_text

    # Generate full case
    gen_res = client.post("/api/custom-cases/generate-all", json={
        "description": desc,
        "preferred_side": "plaintiff",
        "interpretation": data
    })
    assert gen_res.status_code == 200
    c_data = gen_res.json()
    exhibits_text = " ".join([e["title"] + " " + e["description"] for e in c_data["evidence"]]).lower()
    assert any(term in exhibits_text for term in ["gift deed", "registrar", "handwriting", "attesting"])
    assert "hidden_ground_truth" not in c_data

def test_cybercrime_prompt_triggers_it_act_and_digital_exhibits():
    """
    Test 2: Cybercrime prompts trigger IT Act provisions and server/hash forensic exhibits.
    """
    desc = "Unauthorized root server access and AI source code exfiltration from a cloud data center in Bengaluru."
    resp = client.post("/api/custom-cases/interpret", json={
        "description": desc,
        "preferred_side": "defense",
        "jurisdiction": "Information Technology Act"
    })
    assert resp.status_code == 200
    data = resp.json()
    dossier = data["research_dossier"]
    sources_text = " ".join([s["title"] + " " + s["snippet"] for s in dossier["sources"]]).lower()
    assert "information technology" in sources_text or "65b" in sources_text or "cyber" in sources_text or "server" in sources_text

    # Generate complete case
    gen_res = client.post("/api/custom-cases/generate-all", json={
        "description": desc,
        "preferred_side": "defense",
        "interpretation": data
    })
    assert gen_res.status_code == 200
    c_data = gen_res.json()
    exhibits_text = " ".join([e["title"] + " " + e["description"] for e in c_data["evidence"]]).lower()
    assert any(term in exhibits_text for term in ["server", "firewall", "hash", "isp", "ciso", "broadband"])
    assert "hidden_ground_truth" not in c_data

def test_corporate_fraud_prompt_triggers_companies_act_and_financial_exhibits():
    """
    Test 3: Corporate fraud prompts trigger Companies Act / PMLA and financial audit exhibits.
    """
    desc = "Port shipping container consignment fraud involving manipulated bills of lading and loan diversion in Mumbai."
    gen_res = client.post("/api/custom-cases/generate-all", json={
        "description": desc,
        "preferred_side": "plaintiff"
    })
    assert gen_res.status_code == 200
    c_data = gen_res.json()
    exhibits_text = " ".join([e["title"] + " " + e["description"] for e in c_data["evidence"]]).lower()
    assert any(term in exhibits_text for term in ["customs", "audit", "ledger", "consignment", "bill of lading", "bank"])
    assert "hidden_ground_truth" not in c_data

def test_different_prompts_produce_materially_different_cases():
    """
    Test 4: Completely different prompts produce materially different cases
    (distinct titles, distinct exhibit types, distinct witnesses).
    """
    cyber_res = client.post("/api/custom-cases/generate-all", json={
        "description": "Hacking into banking API gateway and modifying balance ledgers."
    }).json()

    property_res = client.post("/api/custom-cases/generate-all", json={
        "description": "Contested ancestral land partition with forged revenue patta in Mysore."
    }).json()

    assert cyber_res["id"] != property_res["id"]
    assert cyber_res["title"] != property_res["title"]
    assert cyber_res["incident_type"] != property_res["incident_type"]
    assert cyber_res["evidence"][0]["title"] != property_res["evidence"][0]["title"]
    assert cyber_res["witnesses"][0]["witness_name"] != property_res["witnesses"][0]["witness_name"]

def test_grounded_legal_claims_and_no_fabricated_citations():
    """
    Tests 5 & 6: Grounded legal claims have verifiable source references
    from authoritative publishers (India Code, Supreme Court, Indian Kanoon).
    """
    resp = client.post("/api/custom-cases/interpret", json={
        "description": "Criminal homicide trial with CCTV discrepancy in Davangere, Karnataka."
    })
    assert resp.status_code == 200
    data = resp.json()
    dossier = data["research_dossier"]
    assert len(dossier["sources"]) > 0
    for src in dossier["sources"]:
        assert src["url"].startswith("http")
        assert len(src["publisher"]) > 0
        assert any(auth in src["url"] or auth in src["publisher"].lower() for auth in [
            "indiacode", "indiankanoon", "sci.gov", "court", "legislative", "mca", "cert-in", "judiciary"
        ])

def test_private_ground_truth_never_leaked():
    """
    Test 8: Private ground truth remains strictly on backend,
    never exposed in interpret, generate-all, or GET case endpoints.
    """
    gen_res = client.post("/api/custom-cases/generate-all", json={
        "description": "Warehouse burglary with conflicting alibi in Hubli."
    })
    assert gen_res.status_code == 200
    case_data = gen_res.json()
    case_id = case_data["id"]

    assert "hidden_ground_truth" not in case_data

    # Test GET /api/custom-cases/{case_id}
    custom_get = client.get(f"/api/custom-cases/{case_id}")
    assert custom_get.status_code == 200
    assert "hidden_ground_truth" not in custom_get.json()

    # Test GET /api/cases/{case_id}
    std_get = client.get(f"/api/cases/{case_id}")
    assert std_get.status_code == 200
    assert "hidden_ground_truth" not in std_get.json()

def test_custom_cases_persist_and_start_trial():
    """
    Tests 9 & 10: Custom cases persist across requests and initialize trial properly.
    """
    gen_res = client.post("/api/custom-cases/generate-all", json={
        "description": "Industrial trade secret theft involving an autonomous drone autopilot in Bengaluru."
    })
    case_id = gen_res.json()["id"]

    # Start trial using the custom case
    trial_res = client.post(f"/api/custom-cases/{case_id}/start-trial?player_side=defense&difficulty=intermediate")
    assert trial_res.status_code == 200
    session_data = trial_res.json()
    session = session_data["session"]
    session_id = session["session_id"]
    assert session["case_id"] == case_id

    # Submit argument referencing Exhibit A
    arg_res = client.post(f"/api/sessions/{session_id}/arguments", json={
        "text": "Your Honor, Exhibit A demonstrates that unauthorized access was initiated from an external VPN relay not connected to my client.",
        "cited_exhibit_id": "EXHIBIT_A"
    })
    assert arg_res.status_code == 200
    arg_data = arg_res.json()
    assert len(arg_data["session"]["dialogue_history"]) >= 3

def test_predefined_cases_continue_to_work():
    """
    Test 12: Predefined cases continue to work in their dedicated flow.
    """
    cases_res = client.get("/api/cases")
    assert cases_res.status_code == 200
    cases = cases_res.json()
    assert len(cases) >= 3
    predefined_ids = [c["id"] for c in cases]
    assert "case_01" in predefined_ids
    assert "case_02" in predefined_ids
    assert "case_03" in predefined_ids
