from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from .case import LawyerSide, DifficultyLevel, EvidenceItem
from .trial import TrialPhase, DialogueEntry, VerdictResult, VerdictReadinessAssessment

class CourtroomSession(BaseModel):
    session_id: str
    user_id: Optional[int] = None
    user_name: Optional[str] = None
    case_id: str
    player_side: LawyerSide
    difficulty: DifficultyLevel
    current_phase: TrialPhase
    phase_turn: int = 1
    max_turns_per_phase: int = 2
    dialogue_history: List[DialogueEntry] = []
    evidence_registry: Dict[str, EvidenceItem] = {}  # exhibit_id -> full tracked EvidenceItem
    evidence_notes: Dict[str, List[str]] = {}  # exhibit_id -> list of player notes
    bookmarked_timestamps: List[Dict[str, Any]] = []
    player_points: int = 0
    ai_points: int = 0
    objections_count: int = 0
    objections_sustained: int = 0
    is_finished: bool = False
    verdict: Optional[VerdictResult] = None
    verdict_readiness: Optional[VerdictReadinessAssessment] = None
    evidence_intelligence_graph: Optional[Dict[str, Any]] = None
    xp_awarded: bool = False
    downloadable_judgment_url: Optional[str] = None
    active_presented_exhibit_id: Optional[str] = None
    active_presented_by: Optional[str] = None
    verdict_request_id: Optional[str] = None
    verdict_request_status: Optional[str] = "none"  # "none" | "pending_confirmation" | "confirmed" | "cancelled"
    created_at: str

class CreateSessionRequest(BaseModel):
    case_id: str
    player_side: LawyerSide
    difficulty: DifficultyLevel = DifficultyLevel.INTERMEDIATE

class SessionStateResponse(BaseModel):
    session: CourtroomSession
    valid_actions: List[str]
    suggested_starters: List[str]
    current_speaker: str
    phase_progress_pct: int
    presented_exhibit: Optional[EvidenceItem] = None
    judge_statement: Optional[str] = None
    verdict_request_id: Optional[str] = None
