from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum
from .case import LawyerSide, DifficultyLevel

class TrialPhase(str, Enum):
    PREPARATION = "preparation"
    OPENING_STATEMENTS = "opening_statements"
    EVIDENCE_PRESENTATION = "evidence_presentation"
    EVIDENCE_REVIEW = "evidence_review"
    WITNESS_EXAMINATION = "witness_examination"
    COUNTERARGUMENTS = "counterarguments"
    CLOSING_STATEMENTS = "closing_statements"
    VERDICT_READY = "verdict_ready"
    VERDICT_PENDING = "verdict_pending"
    VERDICT = "verdict"

class ObjectionType(str, Enum):
    IRRELEVANT = "irrelevant"
    CONTRADICTS_EVIDENCE = "contradicts_evidence"
    UNSUPPORTED_CLAIM = "unsupported_claim"
    LEADING_QUESTION = "leading_question"

class SpeakerType(str, Enum):
    PLAYER = "player"
    AI_LAWYER = "ai_lawyer"
    JUDGE = "judge"

class CourtroomActionType(str, Enum):
    ARGUMENT = "argument"
    EVIDENCE_CITATION = "evidence_citation"
    EVIDENCE_PRESENTATION = "evidence_presentation"
    EVIDENCE_RULING = "evidence_ruling"
    QUESTION = "question"
    OBJECTION = "objection"
    CLOSING = "closing"
    VERDICT_READINESS = "verdict_readiness"

class EvidenceSubmission(BaseModel):
    exhibit_id: str
    explanation: Optional[str] = None
    user_explanation: Optional[str] = None
    turn_id: Optional[str] = None

    def get_explanation(self) -> str:
        return (self.explanation or self.user_explanation or "").strip()

class EvidenceReviewResult(BaseModel):
    exhibit_id: str
    status: str  # "accepted" | "rejected" | "clarification_required"
    ruling_text: str
    judge_explanation: str
    opposing_counsel_challenge: Optional[str] = None
    points_awarded: int = 0
    admitted: bool = False

class VerdictReadinessAssessment(BaseModel):
    is_ready: bool
    status: str  # "ready" | "not_ready"
    reason: str
    missing_elements: List[str] = []
    reviewed_evidence_count: int = 0
    required_evidence_count: int = 1
    arguments_count: int = 0
    pending_contradictions: List[str] = []
    suggested_next_steps: List[str] = []

class DialogueEntry(BaseModel):
    id: str
    phase: TrialPhase
    speaker: SpeakerType
    text: str
    cited_exhibit_id: Optional[str] = None
    action_type: CourtroomActionType
    created_at: str
    metadata: Dict[str, Any] = {}

class ArgumentSubmission(BaseModel):
    text: str
    cited_exhibit_id: Optional[str] = None
    action_type: CourtroomActionType = CourtroomActionType.ARGUMENT
    turn_id: Optional[str] = None
    is_interruption: Optional[bool] = False
    interrupted_speaker: Optional[str] = None
    interrupted_text: Optional[str] = None
    intent: Optional[str] = None
    requested_exhibit_id: Optional[str] = None

class ObjectionSubmission(BaseModel):
    objection_type: ObjectionType
    target_statement_id: Optional[str] = None
    reason: Optional[str] = None

class ObjectionRuling(BaseModel):
    objection_type: ObjectionType
    is_sustained: bool
    explanation: str
    judge_comment: str

class LawyerResponse(BaseModel):
    spoken_argument: str
    supporting_facts: List[str]
    cited_exhibit_id: Optional[str] = None
    presented_exhibit_id: Optional[str] = None
    presented_exhibit_label: Optional[str] = None
    exhibit_relevance_summary: Optional[str] = None
    exhibit_limitations: Optional[List[str]] = None
    is_answering_interruption: Optional[bool] = False
    addressed_objection_history: Optional[str] = None
    objection_raised: Optional[ObjectionType] = None
    confidence_level: float = 0.8
    suggested_hint: Optional[str] = None

class VerdictResult(BaseModel):
    winning_side: str  # "player", "ai_lawyer", or "inconclusive"
    player_score: int  # 0 to 100
    ai_score: int
    ruling_summary: str
    explanation: str
    strongest_player_argument: str
    strongest_ai_argument: str
    best_evidence_citation: str
    missed_opportunities: List[str]
    improvement_tips: List[str]
    xp_earned: int
    stars: int  # 1 to 3
    unlocked_achievements: List[str]
    hidden_ground_truth_revealed: str
    # Stage 3 Judicial Intelligence & Comprehensive Verdict Fields
    standard_of_proof: Optional[str] = "preponderance_of_probabilities"
    case_summary: Optional[str] = None
    adjudicated_issues: List[str] = []
    evaluated_evidence: List[Dict[str, Any]] = []
    adversarial_arguments_evaluated: List[Dict[str, Any]] = []
    statutory_principles_applied: List[str] = []
    final_determination: Optional[str] = None
    remaining_uncertainties: List[str] = []
    downloadable_judgment_url: Optional[str] = None
    xp_breakdown: Dict[str, int] = {}
