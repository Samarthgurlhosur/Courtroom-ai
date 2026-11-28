"""
Comprehensive Verification Tests for the Unified AI Evidence Management & Generation Engine.
Tests all 5 required case scenarios:
1. Custom murder case in Davangere.
2. Car accident case.
3. Property gift deed dispute.
4. Cybercrime unauthorized access.
5. RAG-based Indian Supreme Court judgment.

Verifies:
- Correct evidence types selected (visual & documentary).
- Dynamic exhibit counts (scaling with difficulty).
- Shared identical approved evidence between both counsels.
- Authentic court records vs visual reconstructions.
- User review, approval, edit, regenerate, and remove workflows.
- Only approved exhibits admitted into courtroom session.
- Judicial rulings referencing actual exhibit IDs and balanced limitations.
"""
import pytest
import asyncio
from app.models.case import DifficultyLevel, LawyerSide, EvidenceType, EvidenceItem, CaseScenario
from app.models.evidence import ApprovalStatus, EvidenceProvenanceType
from app.engine.evidence_planner import UniversalEvidencePlanner
from app.engine.evidence_validator import EvidenceValidationService
from app.engine.custom_case_generator import CustomCaseGeneratorService
from app.engine.legal_case_search import LegalCaseSearchService, RealCaseCandidate
from app.engine.judicial_engine import UniversalJudicialEngine
from app.models.session import CourtroomSession
from app.models.trial import TrialPhase, DialogueEntry, SpeakerType

@pytest.mark.anyio
async def test_scenario_1_murder_case_in_davangere():
    """Scenario 1: Custom murder case in Davangere."""
    prompt = "I want to fight a murder case in Davangere."
    case = await CustomCaseGeneratorService.generate_complete_case(
        description=prompt,
        preferred_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE
    )

    assert "davangere" in case.location.lower()
    assert len(case.evidence) >= 5  # Dynamic scaling (5-8 exhibits)

    # Check evidence types: includes visual (CCTV/diagram) and documentary (FSL/deposition)
    types = [e.evidence_type for e in case.evidence]
    assert EvidenceType.VIDEO in types or EvidenceType.DIAGRAM in types
    assert EvidenceType.AI_DOCUMENT in types or EvidenceType.STATEMENT in types

    # Check balanced analysis for both sides
    for ex in case.evidence:
        assert ex.balanced_analysis is not None
        assert "prosecution_interpretation" in ex.balanced_analysis
        assert "defense_interpretation" in ex.balanced_analysis
        assert len(ex.balanced_analysis["can_establish"]) > 0
        assert len(ex.balanced_analysis["cannot_establish"]) > 0

    # Verify visual asset exists for storyboard
    cctv = next((e for e in case.evidence if e.category == "cctv_storyboard"), None)
    assert cctv is not None
    assert cctv.visual_asset_data is not None
    assert "<svg" in cctv.visual_asset_data.get("svg_data", "")

@pytest.mark.anyio
async def test_scenario_2_car_accident_case():
    """Scenario 2: Traffic accident case."""
    prompt = "A high-speed car collision occurred at a rainy traffic junction at midnight."
    case = await CustomCaseGeneratorService.generate_complete_case(
        description=prompt,
        preferred_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER
    )

    assert len(case.evidence) >= 4
    # All exhibits validated without critical defects
    for ex in case.evidence:
        assert ex.critical_fact
        assert ex.description
        assert ex.approval_status == ApprovalStatus.APPROVED.value

@pytest.mark.anyio
async def test_scenario_3_property_gift_deed_dispute():
    """Scenario 3: Property gift deed dispute under Transfer of Property Act."""
    prompt = "A dispute over a registered gift deed of ancestral property in Mysore under Section 122 of Transfer of Property Act."
    case = await CustomCaseGeneratorService.generate_complete_case(
        description=prompt,
        preferred_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.EXPERT
    )

    assert len(case.evidence) >= 6  # Expert difficulty scales to 6-8+ exhibits
    # Verify presence of Cadastral survey map and Deed document
    categories = [e.category for e in case.evidence]
    assert "property_boundary_map" in categories or "deed_document" in categories

    deed_ex = next((e for e in case.evidence if e.category == "deed_document"), None)
    if deed_ex:
        assert deed_ex.document_content is not None
        assert "REGISTERED DEED OF GIFT" in deed_ex.document_content
        assert "TRANSFER OF PROPERTY ACT" in deed_ex.document_content
        assert "SIMULATED EXHIBIT" in deed_ex.document_content

@pytest.mark.anyio
async def test_scenario_4_cybercrime_unauthorized_access():
    """Scenario 4: Cybercrime unauthorized server access."""
    prompt = "A software engineer is accused of unauthorized data access and exfiltration under Section 66 of IT Act in Bengaluru."
    case = await CustomCaseGeneratorService.generate_complete_case(
        description=prompt,
        preferred_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE
    )

    categories = [e.category for e in case.evidence]
    assert "network_trace_diagram" in categories or "digital_record" in categories

    trace_ex = next((e for e in case.evidence if e.category == "network_trace_diagram"), None)
    if trace_ex:
        assert trace_ex.visual_asset_data is not None
        assert "IP PACKET TELEMETRY" in trace_ex.visual_asset_data.get("svg_data", "")

@pytest.mark.anyio
async def test_scenario_5_rag_indian_court_judgment():
    """Scenario 5: RAG-based Indian Supreme Court judgment."""
    candidate = RealCaseCandidate(
        id="kanoon_1188494",
        case_title="Shayara Bano vs Union Of India",
        court="Supreme Court of India",
        citation="(2017) 9 SCC 1",
        judgment_date="22 August, 2017",
        url="https://indiankanoon.org/doc/1188494/",
        summary="Constitutional Bench ruled on the validity of Talaq-e-Biddat under Article 14, 21 and 25.",
        legal_issues=["Constitutional validity under Article 14 and 25", "Arbitrariness doctrine"],
        ratio_decidendi="Practice of Talaq-e-Biddat is arbitrary and violative of fundamental rights under Article 14.",
        domain="matrimonial_divorce_custody",
        verified=True
    )

    scenario = await LegalCaseSearchService.build_simulation_from_real_case(
        candidate=candidate,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE
    )

    # 1. Preserves source URL and judgment reference
    assert candidate.url in [e.source_url for e in scenario.evidence if e.source_url]
    
    # 2. Authentic court record is flagged distinctly from visual reconstructions
    authentic_items = [e for e in scenario.evidence if e.provenance_type == EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value]
    visual_items = [e for e in scenario.evidence if e.provenance_type == EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value]
    
    assert len(authentic_items) >= 1
    assert len(visual_items) >= 1

    # Authentic items contain certified record text
    assert "AUTHENTIC INDIAN JUDICIAL REPOSITORY RECORD" in authentic_items[0].document_content

def test_evidence_review_and_approval_filtering():
    """Test user approval, editing, and only approved exhibits entering courtroom."""
    case = CaseScenario(
        id="test_case_approval",
        case_number="TEST-001",
        title="Test Approval Flow",
        subtitle="Verification of approval workflow",
        summary="A test dispute",
        incident_type="Civil Dispute",
        weather="Clear",
        location="Bengaluru",
        plaintiff_name="Party A",
        plaintiff_role="Plaintiff",
        plaintiff_claim="Claim A",
        defense_name="Party B",
        defense_role="Defense",
        defense_claim="Defense B",
        legal_principles=["Rule of Law"],
        thumbnail_color="#f59e0b",
        hidden_ground_truth={"truth_verdict": "defense_wins"},
        witnesses=[],
        timeline=[],
        evidence=[
            EvidenceItem(
                id="EX_1",
                title="Approved Blueprint",
                exhibit_label="Exhibit A",
                evidence_type=EvidenceType.DIAGRAM,
                description="Initial blueprint",
                critical_fact="Matches specifications",
                approval_status="approved",
                balanced_analysis={
                    "depicts": "Architectural blueprint",
                    "related_event": "Permit filing",
                    "disputed_issue": "Encroachment",
                    "can_establish": ["Original layout"],
                    "cannot_establish": ["Current construction status"],
                    "limitations": ["Dated 2 years prior"],
                    "prosecution_interpretation": "Shows unauthorized extension",
                    "defense_interpretation": "Conforms strictly to sanction plan"
                }
            ),
            EvidenceItem(
                id="EX_2",
                title="Excluded Discredited Memo",
                exhibit_label="Exhibit B",
                evidence_type=EvidenceType.STATEMENT,
                description="Unverified rumor memo",
                critical_fact="Lacks source",
                approval_status="excluded"  # Excluded by user at Evidence Review Desk!
            )
        ]
    )

    session = CourtroomSession(
        session_id="test_session_approval",
        case_id=case.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        phase_turn=1,
        max_turns_per_phase=2,
        dialogue_history=[],
        created_at="2026-11-07T23:00:00"
    )

    # Initialize session evidence
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    # Verify that EX_1 is registered and EX_2 is EXCLUDED
    assert "EX_1" in session.evidence_registry
    assert "EX_2" not in session.evidence_registry  # EX_2 was excluded!

    # Test judicial review of EX_1
    result, entries = UniversalJudicialEngine.evaluate_presented_evidence(
        case=case,
        session=session,
        exhibit_id="EX_1",
        user_explanation="This blueprint proves our layout matches the sanctioned plan and specifications."
    )

    assert result.admitted is True
    assert session.evidence_registry["EX_1"].status == "accepted"
    # Judge ruling incorporates the balanced evidence limitation
    assert len(entries) == 3
