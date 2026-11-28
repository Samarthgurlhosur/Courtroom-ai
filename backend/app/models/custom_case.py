from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from .case import EvidenceType, LawyerSide, TimestampNote, EvidenceItem, WitnessStatement, TimelineEvent, DifficultyLevel

class LegalSourceCitation(BaseModel):
    id: str
    title: str
    url: str
    publisher: str
    retrieval_timestamp: str
    snippet: str
    source_type: str = "primary_statute"  # "primary_statute", "judicial_precedent", "secondary_commentary", "procedural_code"
    verification_status: str = "verified_live"  # "verified_live", "curated_primary", "unverified_secondary"
    legal_proposition: Optional[str] = None

class ResearchDossier(BaseModel):
    status: str = "offline_synthesis"  # "live_gemini_grounded", "live_web_retrieved", "offline_synthesis"
    is_live: bool = False
    queries_executed: List[str] = []
    sources: List[LegalSourceCitation] = []
    statutes_applicable: List[str] = []
    precedents_referenced: List[str] = []
    evidentiary_standards: List[str] = []
    limitations_and_gaps: List[str] = []
    research_timestamp: str = ""

class CustomCaseInterpretRequest(BaseModel):
    description: str = Field(..., min_length=10, max_length=2000, description="Natural language description of the fictional case")
    preferred_side: Optional[str] = Field("defense", description="'defense' or 'prosecution' / 'plaintiff'")
    jurisdiction: Optional[str] = Field("Indian Penal Code / Criminal Law", description="Legal framework jurisdiction")

class CustomCaseInterpretation(BaseModel):
    case_id: str
    title: str
    case_number: str
    case_type: str  # e.g., "Criminal Homicide", "Financial Fraud", "Commercial Theft", "Civil Dispute"
    location: str
    summary: str
    prosecution_name: str
    prosecution_role: str
    prosecution_claim: str
    defense_name: str
    defense_role: str
    defense_claim: str
    disputed_facts: List[str]
    legal_principles: List[str]
    complexity: str  # "Beginner", "Intermediate", "Expert"
    suggested_evidence_plan: List[Dict[str, Any]]
    research_dossier: Optional[ResearchDossier] = None
    fictional_disclaimer: str = "This case is a 100% fictional legal simulation generated for educational purposes. All characters and situations are fictitious."

class SceneKeyMoment(BaseModel):
    seconds: float
    time_str: str
    event: str
    is_key_moment: bool = False
    is_contradiction: bool = False

class SceneActor(BaseModel):
    name: str
    role: str
    color: str = "#f59e0b"
    path: str = "walks_in"  # "walks_in", "flees", "drives_through", "stationary", "gestures"

class SceneAnimationSpec(BaseModel):
    scene_type: str = "cctv_alley"  # "cctv_alley", "cctv_store", "dashcam", "forensic_report", "office_surveillance", "street_cam"
    camera_label: str = "CAM-01: SURVEILLANCE FEED"
    timestamp_display: str = "23:14:00"
    weather_lighting: str = "night_rain"  # "night_rain", "dim_neon", "daylight", "indoor_fluorescent"
    key_moments: List[SceneKeyMoment] = []
    actors: List[SceneActor] = []
    disclaimer: str = "Simulated Fictional Digital Reconstruction"
    partial_reconstruction: bool = False

class CustomEvidenceCreateRequest(BaseModel):
    title: str
    exhibit_label: str
    evidence_type: EvidenceType = EvidenceType.VIDEO
    category: str = "cctv_video"  # "documents", "witness_testimony", "cctv_video", "images", "timeline", "forensic_reports"
    description: str
    critical_fact: str
    supports_side: Optional[LawyerSide] = None
    timestamps: List[TimestampNote] = []
    source_url: Optional[str] = None
    poster_url: Optional[str] = None
    scene_spec: Optional[SceneAnimationSpec] = None

class CustomCaseGenerateAllRequest(BaseModel):
    description: str
    preferred_side: Optional[LawyerSide] = LawyerSide.DEFENSE
    difficulty: Optional[DifficultyLevel] = DifficultyLevel.INTERMEDIATE
    interpretation: Optional[Dict[str, Any]] = None

class RegenerateExhibitRequest(BaseModel):
    exhibit_id: str
    instruction: Optional[str] = None

class CustomCaseSummaryResponse(BaseModel):
    id: str
    case_number: str
    title: str
    subtitle: str
    summary: str
    incident_type: str
    location: str
    weather: str
    plaintiff_name: str
    plaintiff_role: str
    defense_name: str
    defense_role: str
    evidence_count: int
    witness_count: int
    timeline_count: int
    is_custom: bool = True
