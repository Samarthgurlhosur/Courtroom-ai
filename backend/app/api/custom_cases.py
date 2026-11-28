from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Depends
from pydantic import BaseModel
from typing import Dict, Any, List, Optional, Tuple
import os
import time
import uuid
import shutil
from pathlib import Path
from datetime import datetime

from ..models.custom_case import (
    CustomCaseInterpretRequest, CustomCaseInterpretation,
    CustomCaseGenerateAllRequest, CustomEvidenceCreateRequest,
    RegenerateExhibitRequest
)
from ..models.case import CaseScenario, EvidenceItem, EvidenceType, LawyerSide, TimestampNote, DifficultyLevel
from ..models.session import SessionStateResponse, CourtroomSession
from ..models.trial import TrialPhase, DialogueEntry, SpeakerType, CourtroomActionType
from ..engine.custom_case_generator import CustomCaseGeneratorService
from ..engine.state_machine import CourtroomStateMachine, PHASE_NAMES
from ..engine.judicial_engine import UniversalJudicialEngine
from ..engine.evidence_media_engine import evidence_media_engine
from ..data.cases import get_case_by_id, register_custom_case
from ..api.sessions import SESSIONS
from ..ai.provider import get_ai_provider
from ..logger import log_event
from .auth_middleware import get_current_user_optional, get_current_user
from ..database.courtroom_db import courtroom_db

router = APIRouter(prefix="/custom-cases", tags=["custom-cases"])

# In-memory store for case interpretations and custom drafts
INTERPRETATIONS: Dict[str, CustomCaseInterpretation] = {}
_INTERPRETATION_CACHE: Dict[str, Tuple[float, CustomCaseInterpretation]] = {}
_INTERPRET_CACHE_TTL: float = 900.0  # 15 minutes
_GENERATION_JOBS: Dict[str, Dict[str, Any]] = {}

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".txt", ".pdf", ".png", ".jpg", ".jpeg", ".mp4", ".webm", ".json"}
MAX_FILE_SIZE = 25 * 1024 * 1024  # 25 MB

def mask_ground_truth(case: CaseScenario) -> Dict[str, Any]:
    """Ensures hidden ground truth is never sent to the browser."""
    data = case.model_dump()
    data.pop("hidden_ground_truth", None)
    return data

@router.get("/jobs/{job_id}")
async def get_generation_job_status(job_id: str):
    """Pollable endpoint for background generation job status."""
    job = _GENERATION_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@router.post("/interpret", response_model=CustomCaseInterpretation)
async def interpret_custom_case(req: CustomCaseInterpretRequest):
    """
    Step 1: Interprets natural language description into concise structured case outline.
    Conducts live legal research, indexes authoritative sources with FAISS,
    and extracts title, parties, disputed facts, legal principles, and evidence plan.
    Caches interpretations for 15 minutes to eliminate duplicate AI calls.
    """
    cache_key = f"{req.description.strip().lower()}__{req.preferred_side or 'defense'}"
    now = time.time()
    if cache_key in _INTERPRETATION_CACHE:
        c_time, c_val = _INTERPRETATION_CACHE[cache_key]
        if (now - c_time) < _INTERPRET_CACHE_TTL:
            log_event("INFO", "api_interpret_cache_hit", prompt_len=len(req.description))
            INTERPRETATIONS[c_val.case_id] = c_val
            return c_val

    req_id = f"req_{uuid.uuid4().hex[:8]}"
    log_event("INFO", "api_interpret_received", request_id=req_id, prompt_len=len(req.description))
    
    interpretation = await CustomCaseGeneratorService.interpret_description(
        description=req.description,
        preferred_side=req.preferred_side or "defense",
        jurisdiction=req.jurisdiction or "Indian Penal Code",
        request_id=req_id
    )
    INTERPRETATIONS[interpretation.case_id] = interpretation
    _INTERPRETATION_CACHE[cache_key] = (now, interpretation)
    return interpretation

@router.post("/generate-all", response_model=Dict[str, Any])
async def generate_all_case_materials(
    req: CustomCaseGenerateAllRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """
    Option C: Generates a complete canonical case with all exhibits,
    playable visual scene specs, witness depositions, timeline, and hidden rubric.
    """
    req_id = f"req_{uuid.uuid4().hex[:8]}"
    log_event("INFO", "api_generate_all_received", request_id=req_id, prompt_len=len(req.description))

    interp_data = req.interpretation
    if not interp_data:
        # Check if cached interpretation exists by description
        found_interp = next((v for v in INTERPRETATIONS.values() if req.description in v.summary or v.summary in req.description), None)
        if found_interp:
            interp_data = found_interp.model_dump()
        else:
            new_interp = await CustomCaseGeneratorService.interpret_description(
                description=req.description,
                preferred_side=req.preferred_side.value if req.preferred_side else "defense",
                request_id=req_id
            )
            interp_data = new_interp.model_dump()

    case = await CustomCaseGeneratorService.generate_complete_case(
        description=req.description,
        interpretation=interp_data,
        preferred_side=req.preferred_side or LawyerSide.DEFENSE,
        difficulty=req.difficulty or DifficultyLevel.INTERMEDIATE,
        request_id=req_id
    )

    # Register in active case database
    register_custom_case(case)

    # Persist in user isolation database if authenticated
    if current_user:
        try:
            courtroom_db.save_user_case(user_id=current_user["id"], case_data=case.model_dump())
        except Exception as exc:
            logger.error(f"Error persisting user case in courtroom_db: {exc}")

    # Strictly bypassed for user-created custom cases: no ComfyUI, no FFmpeg, no video generation.
    # Custom cases use clean, structured text-based paper exhibits.
    log_event(
        "INFO", 
        "case_persisted", 
        request_id=req_id, 
        case_id=case.id, 
        title=case.title, 
        exhibits_count=len(case.evidence)
    )

    # Return safe public view (hidden ground truth stripped)
    return mask_ground_truth(case)

@router.get("/user/my-cases", response_model=List[Dict[str, Any]])
def list_my_custom_cases(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Returns only custom cases created by the logged-in user."""
    cases = courtroom_db.list_user_cases(user_id=current_user["id"])
    return [mask_ground_truth(CaseScenario.model_validate(c)) for c in cases]

@router.get("/{case_id}", response_model=Dict[str, Any])
def get_custom_case(
    case_id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Retrieves the custom case file for review with user isolation check."""
    # Check ownership in courtroom database
    user_id = current_user["id"] if current_user else None
    is_admin = current_user.get("role") in ("Admin", "Super Admin") if current_user else False

    # Check if case exists in database
    db_case = courtroom_db.get_user_case(case_id, user_id=user_id, is_admin=is_admin)
    if db_case:
        # User is allowed
        case = CaseScenario.model_validate(db_case)
        return mask_ground_truth(case)

    # Fallback to in-memory case database
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Custom case not found")
    
    # If case exists in database under another user, restrict access
    raw_case = courtroom_db.get_user_case(case_id, is_admin=True)
    if raw_case and raw_case.get("user_id"):
        if not current_user or (raw_case["user_id"] != current_user["id"] and not is_admin):
            raise HTTPException(status_code=403, detail="Access denied: this case belongs to another user")

    return mask_ground_truth(case)

@router.post("/{case_id}/evidence", response_model=Dict[str, Any])
def add_custom_evidence(case_id: str, req: CustomEvidenceCreateRequest):
    """
    Option B: Lets users add their own custom evidence item manually.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Custom case not found")

    exhibit_letter = chr(65 + len(case.evidence))  # e.g., 'E', 'F'
    new_id = f"EXHIBIT_{exhibit_letter}"

    new_item = EvidenceItem(
        id=new_id,
        title=req.title,
        exhibit_label=req.exhibit_label or f"Exhibit {exhibit_letter} — {req.title}",
        evidence_type=req.evidence_type,
        category=req.category,
        description=req.description,
        critical_fact=req.critical_fact,
        supports_side=req.supports_side,
        timestamps=req.timestamps,
        source_url=req.source_url,
        poster_url=req.poster_url,
        scene_spec=req.scene_spec.model_dump() if req.scene_spec else None
    )

    case.evidence.append(new_item)
    register_custom_case(case)
    return mask_ground_truth(case)

@router.post("/{case_id}/upload")
async def upload_evidence_file(case_id: str, file: UploadFile = File(...)):
    """
    Option A: Uploads an evidence file (PDF, TXT, image, video clip).
    Validates file type and size, stores securely, and extracts initial facts.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Custom case not found")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400, 
            detail=f"Unsupported file format '{ext}'. Allowed formats: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    file_id = f"upload_{uuid.uuid4().hex[:8]}"
    case_upload_dir = UPLOAD_DIR / case_id
    case_upload_dir.mkdir(parents=True, exist_ok=True)
    destination = case_upload_dir / f"{file_id}{ext}"

    # Read and validate size
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File exceeds maximum allowed size of 25MB.")

    with open(destination, "wb") as f:
        f.write(contents)

    source_url = f"/uploads/{case_id}/{file_id}{ext}"
    extracted_summary = f"Uploaded document: {file.filename} (Size: {len(contents) // 1024} KB)"

    # Determine evidence type based on file extension
    evidence_type = EvidenceType.DIAGRAM
    category = "documents"
    if ext in [".mp4", ".webm"]:
        evidence_type = EvidenceType.VIDEO
        category = "cctv_video"
    elif ext in [".png", ".jpg", ".jpeg"]:
        evidence_type = EvidenceType.DIAGRAM
        category = "images"
    elif ext in [".txt", ".pdf"]:
        evidence_type = EvidenceType.STATEMENT
        category = "documents"

    # Append to case exhibits
    exhibit_letter = chr(65 + len(case.evidence))
    new_exhibit = EvidenceItem(
        id=f"EXHIBIT_{exhibit_letter}",
        title=f"Uploaded File: {file.filename}",
        exhibit_label=f"Exhibit {exhibit_letter} — {file.filename}",
        evidence_type=evidence_type,
        category=category,
        description=extracted_summary,
        critical_fact=f"Authentic file exhibit uploaded by counsel: {file.filename}",
        source_url=source_url,
        timestamps=[
            TimestampNote(time_str="00:00", seconds=0.0, description=f"Exhibit {file.filename} opened into evidence.")
        ]
    )
    case.evidence.append(new_exhibit)
    register_custom_case(case)

    return {
        "status": "success",
        "file_id": file_id,
        "filename": file.filename,
        "source_url": source_url,
        "exhibit": new_exhibit.model_dump(),
        "case": mask_ground_truth(case)
    }

class EvidenceStatusUpdateRequest(BaseModel):
    approval_status: Optional[str] = "approved"  # "approved", "pending", "excluded"
    user_notes: Optional[str] = None
    edited_description: Optional[str] = None
    edited_title: Optional[str] = None

@router.get("/{case_id}/evidence", response_model=Dict[str, Any])
def get_case_evidence_inventory(case_id: str):
    """
    Returns the complete structured evidence collection for a case,
    including approval statuses, balanced analyses, visual specs, and validation flags.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    approved_count = sum(1 for e in case.evidence if getattr(e, "approval_status", "approved") == "approved")
    total_count = len(case.evidence)

    return {
        "case_id": case.id,
        "title": case.title,
        "total_count": total_count,
        "approved_count": approved_count,
        "evidence": [e.model_dump() for e in case.evidence]
    }

@router.post("/{case_id}/evidence/{exhibit_id}/status", response_model=Dict[str, Any])
def update_exhibit_status(case_id: str, exhibit_id: str, req: EvidenceStatusUpdateRequest):
    """
    Updates an exhibit's approval status (approved / pending / excluded),
    user trial notes, or edited description from the Evidence Review Desk.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    target_exhibit = None
    for ex in case.evidence:
        if ex.id == exhibit_id:
            target_exhibit = ex
            if req.approval_status:
                ex.approval_status = req.approval_status
            if req.user_notes is not None:
                ex.user_notes = req.user_notes
            if req.edited_description:
                ex.description = req.edited_description
            if req.edited_title:
                ex.title = req.edited_title
            ex.version = getattr(ex, "version", 1) + 1
            break

    if not target_exhibit:
        raise HTTPException(status_code=404, detail=f"Exhibit '{exhibit_id}' not found in case '{case_id}'")

    register_custom_case(case)
    return {
        "status": "success",
        "exhibit": target_exhibit.model_dump(),
        "case": mask_ground_truth(case)
    }

@router.delete("/{case_id}/evidence/{exhibit_id}", response_model=Dict[str, Any])
def remove_exhibit_from_case(case_id: str, exhibit_id: str):
    """
    Removes an exhibit from the case or marks it excluded.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    initial_len = len(case.evidence)
    case.evidence = [e for e in case.evidence if e.id != exhibit_id]
    if len(case.evidence) == initial_len:
        raise HTTPException(status_code=404, detail=f"Exhibit '{exhibit_id}' not found in case '{case_id}'")

    register_custom_case(case)
    return {
        "status": "success",
        "removed_exhibit_id": exhibit_id,
        "remaining_count": len(case.evidence),
        "case": mask_ground_truth(case)
    }

@router.get("/{case_id}/media-status", response_model=Dict[str, Any])
def get_case_media_status(case_id: str):
    """Returns the background media generation progress for all exhibits in this case."""
    return evidence_media_engine.get_status(case_id)

@router.post("/{case_id}/generate-media", response_model=Dict[str, Any])
def trigger_media_generation(case_id: str):
    """Triggers or retries background media generation for this case."""
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    from ..models.case import get_case_origin
    origin = get_case_origin(case)
    if origin == "predefined":
        updated_case = evidence_media_engine.generate_case_media_sync(case, force_regen=False)
        from ..data.cases import CASES_DATABASE
        CASES_DATABASE[case_id] = updated_case
        return {
            "status": "completed",
            "case_id": case_id,
            "message": "AI animated reconstruction generated successfully for predefined case.",
            "case": mask_ground_truth(updated_case),
        }

    # Paper evidence is strictly active for custom and RAG cases; ComfyUI/FFmpeg generation is bypassed.
    return {"status": "ready", "case_id": case_id, "message": "Paper evidence active; animated media generation bypassed."}

@router.post("/{case_id}/regenerate-exhibit", response_model=Dict[str, Any])
def regenerate_single_exhibit(case_id: str, req: RegenerateExhibitRequest):
    """
    Allows regenerating or refining a specific exhibit without modifying the entire case.
    Automatically routes predefined cases to the visual ComfyUI/FFmpeg re-generation engine,
    and custom cases to the paper evidence generator.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    from ..models.case import get_case_origin
    origin = get_case_origin(case)

    if origin == "predefined":
        # Predefined visual evidence regeneration
        updated_case = evidence_media_engine.regenerate_predefined_exhibit_sync(
            case=case,
            exhibit_id=req.exhibit_id,
            instruction=req.instruction or "",
        )
        return mask_ground_truth(updated_case)

    # Custom paper evidence regeneration
    updated = CustomCaseGeneratorService.regenerate_exhibit(case, req.exhibit_id, req.instruction)
    # ComfyUI/FFmpeg regeneration is bypassed for custom paper evidence.

    # Replace in case evidence list
    for idx, ev in enumerate(case.evidence):
        if ev.id == req.exhibit_id:
            case.evidence[idx] = updated
            break

    register_custom_case(case)
    return mask_ground_truth(case)

@router.post("/{case_id}/start-trial", response_model=SessionStateResponse)
def start_custom_case_trial(case_id: str, player_side: LawyerSide = LawyerSide.DEFENSE, difficulty: DifficultyLevel = DifficultyLevel.INTERMEDIATE):
    """
    Launches the 3D Courtroom with this custom case.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Custom case not found")

    session_id = f"session_{uuid.uuid4().hex[:8]}"
    initial_phase = TrialPhase.OPENING_STATEMENTS

    req_id = f"req_{uuid.uuid4().hex[:8]}"
    log_event(
        "INFO", 
        "trial_initialization", 
        request_id=req_id, 
        case_id=case_id, 
        session_id=session_id, 
        player_side=player_side.value if hasattr(player_side, "value") else str(player_side), 
        difficulty=difficulty.value if hasattr(difficulty, "value") else str(difficulty)
    )

    # Generate custom judge opening decree appropriate to case type
    ai_provider = get_ai_provider()
    judge_intro = (
        f"The Court is now in session for case {case.case_number}: {case.title}. "
        f"This hearing concerns an alleged {case.incident_type} in {case.location}. "
        f"Counsel for both sides may present their opening statements. Confine your arguments strictly to the admitted exhibits."
    )

    intro_dialogue = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=initial_phase,
        speaker=SpeakerType.JUDGE,
        text=judge_intro,
        action_type=CourtroomActionType.ARGUMENT,
        created_at=datetime.utcnow().isoformat(),
        metadata={"phase_name": PHASE_NAMES[initial_phase]}
    )

    session = CourtroomSession(
        session_id=session_id,
        case_id=case_id,
        player_side=player_side,
        difficulty=difficulty,
        current_phase=initial_phase,
        phase_turn=1,
        max_turns_per_phase=2,
        dialogue_history=[intro_dialogue],
        created_at=datetime.utcnow().isoformat()
    )

    # Universal Evidence Registry initialization for custom case
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    SESSIONS[session_id] = session

    valid_actions = CourtroomStateMachine.get_valid_actions(session)
    starters = CourtroomStateMachine.get_suggested_starters(case, session)
    progress = CourtroomStateMachine.get_phase_progress_pct(session.current_phase, session.phase_turn, session.max_turns_per_phase)

    return SessionStateResponse(
        session=session,
        valid_actions=valid_actions,
        suggested_starters=starters,
        current_speaker="player",
        phase_progress_pct=progress
    )
