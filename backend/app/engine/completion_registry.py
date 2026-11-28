import os
import json
import logging
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime
from pydantic import BaseModel

logger = logging.getLogger(__name__)

class CompletedCaseRecord(BaseModel):
    session_id: str
    case_id: str
    case_title: str
    completed_at: str
    player_side: str
    difficulty: str
    winning_side: str
    player_score: int
    stars: int
    xp_awarded: int
    xp_breakdown: Dict[str, int]
    ruling_summary: str
    downloadable_judgment_url: Optional[str] = None

class CompletionRegistry:
    """
    Manages user trial completions, history records, and guaranteed idempotent XP persistence.
    """
    _completed_cases: Dict[str, CompletedCaseRecord] = {}  # session_id -> record
    _total_xp: int = 1200 # Initial starting progression XP
    _user_level: int = 1

    @classmethod
    def calculate_transparent_xp(
        cls,
        winning_side: str,
        player_score: int,
        stars: int,
        objections_sustained: int,
        objections_count: int,
        admitted_evidence_count: int,
        coherent_arguments_count: int
    ) -> Tuple[int, Dict[str, int]]:
        """
        Calculates a fully transparent, auditable XP breakdown:
        - Objection accuracy
        - Evidence presentation
        - Argument coherence and legal reasoning
        - Verdict outcome
        """
        # 1. Objection accuracy
        overruled = max(0, objections_count - objections_sustained)
        objection_xp = max(0, (objections_sustained * 25) - (overruled * 10))

        # 2. Evidence presentation & admission
        evidence_xp = min(120, admitted_evidence_count * 30)

        # 3. Argument coherence & statutory depth
        coherence_xp = min(150, coherent_arguments_count * 25)

        # 4. Verdict outcome bonus
        if winning_side == "player":
            verdict_xp = 150 + (stars * 30)
        elif winning_side == "inconclusive":
            verdict_xp = 75 + (stars * 15)
        else:
            verdict_xp = 40 + (stars * 10)

        total_earned = objection_xp + evidence_xp + coherence_xp + verdict_xp

        breakdown = {
            "objection_accuracy": objection_xp,
            "evidence_presentation": evidence_xp,
            "argument_coherence": coherence_xp,
            "verdict_outcome": verdict_xp,
            "total_xp": total_earned
        }
        return total_earned, breakdown

    @classmethod
    def register_case_completion(
        cls,
        session_id: str,
        case_id: str,
        case_title: str,
        player_side: str,
        difficulty: str,
        winning_side: str,
        player_score: int,
        stars: int,
        xp_earned: int,
        xp_breakdown: Dict[str, int],
        ruling_summary: str,
        downloadable_judgment_url: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Registers completion idempotently.
        If session_id was already awarded XP, returns the existing record without incrementing total XP.
        """
        if session_id in cls._completed_cases:
            existing = cls._completed_cases[session_id]
            logger.info(f"Session {session_id} already registered. Returning existing idempotent record.")
            return {
                "is_duplicate": True,
                "record": existing.model_dump(),
                "total_xp": cls._total_xp,
                "user_level": cls._calculate_level(cls._total_xp),
                "message": "Trial previously recorded; XP award is idempotent."
            }

        record = CompletedCaseRecord(
            session_id=session_id,
            case_id=case_id,
            case_title=case_title,
            completed_at=datetime.utcnow().isoformat(),
            player_side=player_side,
            difficulty=difficulty,
            winning_side=winning_side,
            player_score=player_score,
            stars=stars,
            xp_awarded=xp_earned,
            xp_breakdown=xp_breakdown,
            ruling_summary=ruling_summary,
            downloadable_judgment_url=downloadable_judgment_url
        )

        cls._completed_cases[session_id] = record
        cls._total_xp += xp_earned
        cls._user_level = cls._calculate_level(cls._total_xp)

        logger.info(f"Registered completion for {session_id}: +{xp_earned} XP. Total XP: {cls._total_xp}")
        return {
            "is_duplicate": False,
            "record": record.model_dump(),
            "total_xp": cls._total_xp,
            "user_level": cls._user_level,
            "message": "Case completed successfully and XP awarded."
        }

    @classmethod
    def get_completion_history(cls) -> List[Dict[str, Any]]:
        return [r.model_dump() for r in cls._completed_cases.values()]

    @classmethod
    def get_user_profile(cls) -> Dict[str, Any]:
        return {
            "total_xp": cls._total_xp,
            "user_level": cls._calculate_level(cls._total_xp),
            "completed_cases_count": len(cls._completed_cases),
            "history": cls.get_completion_history()
        }

    @classmethod
    def _calculate_level(cls, xp: int) -> int:
        # 0 - 500: Lvl 1; 501 - 1500: Lvl 2; 1501 - 3000: Lvl 3; 3001+: Lvl 4+
        if xp < 500:
            return 1
        elif xp < 1500:
            return 2
        elif xp < 3000:
            return 3
        elif xp < 5000:
            return 4
        return 5 + ((xp - 5000) // 2500)
