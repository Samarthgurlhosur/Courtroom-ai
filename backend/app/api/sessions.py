from fastapi import APIRouter, HTTPException, Depends
from typing import Dict, List, Any, Optional
import uuid
from datetime import datetime

from ..models.session import (
    CourtroomSession, CreateSessionRequest, SessionStateResponse
)
from ..models.trial import TrialPhase, DialogueEntry, SpeakerType, CourtroomActionType
from ..models.case import LawyerSide
from ..data.cases import get_case_by_id
from ..engine.state_machine import CourtroomStateMachine, PHASE_NAMES
from ..engine.judicial_engine import UniversalJudicialEngine
from ..ai.provider import get_ai_provider
from .auth_middleware import get_current_user_optional, get_current_user
from ..database.courtroom_db import courtroom_db

router = APIRouter(prefix="/sessions", tags=["sessions"])

# Active trial sessions in-memory database
SESSIONS: Dict[str, CourtroomSession] = {}

def get_session_or_404(session_id: str) -> CourtroomSession:
    if session_id not in SESSIONS:
        raise HTTPException(status_code=404, detail="Session not found")
    return SESSIONS[session_id]

@router.post("", response_model=SessionStateResponse)
def create_session(
    req: CreateSessionRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    case = get_case_by_id(req.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    session_id = f"session_{uuid.uuid4().hex[:8]}"
    initial_phase = TrialPhase.OPENING_STATEMENTS

    # Initial Judge opening announcement
    ai_provider = get_ai_provider()
    judge_intro = ai_provider.generate_judge_statement(case, initial_phase, "court_opened")

    intro_dialogue = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=initial_phase,
        speaker=SpeakerType.JUDGE,
        text=judge_intro,
        action_type=CourtroomActionType.ARGUMENT,
        created_at=datetime.utcnow().isoformat(),
        metadata={"phase_name": PHASE_NAMES[initial_phase]}
    )

    user_id = current_user["id"] if current_user else None
    user_name = (current_user.get("full_name") or current_user.get("username")) if current_user else None

    session = CourtroomSession(
        session_id=session_id,
        user_id=user_id,
        user_name=user_name,
        case_id=req.case_id,
        player_side=req.player_side,
        difficulty=req.difficulty,
        current_phase=initial_phase,
        phase_turn=1,
        max_turns_per_phase=2,
        dialogue_history=[intro_dialogue],
        created_at=datetime.utcnow().isoformat()
    )

    # Universal Evidence Registry initialization for this active case
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    SESSIONS[session_id] = session

    # Persist in courtroom database
    if user_id:
        try:
            courtroom_db.save_session(session.model_dump(), user_id=user_id)
            courtroom_db.save_dialogue(session_id, intro_dialogue.model_dump())
        except Exception:
            pass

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

@router.get("/user/my-trials", response_model=List[Dict[str, Any]])
def list_my_trials(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Returns past trial sessions played by the logged-in user."""
    return courtroom_db.list_user_sessions(user_id=current_user["id"])

@router.get("/user/profile")
def get_user_profile(current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)):
    from ..engine.completion_registry import CompletionRegistry
    profile = CompletionRegistry.get_user_profile()
    if current_user:
        xp_rec = courtroom_db.get_user_xp(current_user["id"])
        profile["user_id"] = current_user["id"]
        profile["username"] = current_user.get("username")
        profile["role"] = current_user.get("role")
        if xp_rec:
            profile["total_xp"] = xp_rec["total_xp"]
            profile["user_level"] = xp_rec["level"]
            profile["rank_title"] = xp_rec["rank_title"]
            profile["cases_completed"] = xp_rec["cases_completed"]
    return profile

@router.get("/user/history")
def get_user_history():
    from ..engine.completion_registry import CompletionRegistry
    return CompletionRegistry.get_completion_history()

@router.get("/{session_id}", response_model=SessionStateResponse)
def get_session(
    session_id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    session = get_session_or_404(session_id)
    # Check user isolation
    if session.user_id:
        req_user_id = current_user["id"] if current_user else None
        is_admin = current_user.get("role") in ("Admin", "Super Admin") if current_user else False
        if not is_admin and req_user_id != session.user_id:
            raise HTTPException(status_code=403, detail="Access denied: this trial belongs to another user")

    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case associated with session not found")

    valid_actions = CourtroomStateMachine.get_valid_actions(session)
    starters = CourtroomStateMachine.get_suggested_starters(case, session)
    progress = CourtroomStateMachine.get_phase_progress_pct(session.current_phase, session.phase_turn, session.max_turns_per_phase)

    current_speaker = "player"
    if session.dialogue_history and session.dialogue_history[-1].speaker == SpeakerType.PLAYER:
        current_speaker = "ai_lawyer"

    return SessionStateResponse(
        session=session,
        valid_actions=valid_actions,
        suggested_starters=starters,
        current_speaker=current_speaker,
        phase_progress_pct=progress
    )

@router.post("/{session_id}/notes")
def save_evidence_note(session_id: str, note_data: Dict[str, Any]):
    session = get_session_or_404(session_id)
    exhibit_id = note_data.get("exhibit_id")
    note_text = note_data.get("note", "").strip()

    if not exhibit_id or not note_text:
        raise HTTPException(status_code=400, detail="Missing exhibit_id or note text")

    if exhibit_id not in session.evidence_notes:
        session.evidence_notes[exhibit_id] = []
    session.evidence_notes[exhibit_id].append(note_text)

    timestamp = note_data.get("timestamp")
    if timestamp:
        session.bookmarked_timestamps.append({
            "exhibit_id": exhibit_id,
            "timestamp": timestamp,
            "note": note_text
        })

    return {"status": "success", "notes_count": len(session.evidence_notes[exhibit_id])}
