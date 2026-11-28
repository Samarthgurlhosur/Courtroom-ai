import pytest
from datetime import datetime
from app.models.case import DifficultyLevel, LawyerSide, CaseScenario, EvidenceStatus
from app.models.trial import TrialPhase, CourtroomActionType, DialogueEntry
from app.models.session import CourtroomSession
from app.ai.provider import MockAIProvider
from app.data.cases import CASES_DATABASE
from app.engine.judicial_engine import UniversalJudicialEngine
from app.engine.completion_registry import CompletionRegistry

def get_test_case():
    return CASES_DATABASE["case_trophy"]

def test_dynamic_ai_lawyer_does_not_repeat_rigid_boilerplate():
    """Phase 1: Dynamic conversational dialogue without canned formulas."""
    provider = MockAIProvider()
    case = get_test_case()

    # Turn 1
    resp1 = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        player_latest_text="We will prove Rohan stole the trophy from the cabinet.",
        dialogue_history=[]
    )

    # Turn 2 with history
    hist = [
        DialogueEntry(
            id="e1",
            phase=TrialPhase.OPENING_STATEMENTS,
            speaker="player",
            text="We will prove Rohan stole the trophy from the cabinet.",
            action_type=CourtroomActionType.ARGUMENT,
            created_at=datetime.utcnow().isoformat()
        ),
        DialogueEntry(
            id="e2",
            phase=TrialPhase.OPENING_STATEMENTS,
            speaker="ai_lawyer",
            text=resp1.spoken_argument,
            action_type=CourtroomActionType.ARGUMENT,
            created_at=datetime.utcnow().isoformat()
        )
    ]

    resp2 = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.COUNTERARGUMENTS,
        player_latest_text="The timeline proves Rohan was outside the hall at 4 PM.",
        dialogue_history=hist
    )

    assert resp1.spoken_argument != resp2.spoken_argument
    assert "unsupported by the available evidence" not in resp1.spoken_argument.lower()
    assert "unsupported by the available evidence" not in resp2.spoken_argument.lower()
    assert len(resp1.spoken_argument) > 10
    assert len(resp2.spoken_argument) > 10

def test_ai_lawyer_responds_to_user_voice_interruption():
    """Phase 3: Natural voice barge-in / interruption handling."""
    provider = MockAIProvider()
    case = get_test_case()

    interrupted_speech = "My client has an airtight alibi between 3:45 and 4:15 PM..."
    user_interruption = "Hold on! The hallway camera directly contradicts that alibi!"

    resp = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text=user_interruption,
        dialogue_history=[],
        is_interruption=True,
        interrupted_speaker="ai_lawyer",
        interrupted_text=interrupted_speech
    )

    spoken = resp.spoken_argument.lower()
    assert any(term in spoken for term in ["interrupt", "cut me off", "jumping in", "wait", "hold on"])
    assert resp.is_answering_interruption is True

def test_ai_lawyer_presents_approved_evidence_when_requested():
    """Phase 2: User requests evidence by voice -> AI selects and presents approved exhibit."""
    provider = MockAIProvider()
    case = get_test_case()

    # User explicitly asks for evidence
    resp = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text="Show me your evidence. What proves your allegation?",
        dialogue_history=[],
        intent="evidence_request"
    )

    assert resp.presented_exhibit_id is not None
    assert resp.presented_exhibit_id in [e.id for e in case.evidence]
    assert resp.cited_exhibit_id == resp.presented_exhibit_id
    assert any(term in resp.spoken_argument.lower() for term in ["exhibit", "proof", "evidence", "look at", "present"])

def test_ai_lawyer_responds_to_exhibit_reliability_challenge_using_actual_limitations():
    """Phase 2: User challenges exhibit reliability -> AI acknowledges limitations without collapsing."""
    provider = MockAIProvider()
    case = get_test_case()

    resp = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text="Exhibit A is completely unreliable and blurry, it doesn't prove who entered!",
        dialogue_history=[]
    )

    spoken = resp.spoken_argument.lower()
    assert any(w in spoken for w in ["limit", "critique", "acknowledg", "boundaries", "proves", "clue", "cannot", "margins"])
    assert resp.cited_exhibit_id is not None

def test_voice_controlled_verdict_workflow_and_confirmation_state():
    """Phase 5: State flow from verdict request -> confirmation required -> confirmed."""
    case = get_test_case()
    session = CourtroomSession(
        session_id="sess_verdict_test_001",
        case_id=case.id,
        player_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.CLOSING_STATEMENTS,
        created_at=datetime.utcnow().isoformat()
    )
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    # 1. Trial in progress
    assert session.is_finished is False
    assert session.verdict_request_status in ["none", None]

    # 2. Simulate verdict request triggered (POST /verdict/request)
    assessment = UniversalJudicialEngine.assess_verdict_readiness(case, session)
    vreq_id = f"vreq_{session.session_id}_{datetime.utcnow().timestamp()}"
    session.verdict_request_id = vreq_id
    session.verdict_request_status = "pending_confirmation"

    assert session.is_finished is False  # NOT finished yet!
    assert session.verdict_request_status == "pending_confirmation"

    # 3. Simulate Cancellation
    session.verdict_request_status = "cancelled"
    session.verdict_request_id = None
    assert session.is_finished is False
    assert session.verdict is None

    # 4. Request again and Confirm
    session.verdict_request_id = vreq_id
    session.verdict_request_status = "confirmed"
    session.is_finished = True
    session.current_phase = TrialPhase.VERDICT

    verdict = UniversalJudicialEngine.render_universal_final_verdict(case, session)
    assert verdict is not None
    assert session.verdict is not None
    assert session.is_finished is True
    assert verdict.winning_side in ["player", "ai_lawyer", "inconclusive"]
    assert verdict.xp_earned > 0

    # 5. Idempotence check: Calling again does NOT award duplicate XP
    initial_xp = verdict.xp_earned
    verdict2 = UniversalJudicialEngine.render_universal_final_verdict(case, session)
    assert verdict2.xp_earned == initial_xp
