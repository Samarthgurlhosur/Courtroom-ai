from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
import uuid
import asyncio
import os
from pathlib import Path
from datetime import datetime

from ..models.case import CaseScenario, LawyerSide, DifficultyLevel, EvidenceItem, EvidenceType, TimestampNote
from ..models.session import SessionStateResponse, CourtroomSession
from ..models.trial import TrialPhase, DialogueEntry, SpeakerType, CourtroomActionType
from ..engine.legal_case_search import LegalCaseSearchService, RealCaseCandidate
from ..engine.state_machine import CourtroomStateMachine, PHASE_NAMES
from ..data.cases import register_custom_case, get_case_by_id
from ..api.sessions import SESSIONS
from ..logger import log_event

router = APIRouter(prefix="/real-cases", tags=["real-cases"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_EXTENSIONS = {".txt", ".pdf", ".png", ".jpg", ".jpeg", ".mp4", ".webm", ".json"}
MAX_FILE_SIZE = 25 * 1024 * 1024  # 25 MB

# In-memory store for recently retrieved candidate judgments
RETRIEVED_CANDIDATES: Dict[str, RealCaseCandidate] = {}
_IN_FLIGHT_SEARCHES: Dict[str, asyncio.Future] = {}

class RealCaseSearchRequest(BaseModel):
    query: str = Field(..., min_length=5, max_length=1000, description="Natural language search query or scenario description")
    limit: Optional[int] = Field(5, ge=1, le=10)

class RealCaseSimulateRequest(BaseModel):
    candidate_id: str
    player_side: Optional[LawyerSide] = LawyerSide.DEFENSE
    difficulty: Optional[DifficultyLevel] = DifficultyLevel.INTERMEDIATE

def mask_ground_truth(case: CaseScenario) -> Dict[str, Any]:
    """Ensures hidden ground truth is never sent to the browser."""
    data = case.model_dump()
    data.pop("hidden_ground_truth", None)
    return data

@router.post("/search")
async def search_real_cases(req: RealCaseSearchRequest) -> Dict[str, Any]:
    """
    Flow A: Real Internet Case Search.
    Searches authoritative Indian judicial repositories (Indian Kanoon, Supreme Court)
    for authentic historical judgments, citations, and court records.
    Deduplicates in-flight requests and serves cached results sub-second.
    """
    search_key = f"{req.query.strip().lower()}__l{req.limit or 5}"
    if search_key in _IN_FLIGHT_SEARCHES:
        return await _IN_FLIGHT_SEARCHES[search_key]

    loop = asyncio.get_running_loop()
    fut = loop.create_future()
    _IN_FLIGHT_SEARCHES[search_key] = fut

    try:
        req_id = f"req_{uuid.uuid4().hex[:8]}"
        analysis = LegalCaseSearchService.analyze_prompt(req.query, request_id=req_id)

        candidates = await LegalCaseSearchService.search_real_cases(
            prompt_or_query=req.query,
            limit=req.limit or 5,
            request_id=req_id
        )

        for c in candidates:
            RETRIEVED_CANDIDATES[c.id] = c

        is_success = len(candidates) > 0
        has_fallback = any(getattr(c, "is_fallback", False) for c in candidates)
        retrieval_mode = "verified_landmark_archive" if has_fallback else "live_repository"

        if is_success:
            if has_fallback:
                msg = f"Retrieved {len(candidates)} verified Supreme Court landmark authorities from legal archive repository (Verified Landmark Mode)."
            else:
                msg = f"Successfully retrieved {len(candidates)} authentic judgments from Indian judicial repositories."
        else:
            msg = "No authentic court judgments matching this query were found in Indian judicial repositories. Please refine your query or search by specific case citation."

        result = {
            "query": req.query,
            "cleaned_query": analysis.cleaned_prompt,
            "domain": analysis.domain,
            "category": analysis.category,
            "location": analysis.location,
            "typos_corrected": analysis.typos_corrected,
            "results_count": len(candidates),
            "retrieval_mode": retrieval_mode,
            "cases": [c.model_dump() for c in candidates],
            "status": "success" if is_success else "no_results",
            "message": msg
        }
        if not fut.done():
            fut.set_result(result)
        return result
    except Exception as e:
        if not fut.done():
            fut.set_exception(e)
        raise
    finally:
        _IN_FLIGHT_SEARCHES.pop(search_key, None)

@router.get("/search")
async def search_real_cases_get(
    query: Optional[str] = None,
    q: Optional[str] = None,
    limit: Optional[int] = 5
) -> Dict[str, Any]:
    """
    GET endpoint for searching real Indian court judgments via query params.
    Supports ?query=... or ?q=...
    """
    search_q = (query or q or "").strip()
    if not search_q:
        raise HTTPException(
            status_code=400,
            detail="Query parameter 'query' or 'q' is required for judgment search."
        )
    return await search_real_cases(RealCaseSearchRequest(query=search_q, limit=limit or 5))

@router.post("/simulate")
async def simulate_real_case(req: RealCaseSimulateRequest) -> Dict[str, Any]:
    """
    Flow B: Transforms a retrieved real Indian court judgment into a playable,
    educational 3D courtroom trial simulation.
    """
    candidate = RETRIEVED_CANDIDATES.get(req.candidate_id)
    if not candidate:
        raise HTTPException(
            status_code=404, 
            detail=f"Candidate case '{req.candidate_id}' not found. Please search again."
        )

    req_id = f"req_{uuid.uuid4().hex[:8]}"
    scenario = await LegalCaseSearchService.build_simulation_from_real_case(
        candidate=candidate,
        player_side=req.player_side or LawyerSide.DEFENSE,
        difficulty=req.difficulty or DifficultyLevel.INTERMEDIATE,
        request_id=req_id
    )

    # Register in active case database so courtroom engine can load it
    register_custom_case(scenario)
    # Strictly bypassed for RAG real cases: no ComfyUI, no FFmpeg, no video generation.
    # RAG cases use authentic structured text paper exhibits.

    log_event(
        "INFO",
        "real_case_simulated",
        request_id=req_id,
        case_id=scenario.id,
        title=scenario.title,
        court=candidate.court,
        citation=candidate.citation
    )

    return {
        "case": mask_ground_truth(scenario),
        "candidate": candidate.model_dump()
    }

@router.post("/start-trial/{case_id}", response_model=SessionStateResponse)
async def start_real_case_trial(
    case_id: str,
    player_side: LawyerSide = LawyerSide.DEFENSE,
    difficulty: DifficultyLevel = DifficultyLevel.INTERMEDIATE
):
    """
    Initializes an interactive 3D courtroom session based on the real case simulation.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found in courtroom registry")

    session_id = f"session_{uuid.uuid4().hex[:8]}"
    initial_phase = TrialPhase.OPENING_STATEMENTS
    req_id = f"req_{uuid.uuid4().hex[:8]}"

    log_event(
        "INFO",
        "real_case_trial_started",
        request_id=req_id,
        case_id=case_id,
        session_id=session_id,
        player_side=player_side.value if hasattr(player_side, "value") else str(player_side),
        difficulty=difficulty.value if hasattr(difficulty, "value") else str(difficulty)
    )

    judge_intro = (
        f"The Court is now convened for trial simulation: {case.title} ({case.subtitle}). "
        f"This matter arises from verified legal proceedings in {case.location}. "
        f"Both counsels shall confine their arguments strictly to the admitted record and legal precedent. "
        f"Opening statements may now begin."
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

@router.post("/{case_id}/upload")
async def upload_real_case_evidence(
    case_id: str, 
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    relevance: Optional[str] = Form(None)
):
    """
    Allows counsel to optionally upload supporting media (PDF, image, video, document)
    for a RAG real case.
    Strictly preserves the uploaded file, labels it clearly as 'user_uploaded',
    and registers it in the shared evidence registry without invoking ComfyUI or FFmpeg.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")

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

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File exceeds maximum allowed size of 25MB.")

    with open(destination, "wb") as f:
        f.write(contents)

    source_url = f"/uploads/{case_id}/{file_id}{ext}"

    # Determine type
    ev_type = EvidenceType.AI_DOCUMENT
    cat = "documents"
    if ext in [".mp4", ".webm"]:
        ev_type = EvidenceType.VIDEO
        cat = "video"
    elif ext in [".png", ".jpg", ".jpeg"]:
        ev_type = EvidenceType.USER_IMAGE
        cat = "images"
    elif ext in [".pdf"]:
        ev_type = EvidenceType.AI_DOCUMENT
        cat = "documents"

    exhibit_letter = chr(65 + len(case.evidence))
    display_title = title or f"Uploaded Supporting Material: {file.filename}"
    desc = description or f"Counsel-uploaded supporting material ({file.filename}) attached to judicial record."
    crit_fact = relevance or f"Supporting document provided by counsel to corroborate trial claims."

    new_exhibit = EvidenceItem(
        id=f"EXHIBIT_{exhibit_letter}",
        title=display_title,
        exhibit_label=f"Exhibit {exhibit_letter} — Supporting {file.filename}",
        evidence_type=ev_type,
        category=cat,
        provenance_type="user_uploaded",
        creator="user",
        approval_status="approved",
        description=desc,
        critical_fact=crit_fact,
        source_url=source_url,
        pdf_url=source_url if ext == ".pdf" else None,
        balanced_analysis={
            "depicts": f"Counsel-uploaded file: {file.filename}",
            "related_event": "Evidentiary tender during trial preparation.",
            "disputed_issue": "Corroboration of recorded factual issues.",
            "can_establish": ["Authentic content of the uploaded user file."],
            "cannot_establish": ["Official judicial finding unless admitted and verified by the court."],
            "limitations": ["User-tendered secondary exhibit subject to judicial admission and cross-examination."],
            "prosecution_interpretation": "Supports prosecution factual theory.",
            "defense_interpretation": "Supports defense contention and raises reasonable doubt."
        },
        document_content=(
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"                     USER-UPLOADED SUPPORTING CASE EXHIBIT                                  \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"CASE ID: {case.id}\n"
            f"EXHIBIT ID: EXHIBIT_{exhibit_letter}\n"
            f"FILE NAME: {file.filename}\n"
            f"PROVENANCE: User Uploaded Supporting Document (Counsel Tender)\n"
            f"SOURCE URL: {source_url}\n\n"
            f"DESCRIPTION & PURPOSE:\n"
            f"{desc}\n\n"
            f"LEGAL RELEVANCE & FACT ASSERTED:\n"
            f"{crit_fact}\n\n"
            f"NOTICE TO BENCH: This exhibit is tendered by counsel as supporting material and is distinct from "
            f"the authentic official court judgment repository records.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )
    )

    case.evidence.append(new_exhibit)
    register_custom_case(case)

    # If active session exists for this case, sync into session registry
    for sess in SESSIONS.values():
        if sess.case_id == case_id:
            sess.evidence_registry[new_exhibit.id] = new_exhibit

    log_event(
        "INFO",
        "rag_evidence_file_uploaded",
        case_id=case_id,
        filename=file.filename,
        exhibit_id=new_exhibit.id
    )

    return {
        "status": "success",
        "file_id": file_id,
        "filename": file.filename,
        "source_url": source_url,
        "exhibit": new_exhibit.model_dump(),
        "case": mask_ground_truth(case)
    }

