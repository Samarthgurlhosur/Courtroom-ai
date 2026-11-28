from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum

class EvidenceProvenanceType(str, Enum):
    AUTHENTIC_COURT_RECORD = "authentic_court_record"
    AI_SIMULATED_DOCUMENT = "ai_simulated_document"
    AI_VISUAL_RECONSTRUCTION = "ai_visual_reconstruction"
    USER_UPLOADED = "user_uploaded"

class EvidenceCategory(str, Enum):
    CCTV_STORYBOARD = "cctv_storyboard"
    SCENE_RECONSTRUCTION = "scene_reconstruction"
    FORENSIC_REPORT = "forensic_report"
    DEED_DOCUMENT = "deed_document"
    WITNESS_STATEMENT = "witness_statement"
    LOCATION_TIMELINE = "location_timeline"
    DIGITAL_RECORD = "digital_record"
    ACCIDENT_TELEMETRY = "accident_telemetry"
    CORRESPONDENCE = "correspondence"
    PHOTOGRAPHIC_RECORD = "photographic_record"

class ApprovalStatus(str, Enum):
    APPROVED = "approved"
    PENDING = "pending"
    EXCLUDED = "excluded"

class BalancedEvidenceAnalysis(BaseModel):
    depicts: str = Field(..., description="Objective description of what the exhibit depicts or records")
    related_event: str = Field(..., description="Specific case incident or timeline event this item connects to")
    disputed_issue: str = Field(..., description="Core legal or factual controversy addressed by this exhibit")
    can_establish: List[str] = Field(default_factory=list, description="Affirmative facts or baseline realities this exhibit establishes")
    cannot_establish: List[str] = Field(default_factory=list, description="Explicit boundaries of what this exhibit cannot prove on its own")
    limitations: List[str] = Field(default_factory=list, description="Ambiguities, blind spots, missing corroboration, or technical limitations")
    prosecution_interpretation: str = Field(..., description="How prosecution / plaintiff builds their theory using this item")
    defense_interpretation: str = Field(..., description="How defense counters or reinterprets this item in favor of client")

class EvidenceValidationResult(BaseModel):
    is_valid: bool = True
    flags: List[str] = Field(default_factory=list)
    relevance_score: float = 1.0
    timeline_consistent: bool = True
    provenance_verified: bool = True
    validation_notes: str = ""

class StoryboardPanel(BaseModel):
    panel_index: int
    timestamp_offset: str
    caption: str
    camera_angle: str = "Wide Angle"
    visual_description: str
    focal_action: str

class VisualAssetSpec(BaseModel):
    asset_type: str = "comic_storyboard"  # "comic_storyboard", "crime_scene_3d", "property_boundary_map", "network_trace_diagram", "forensic_chart"
    svg_data: Optional[str] = None
    panels: List[StoryboardPanel] = Field(default_factory=list)
    aspect_ratio: str = "16:9"
    style_theme: str = "comic_noir"  # "comic_noir", "courtroom_technical", "blueprint_isometric"
    disclaimer: str = "AI-Generated Stylized Simulation — Not Genuine CCTV/Original Photo"

class EvidencePlanRequirement(BaseModel):
    exhibit_id: str
    title: str
    exhibit_label: str
    category: EvidenceCategory
    evidence_type: str  # "video", "diagram", "statement", "ai_document"
    provenance_type: EvidenceProvenanceType
    depicts: str
    related_event: str
    disputed_issue: str
    priority: int = 1
    visual_spec: Optional[VisualAssetSpec] = None
    document_prompt: Optional[str] = None

class EvidenceGenerationJob(BaseModel):
    job_id: str
    case_id: str
    status: str = "queued"  # "queued", "planning", "generating", "validating", "completed", "failed"
    progress_pct: int = 0
    total_exhibits: int = 0
    completed_exhibits: int = 0
    stage_message: str = "Initializing Evidence Engine..."
    created_at: str
    updated_at: str
    error: Optional[str] = None

class EvidenceApprovalUpdateRequest(BaseModel):
    approval_status: ApprovalStatus
    user_notes: Optional[str] = None
    edited_description: Optional[str] = None

class EvidenceRegenerateRequest(BaseModel):
    exhibit_id: str
    guidance: Optional[str] = None
