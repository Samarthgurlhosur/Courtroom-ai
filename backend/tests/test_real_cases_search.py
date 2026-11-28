import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.engine.legal_case_search import LegalCaseSearchService, RealCaseCandidate
from app.models.case import LawyerSide, DifficultyLevel

client = TestClient(app)

def test_prompt_understanding_and_typo_resolution():
    """Verifies that 'I wanna fight a divrose case' is recognized as matrimonial and not criminal."""
    prompt = "I wanna fight a divrose case"
    analysis = LegalCaseSearchService.analyze_prompt(prompt)
    assert analysis.domain == "matrimonial_divorce_custody", f"Expected matrimonial, got {analysis.domain}"
    assert "divrose" in analysis.typos_corrected
    assert analysis.typos_corrected["divrose"] == "divorce"
    assert "divorce" in analysis.cleaned_prompt.lower()

def test_prompt_classification_all_domains():
    """Verifies domain mapping across all legal dispute categories."""
    domains_test = [
        ("I want to contest a gift deed executed under coercion in Karnataka", "property_dispute"),
        ("Former employee hacked internal database and committed unauthorized access under IT Act", "cybercrime"),
        ("Company director engaged in circular billing and SFIO money laundering fraud", "corporate_fraud"),
        ("Late night fatal stabbing homicide with circumstantial eyewitnesses", "criminal_homicide"),
        ("Wife seeking interim maintenance and child custody under Guardians and Wards Act", "matrimonial_divorce_custody")
    ]
    for p, expected_domain in domains_test:
        res = LegalCaseSearchService.analyze_prompt(p)
        assert res.domain == expected_domain, f"Prompt '{p}' mapped to {res.domain}, expected {expected_domain}"

@pytest.mark.anyio
async def test_search_and_simulate_real_case_scenario_1():
    """Scenario 1: 'I want to fight a divorce case involving child custody in India.'"""
    prompt = "I want to fight a divorce case involving child custody in India."
    analysis = LegalCaseSearchService.analyze_prompt(prompt)
    assert analysis.domain == "matrimonial_divorce_custody"

    candidates = await LegalCaseSearchService.search_real_cases(prompt, limit=2)
    assert len(candidates) > 0, "Expected at least 1 real candidate judgment"
    candidate = candidates[0]
    assert candidate.verified is True
    assert "indiankanoon.org/doc/" in candidate.url
    assert len(candidate.case_title) > 3

    # Test conversion to simulation
    scenario = await LegalCaseSearchService.build_simulation_from_real_case(
        candidate=candidate,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE
    )
    assert scenario.id.startswith("sim_")
    assert scenario.title == candidate.case_title
    assert len(scenario.evidence) >= 3
    assert len(scenario.witnesses) >= 2
    assert "hidden_ground_truth" in scenario.model_dump()
    assert scenario.hidden_ground_truth["historical_judgment"] is True

@pytest.mark.anyio
async def test_search_real_cases_scenarios_2_to_4():
    """Verifies Scenarios 2, 3, and 4 retrieve real judgments from Kanoon."""
    scenarios = [
        ("Find a real Supreme Court judgment about divorce and child custody.", "matrimonial_divorce_custody"),
        ("Find an actual Karnataka High Court property dispute involving a disputed gift deed.", "property_dispute"),
        ("Find a recent Indian cybercrime judgment involving unauthorized access.", "cybercrime")
    ]
    for query, expected_domain in scenarios:
        analysis = LegalCaseSearchService.analyze_prompt(query)
        assert analysis.domain == expected_domain
        candidates = await LegalCaseSearchService.search_real_cases(query, limit=2)
        assert len(candidates) > 0, f"Failed to retrieve candidates for {query}"
        for c in candidates:
            assert c.verified is True
            assert len(c.citation) > 0
            assert "indiankanoon.org/doc/" in c.url

def test_api_real_cases_endpoints_flow():
    """Tests the full API flow from search to simulation to trial initiation."""
    # 1. Search
    search_resp = client.post("/api/real-cases/search", json={
        "query": "Find a real Supreme Court judgment about divorce and child custody.",
        "limit": 2
    })
    assert search_resp.status_code == 200
    data = search_resp.json()
    assert data["results_count"] > 0
    candidate_id = data["cases"][0]["id"]
    case_title = data["cases"][0]["case_title"]

    # 2. Simulate
    sim_resp = client.post("/api/real-cases/simulate", json={
        "candidate_id": candidate_id,
        "player_side": "defense",
        "difficulty": "intermediate"
    })
    assert sim_resp.status_code == 200
    sim_data = sim_resp.json()
    case = sim_data["case"]
    assert case["title"] == case_title
    # Verify ground truth is masked on API response
    assert "hidden_ground_truth" not in case
    assert len(case["evidence"]) >= 3

    # 3. Start Trial Session
    trial_resp = client.post(f"/api/real-cases/start-trial/{case['id']}", params={
        "player_side": "defense",
        "difficulty": "intermediate"
    })
    assert trial_resp.status_code == 200
    trial_data = trial_resp.json()
    assert "session" in trial_data
    assert trial_data["session"]["case_id"] == case["id"]
    assert len(trial_data["session"]["dialogue_history"]) > 0
    assert trial_data["session"]["dialogue_history"][0]["speaker"] == "judge"

def test_no_silent_fake_fallback_on_unmatched_search():
    """Verifies that nonexistent or unsearchable queries handle empty results gracefully and DO NOT fake a case."""
    resp = client.post("/api/real-cases/search", json={
        "query": "xyzzy123nonexistentcompletelyfakequery9876543210qwerty",
        "limit": 2
    })
    # Must handle empty results cleanly (200 with 0 results or 404), never silently succeed with fake cases
    assert resp.status_code in [200, 404, 400]
    data = resp.json()
    if resp.status_code == 200:
        assert data["results_count"] == 0
        assert data["cases"] == []
    else:
        assert "detail" in data
    assert "Carlos" not in str(data)
    assert "Davangere" not in str(data)

def test_api_search_canonical_routes():
    """Verifies that /api/search works via both POST and GET."""
    # Test POST /api/search
    post_resp = client.post("/api/search", json={
        "query": "Divorce and child custody in India.",
        "limit": 2
    })
    assert post_resp.status_code == 200
    post_data = post_resp.json()
    assert post_data["results_count"] > 0
    assert len(post_data["cases"]) > 0

    # Test GET /api/search
    get_resp = client.get("/api/search?q=divorce%20child%20custody&limit=2")
    assert get_resp.status_code == 200
    get_data = get_resp.json()
    assert get_data["results_count"] > 0
    assert len(get_data["cases"]) > 0
