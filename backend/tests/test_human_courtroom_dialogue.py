import pytest
from app.models.case import DifficultyLevel, LawyerSide
from app.data.cases import CASES_DATABASE
from app.models.trial import TrialPhase
from app.ai.provider import MockAIProvider

def get_test_case():
    return CASES_DATABASE["case_trophy"]

def test_beginner_lawyer_dialogue_is_conversational_and_witty():
    provider = MockAIProvider()
    case = get_test_case()

    response = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text="Obviously Rohan stole it because he was near the room!",
        dialogue_history=[]
    )

    spoken = response.spoken_argument
    # Verify contractions or lively natural phrasing
    assert any(w in spoken.lower() for w in ["come on", "guesses", "hold on", "clue", "wait", "interesting"])
    # Verify strict absence of the robotic boilerplate forbidden by the user
    assert "your argument is unsupported by the available evidence" not in spoken.lower()
    assert "please provide sufficient proof" not in spoken.lower()

def test_intermediate_lawyer_dialogue_features_clever_rebuttal():
    provider = MockAIProvider()
    case = get_test_case()

    response = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.COUNTERARGUMENTS,
        player_latest_text="The defense had no choice but to stop suddenly.",
        dialogue_history=[]
    )

    spoken = response.spoken_argument
    assert len(spoken) > 10
    # Must be confident, conversational, and direct
    assert "your argument is unsupported by the available evidence" not in spoken.lower()

def test_expert_lawyer_dialogue_is_sharp_and_substantive():
    provider = MockAIProvider()
    case = get_test_case()

    response = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.EXPERT,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        player_latest_text="The defendant acted without regard for safety.",
        dialogue_history=[]
    )

    spoken = response.spoken_argument
    assert len(spoken) > 20
    assert any(term in spoken.lower() for term in ["code", "standards", "statutory", "duty", "proof", "theory"])

def test_judge_statements_are_encouraging_and_natural():
    provider = MockAIProvider()
    case = get_test_case()

    # Beginner opening statement
    judge_intro = provider.generate_judge_statement(
        case=case,
        phase=TrialPhase.OPENING_STATEMENTS,
        action_summary="court_opened"
    )

    assert "welcome to court" in judge_intro.lower()
    assert "clues" in judge_intro.lower()
    # No archaic Latin or rigid bureaucratic directives
    assert "all persons having business before" not in judge_intro.lower()

    # Beginner evidence phase
    judge_evidence = provider.generate_judge_statement(
        case=case,
        phase=TrialPhase.EVIDENCE_PRESENTATION,
        action_summary="phase_transition"
    )
    assert any(w in judge_evidence.lower() for w in ["slow down", "examine", "clues", "exhibit"])

