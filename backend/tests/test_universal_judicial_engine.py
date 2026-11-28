import pytest
from app.models.case import (
    CaseScenario, LawyerSide, DifficultyLevel, EvidenceItem, EvidenceType,
    EvidenceStatus, WitnessStatement, TimelineEvent
)
from app.models.session import CourtroomSession
from app.models.trial import TrialPhase, CourtroomActionType, SpeakerType
from app.engine.judicial_engine import UniversalJudicialEngine
from app.data.cases import CASES_DATABASE

def create_mock_custom_case(case_id="custom_case_test_01", title="State vs. Test User") -> CaseScenario:
    return CaseScenario(
        id=case_id,
        case_number="CUST-2026-9999",
        title=title,
        subtitle="Dispute over unauthorized digital access to autonomous drone source code",
        summary="A software engineer is accused of copying trade secret autopilot code from a Bengaluru tech firm.",
        incident_type="Cybercrime and Intellectual Property Dispute",
        weather="Indoor Server Facility",
        location="Bengaluru, Karnataka",
        plaintiff_name="AeroDynamics Ltd.",
        plaintiff_role="Complainant Tech Firm",
        plaintiff_claim="Defendant downloaded confidential autopilot algorithms onto a personal drive.",
        defense_name="Kavya Rao",
        defense_role="Defendant Lead Engineer",
        defense_claim="I was running an authorized benchmark with encrypted tokens approved by my team lead.",
        legal_principles=["Section 43 & 66, Information Technology Act", "Presumption of innocence"],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Server Access Logs",
                exhibit_label="Exhibit A — Cloud Bastion Access Records",
                evidence_type=EvidenceType.STATEMENT,
                description="Access logs showing Kavya's secure developer key executed benchmark scripts.",
                critical_fact="Logs record an approved ticket reference 'BENCH-404' attached to the session token.",
                supports_side=LawyerSide.DEFENSE
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="USB Flash Drive Forensics",
                exhibit_label="Exhibit B — Hardware Inspection Report",
                evidence_type=EvidenceType.STATEMENT,
                description="Forensic examination of company-issued laptop.",
                critical_fact="No files with the company proprietary extension were written to external storage.",
                supports_side=LawyerSide.DEFENSE
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WIT_01",
                witness_name="Vikram Sethi",
                occupation="Senior DevOps Lead",
                testimony="I personally signed the token authorization for benchmark testing on Friday morning.",
                credibility_notes="Direct supervisor with authorizing credentials.",
                supports_side=LawyerSide.DEFENSE
            )
        ],
        timeline=[
            TimelineEvent(time="09:00 AM", event="Benchmark authorization issued by supervisor."),
            TimelineEvent(time="10:15 AM", event="Benchmark test executed on cloud bastion.")
        ],
        thumbnail_color="#3b82f6",
        difficulty_level=DifficultyLevel.INTERMEDIATE,
        target_age_group="14+",
        hidden_ground_truth={
            "primary_at_fault": "AeroDynamics IT Security team misunderstood authorized benchmark tokens",
            "reasoning": "The defendant held legitimate supervisor authorization and never exfiltrated source code."
        },
        is_custom=True
    )

def test_session_evidence_initialization_isolation():
    """Verifies that evidence registry initializes cleanly and isolates between cases."""
    trophy_case = CASES_DATABASE["case_trophy"]
    bicycle_case = CASES_DATABASE["case_bicycle"]

    session_1 = CourtroomSession(
        session_id="session_trophy_test",
        case_id=trophy_case.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        created_at="2026-11-05T00:00:00"
    )
    session_2 = CourtroomSession(
        session_id="session_bicycle_test",
        case_id=bicycle_case.id,
        player_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        created_at="2026-11-05T00:00:00"
    )

    UniversalJudicialEngine.initialize_session_evidence(trophy_case, session_1)
    UniversalJudicialEngine.initialize_session_evidence(bicycle_case, session_2)

    assert len(session_1.evidence_registry) == len(trophy_case.evidence)
    assert len(session_2.evidence_registry) == len(bicycle_case.evidence)
    # Check case isolation
    for ex in session_1.evidence_registry.values():
        assert ex.case_id == trophy_case.id
        assert ex.status == EvidenceStatus.UNSUBMITTED
    for ex in session_2.evidence_registry.values():
        assert ex.case_id == bicycle_case.id
        assert ex.status == EvidenceStatus.UNSUBMITTED

def test_evidence_presentation_accepted_and_rejected():
    """Verifies evidence review evaluates relevance, awards/deducts points, and generates dialogue."""
    case = CASES_DATABASE["case_trophy"]
    session = CourtroomSession(
        session_id="session_review_test",
        case_id=case.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        created_at="2026-11-05T00:00:00"
    )
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    initial_points = session.player_points

    # 1. Valid presentation of Exhibit A (Samira holding only notebook)
    result_valid, entries_valid = UniversalJudicialEngine.evaluate_presented_evidence(
        case=case,
        session=session,
        exhibit_id="EXHIBIT_A",
        user_explanation="Exhibit A shows Samira leaving holding only her thin blue notebook. A 14-inch metal trophy cannot fit inside it!"
    )
    assert result_valid.admitted is True
    assert result_valid.status == "accepted"
    assert session.evidence_registry["EXHIBIT_A"].status == EvidenceStatus.ACCEPTED
    assert session.player_points > initial_points
    assert len(entries_valid) == 3 # Player, Opposing Counsel challenge, Judge ruling
    assert entries_valid[0].speaker == SpeakerType.PLAYER
    assert entries_valid[1].speaker == SpeakerType.AI_LAWYER
    assert entries_valid[2].speaker == SpeakerType.JUDGE

    # 2. Absurd presentation of Exhibit C
    prev_points = session.player_points
    result_invalid, entries_invalid = UniversalJudicialEngine.evaluate_presented_evidence(
        case=case,
        session=session,
        exhibit_id="EXHIBIT_C",
        user_explanation="This proves alien magic moved the trophy through time travel."
    )
    assert result_invalid.admitted is False
    assert result_invalid.status == "rejected"
    assert session.evidence_registry["EXHIBIT_C"].status == EvidenceStatus.REJECTED
    assert session.player_points < prev_points

def test_verdict_readiness_not_ready_vs_ready():
    """Verifies verdict readiness checks evidence thresholds dynamically."""
    case = CASES_DATABASE["case_trophy"]
    session = CourtroomSession(
        session_id="session_readiness_test",
        case_id=case.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        created_at="2026-11-05T00:00:00"
    )
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    # State 1: Nothing presented yet -> NOT READY
    assess_1 = UniversalJudicialEngine.assess_verdict_readiness(case, session)
    assert assess_1.is_ready is False
    assert assess_1.status == "not_ready"
    assert len(assess_1.missing_elements) > 0

    # Present evidence and submit argument
    UniversalJudicialEngine.evaluate_presented_evidence(
        case=case,
        session=session,
        exhibit_id="EXHIBIT_A",
        user_explanation="Exhibit A proves Samira did not carry any trophy when exiting Lab 3."
    )
    session.current_phase = TrialPhase.CLOSING_STATEMENTS

    # State 2: Evidence presented & argument exchanged -> READY
    assess_2 = UniversalJudicialEngine.assess_verdict_readiness(case, session)
    assert assess_2.is_ready is True
    assert assess_2.status == "ready"
    assert len(assess_2.missing_elements) == 0

def test_universal_verdict_delivery_and_idempotence():
    """Verifies verdict delivery on custom case and guarantees idempotence."""
    custom_case = create_mock_custom_case()
    session = CourtroomSession(
        session_id="session_custom_verdict",
        case_id=custom_case.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.CLOSING_STATEMENTS,
        created_at="2026-11-05T00:00:00"
    )
    UniversalJudicialEngine.initialize_session_evidence(custom_case, session)

    # Present valid evidence
    UniversalJudicialEngine.evaluate_presented_evidence(
        case=custom_case,
        session=session,
        exhibit_id="EXHIBIT_A",
        user_explanation="Exhibit A confirms access token BENCH-404 was authorized by supervisor Vikram Sethi."
    )

    verdict_1 = UniversalJudicialEngine.render_universal_final_verdict(custom_case, session)
    assert verdict_1.winning_side == "player"
    assert verdict_1.player_score >= 60
    assert session.is_finished is True
    assert session.verdict is not None

    # Idempotence test: requesting verdict again should return exact same verdict object without duplicate entries
    dialogue_len = len(session.dialogue_history)
    verdict_2 = UniversalJudicialEngine.render_universal_final_verdict(custom_case, session)
    assert verdict_2.player_score == verdict_1.player_score
    assert len(session.dialogue_history) == dialogue_len # No duplicate final decree
