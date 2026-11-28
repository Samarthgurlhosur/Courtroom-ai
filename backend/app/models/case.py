from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum

class DifficultyLevel(str, Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    EXPERT = "expert"

class LawyerSide(str, Enum):
    PLAINTIFF = "plaintiff"
    DEFENSE = "defense"

class EvidenceType(str, Enum):
    VIDEO = "video"
    DIAGRAM = "diagram"
    STATEMENT = "statement"
    TIMELINE = "timeline"
    USER_IMAGE = "user_image"
    USER_SKETCH = "user_sketch"
    AI_DOCUMENT = "ai_document"

class EvidenceStatus(str, Enum):
    UNSUBMITTED = "unsubmitted"
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    CLARIFICATION_REQUIRED = "clarification_required"

class TimestampNote(BaseModel):
    time_str: str  # e.g., "00:04"
    seconds: float
    description: str
    is_key_moment: bool = False

class EvidenceItem(BaseModel):
    id: str  # e.g., "EXHIBIT_A"
    title: str
    exhibit_label: str  # e.g., "Exhibit A — Intersection CCTV"
    evidence_type: EvidenceType
    description: str
    source_url: Optional[str] = None
    poster_url: Optional[str] = None
    timestamps: List[TimestampNote] = []
    supports_side: Optional[LawyerSide] = None
    critical_fact: str
    category: Optional[str] = "cctv_video"
    scene_spec: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None
    provenance: Optional[str] = None
    reliability_notes: Optional[str] = None
    questions_for_cross_exam: Optional[List[str]] = None
    related_exhibit_ids: Optional[List[str]] = None
    case_id: Optional[str] = None
    creator: Optional[str] = "system"  # "system" | "user" | "ai_generator"
    created_at: Optional[str] = None
    relevance: Optional[str] = None
    status: EvidenceStatus = EvidenceStatus.UNSUBMITTED
    judicial_explanation: Optional[str] = None
    admission_reason: Optional[str] = None
    rejection_reason: Optional[str] = None
    presented_by: Optional[str] = None
    presentation_purpose: Optional[str] = None
    approval_status: Optional[str] = "approved"  # "approved", "pending", "excluded"
    provenance_type: Optional[str] = "ai_visual_reconstruction"  # "authentic_court_record", "ai_simulated_document", "ai_visual_reconstruction", "user_uploaded"
    balanced_analysis: Optional[Dict[str, Any]] = None
    document_content: Optional[str] = None
    visual_asset_data: Optional[Dict[str, Any]] = None
    pdf_url: Optional[str] = None
    media_status: Optional[str] = "completed"
    generation_metrics: Optional[Dict[str, Any]] = None
    prompt_id: Optional[str] = None
    is_animated: Optional[bool] = False
    user_notes: Optional[str] = None
    version: int = 1
    validation_flags: List[str] = []

class WitnessStatement(BaseModel):
    id: str
    witness_name: str
    occupation: str
    testimony: str
    credibility_notes: str
    supports_side: Optional[LawyerSide] = None

class TimelineEvent(BaseModel):
    time: str
    event: str
    disputed_by: Optional[str] = None

class CaseScenario(BaseModel):
    id: str
    case_number: str
    title: str
    subtitle: str
    summary: str
    incident_type: str
    weather: str
    location: str
    plaintiff_name: str
    plaintiff_role: str
    plaintiff_claim: str
    defense_name: str
    defense_role: str
    defense_claim: str
    legal_principles: List[str]
    evidence: List[EvidenceItem]
    witnesses: List[WitnessStatement]
    timeline: List[TimelineEvent]
    thumbnail_color: str
    difficulty_level: Optional[DifficultyLevel] = DifficultyLevel.BEGINNER
    target_age_group: Optional[str] = "10+"
    hidden_ground_truth: Dict[str, Any]
    research_dossier: Optional[Dict[str, Any]] = None
    is_custom: Optional[bool] = False
    case_origin: Optional[str] = "predefined"  # "predefined" | "rag" | "custom"

def get_case_origin(case: CaseScenario) -> str:
    """Returns the canonical case origin: 'predefined', 'rag', or 'custom'."""
    if getattr(case, "case_origin", None) in ["rag", "custom", "predefined"]:
        return case.case_origin
    if case.id.startswith("sim_"):
        return "rag"
    if case.id.startswith("custom_case_") or getattr(case, "is_custom", False):
        return "custom"
    return "predefined"

