import os
import pytest
from dotenv import load_dotenv

# Ensure backend .env is loaded
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

from app.models.case import LawyerSide, DifficultyLevel
from app.models.trial import TrialPhase, DialogueEntry, SpeakerType, CourtroomActionType
from app.data.cases import get_case_by_id
from app.ai.gemini_provider import GeminiAIProvider
from app.engine.legal_case_search import LegalCaseSearchService, RealCaseCandidate

@pytest.mark.anyio
async def test_live_gemini_provider_integration():
    """
    Integration test verifying live connectivity to Google Gemini API
    using the configured GEMINI_API_KEY and GEMINI_MODEL.
    """
    api_key = os.getenv("GEMINI_API_KEY")
    assert api_key, "GEMINI_API_KEY must be configured in environment."

    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
    provider = GeminiAIProvider(api_key=api_key, model=model)

    case = get_case_by_id("case_trophy")
    assert case is not None, "Failed to load trophy case."

    # Test conversational lawyer generation with live Gemini
    dialogue_history = [
        DialogueEntry(
            id="d1",
            speaker=SpeakerType.PLAYER,
            speaker_name="Defense Counsel",
            text="The trophy was found in the janitor's locker, but the lock was broken and anyone could access it.",
            phase=TrialPhase.EVIDENCE_PRESENTATION,
            turn=1,
            action_type=CourtroomActionType.ARGUMENT,
            created_at="2026-11-07T22:00:00Z"
        )
    ]

    response = provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text=dialogue_history[0].text,
        dialogue_history=dialogue_history
    )

    assert response is not None
    assert response.spoken_argument, "Gemini must produce a spoken argument"
    assert len(response.spoken_argument) > 10
    print(f"\n[Gemini Live Output]: {response.spoken_argument}")

@pytest.mark.anyio
async def test_live_gemini_ai_precedent_explanation():
    """
    Verifies that Gemini generates grounded AI precedent explanations
    for authentic Indian court judgments.
    """
    candidate = RealCaseCandidate(
        id="kanoon_115701246",
        case_title="Shayara Bano vs Union Of India And Ors. Ministry Of Women ... on 22 August, 2017",
        citation="(2017) 9 SCC 1 / AIR 2017 SC 4609",
        court="Supreme Court of India",
        judgment_date="22 August, 2017",
        url="https://indiankanoon.org/doc/115701246/",
        summary="Supreme Court of India declared talaq-e-biddat (triple talaq) unconstitutional and void under Article 14.",
        ratio_decidendi="The practice of Talaq-e-biddat is arbitrary and violative of fundamental rights under Article 14.",
        legal_issues=["Constitutional validity", "Article 14 equality", "Arbitrariness in personal law"],
        domain="matrimonial_divorce_custody",
        verified=True
    )

    explanation = LegalCaseSearchService._generate_ai_explanation(
        query="Shayara Bano v Union of India triple talaq",
        candidate=candidate,
        category="Matrimonial & Constitutional Law"
    )

    assert explanation is not None
    assert len(explanation) > 20
    assert "Shayara Bano" in explanation or "Supreme Court" in explanation or "Article 14" in explanation or "talaq" in explanation.lower() or "precedent" in explanation.lower()
    print(f"\n[Gemini Grounded Precedent Explanation]: {explanation}")
