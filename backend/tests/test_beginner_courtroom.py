import pytest
from app.models.case import DifficultyLevel, LawyerSide
from app.data.cases import CASES_DATABASE
from app.engine.scoring import ScoringEngine
from app.models.trial import DialogueEntry, TrialPhase, SpeakerType
from app.ai.provider import MockAIProvider

def test_beginner_cases_present():
    assert "case_trophy" in CASES_DATABASE
    assert "case_bicycle" in CASES_DATABASE
    trophy = CASES_DATABASE["case_trophy"]
    bicycle = CASES_DATABASE["case_bicycle"]
    assert trophy.difficulty_level == DifficultyLevel.BEGINNER
    assert bicycle.difficulty_level == DifficultyLevel.BEGINNER
    assert trophy.target_age_group == "10+"
    assert len(trophy.evidence) >= 3

def test_beginner_judge_statement():
    provider = MockAIProvider()
    trophy = CASES_DATABASE["case_trophy"]
    stmt = provider.generate_judge_statement(trophy, TrialPhase.OPENING_STATEMENTS, "")
    assert "Welcome to court!" in stmt
    assert "clues" in stmt.lower()

def test_beginner_lawyer_argument_challenges_guesses():
    provider = MockAIProvider()
    trophy = CASES_DATABASE["case_trophy"]
    response = provider.generate_lawyer_argument(
        case=trophy,
        ai_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.BEGINNER,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text="Obviously she did it trust me!",
        dialogue_history=[]
    )
    assert "claim" in response.spoken_argument.lower() or "clue" in response.spoken_argument.lower()

def test_beginner_scoring_pillars():
    trophy = CASES_DATABASE["case_trophy"]
    history = [
        DialogueEntry(
            id="d1",
            phase=TrialPhase.EVIDENCE_PRESENTATION,
            speaker=SpeakerType.PLAYER,
            text="Exhibit A proves Samira is innocent because she was holding only her science notebook when leaving Lab 3.",
            cited_exhibit_id="EXHIBIT_A",
            action_type="argument",
            created_at="2026-11-05T12:00:00"
        )
    ]
    verdict = ScoringEngine.calculate_trial_verdict(
        case=trophy,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.BEGINNER,
        dialogue_history=history,
        objections_sustained=1,
        objections_count=1
    )
    assert verdict.winning_side == "player"
    assert "Learning Pillars Breakdown" in verdict.explanation
    assert "Clues & Evidence" in verdict.explanation
    assert "Clear Reasoning" in verdict.explanation
    assert "Fairness & Truth" in verdict.explanation
    assert any("Detective" in a or "Thinker" in a or "Advocate" in a for a in verdict.unlocked_achievements)
