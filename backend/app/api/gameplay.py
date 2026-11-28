from fastapi import APIRouter, HTTPException
from typing import Dict, Any, Optional
import uuid
from datetime import datetime

from .sessions import get_session_or_404, SESSIONS
from ..data.cases import get_case_by_id
from ..models.trial import (
    ArgumentSubmission, ObjectionSubmission, DialogueEntry,
    SpeakerType, CourtroomActionType, TrialPhase, ObjectionRuling,
    VerdictResult, EvidenceSubmission, EvidenceReviewResult,
    VerdictReadinessAssessment
)
from ..models.case import LawyerSide, EvidenceStatus
from ..models.session import SessionStateResponse
from ..engine.state_machine import CourtroomStateMachine, PHASE_NAMES
from ..engine.objection_rules import ObjectionJudgeEngine
from ..engine.scoring import ScoringEngine
from ..engine.judicial_engine import UniversalJudicialEngine
from ..ai.provider import get_ai_provider

router = APIRouter(prefix="/sessions/{session_id}", tags=["gameplay"])

@router.post("/arguments", response_model=SessionStateResponse)
def submit_argument(session_id: str, arg: ArgumentSubmission):
    session = get_session_or_404(session_id)
    if session.is_finished:
        raise HTTPException(status_code=400, detail="Trial is already concluded")

    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    text = arg.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Argument cannot be empty")

    # Validate cited exhibit if provided
    if arg.cited_exhibit_id:
        valid_ids = [e.id for e in case.evidence]
        if arg.cited_exhibit_id not in valid_ids:
            raise HTTPException(status_code=400, detail=f"Invalid exhibit ID: {arg.cited_exhibit_id}")

    # 1. Record Player Entry
    metadata: Dict[str, Any] = {"phase_name": PHASE_NAMES[session.current_phase]}
    if arg.turn_id:
        metadata["turn_id"] = arg.turn_id
    if arg.is_interruption:
        metadata["is_interruption"] = True
        metadata["interrupted_speaker"] = arg.interrupted_speaker
        metadata["interrupted_text"] = arg.interrupted_text
    if arg.intent:
        metadata["intent"] = arg.intent

    player_entry = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=session.current_phase,
        speaker=SpeakerType.PLAYER,
        text=text,
        cited_exhibit_id=arg.cited_exhibit_id,
        action_type=arg.action_type,
        created_at=datetime.utcnow().isoformat(),
        metadata=metadata
    )
    session.dialogue_history.append(player_entry)
    session.player_points += 10

    # Ensure evidence registry is initialized for this session
    if not session.evidence_registry:
        UniversalJudicialEngine.initialize_session_evidence(case, session)

    # 2. AI Lawyer response
    ai_provider = get_ai_provider()
    ai_side = LawyerSide.DEFENSE if session.player_side == LawyerSide.PLAINTIFF else LawyerSide.PLAINTIFF
    ai_resp = ai_provider.generate_lawyer_argument(
        case=case,
        ai_side=ai_side,
        difficulty=session.difficulty,
        current_phase=session.current_phase,
        player_latest_text=text,
        dialogue_history=session.dialogue_history,
        is_interruption=bool(arg.is_interruption),
        interrupted_speaker=arg.interrupted_speaker,
        interrupted_text=arg.interrupted_text,
        intent=arg.intent,
        requested_exhibit_id=arg.requested_exhibit_id or arg.cited_exhibit_id,
    )

    # If AI lawyer is presenting an approved exhibit
    ai_action_type = CourtroomActionType.ARGUMENT
    presented_exhibit_obj = None
    if ai_resp.presented_exhibit_id:
        ai_action_type = CourtroomActionType.EVIDENCE_PRESENTATION
        session.active_presented_exhibit_id = ai_resp.presented_exhibit_id
        session.active_presented_by = "ai_lawyer"
        if session.evidence_registry and ai_resp.presented_exhibit_id in session.evidence_registry:
            ex = session.evidence_registry[ai_resp.presented_exhibit_id]
            ex.presented_by = "ai_lawyer"
            ex.status = EvidenceStatus.ACCEPTED
            presented_exhibit_obj = ex

    ai_entry = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=session.current_phase,
        speaker=SpeakerType.AI_LAWYER,
        text=ai_resp.spoken_argument,
        cited_exhibit_id=ai_resp.cited_exhibit_id,
        action_type=ai_action_type,
        created_at=datetime.utcnow().isoformat(),
        metadata={
            "phase_name": PHASE_NAMES[session.current_phase],
            "supporting_facts": ai_resp.supporting_facts,
            "confidence": ai_resp.confidence_level,
            "hint": ai_resp.suggested_hint,
            "turn_id": arg.turn_id,
            "presented_exhibit_id": ai_resp.presented_exhibit_id,
            "presented_exhibit_label": ai_resp.presented_exhibit_label,
            "exhibit_relevance_summary": ai_resp.exhibit_relevance_summary,
            "exhibit_limitations": ai_resp.exhibit_limitations,
            "is_answering_interruption": ai_resp.is_answering_interruption,
        }
    )
    session.dialogue_history.append(ai_entry)

    # 3. Advance turn counter or phase
    session.phase_turn += 1
    if session.phase_turn > session.max_turns_per_phase:
        # Advance to next phase
        next_phase = CourtroomStateMachine.get_next_phase(session.current_phase)
        if next_phase != session.current_phase:
            session.current_phase = next_phase
            session.phase_turn = 1

            # Judge announcement for new phase
            judge_text = ai_provider.generate_judge_statement(case, session.current_phase, "phase_transition")
            judge_entry = DialogueEntry(
                id=f"entry_{uuid.uuid4().hex[:6]}",
                phase=session.current_phase,
                speaker=SpeakerType.JUDGE,
                text=judge_text,
                action_type=CourtroomActionType.ARGUMENT,
                created_at=datetime.utcnow().isoformat(),
                metadata={"phase_name": PHASE_NAMES[session.current_phase]}
            )
            session.dialogue_history.append(judge_entry)

    # Persist dialogue entries and session state in database
    try:
        from ..database.courtroom_db import courtroom_db
        courtroom_db.save_dialogue(session_id, player_entry.model_dump())
        courtroom_db.save_dialogue(session_id, ai_entry.model_dump())
        if judge_entry:
            courtroom_db.save_dialogue(session_id, judge_entry.model_dump())
        if session.user_id:
            courtroom_db.save_session(session.model_dump(), user_id=session.user_id)
    except Exception:
        pass

    # Build response
    valid_actions = CourtroomStateMachine.get_valid_actions(session)
    starters = CourtroomStateMachine.get_suggested_starters(case, session)
    progress = CourtroomStateMachine.get_phase_progress_pct(session.current_phase, session.phase_turn, session.max_turns_per_phase)

    return SessionStateResponse(
        session=session,
        valid_actions=valid_actions,
        suggested_starters=starters,
        current_speaker="player",
        phase_progress_pct=progress,
        presented_exhibit=presented_exhibit_obj
    )

@router.post("/objections", response_model=SessionStateResponse)
def submit_objection(session_id: str, obj: ObjectionSubmission):
    session = get_session_or_404(session_id)
    if session.is_finished:
        raise HTTPException(status_code=400, detail="Trial is already concluded")

    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    # Find the AI statement being objected to
    ai_statements = [d for d in session.dialogue_history if d.speaker == SpeakerType.AI_LAWYER]
    last_ai_text = ai_statements[-1].text if ai_statements else "Opposing counsel's claims"

    # Evaluate objection
    ruling: ObjectionRuling = ObjectionJudgeEngine.evaluate_objection(
        objection_type=obj.objection_type,
        ai_last_statement=last_ai_text,
        case=case,
        player_side=session.player_side,
        user_reason=obj.reason or ""
    )

    session.objections_count += 1
    if ruling.is_sustained:
        session.objections_sustained += 1
        session.player_points += 15
    else:
        session.player_points = max(0, session.player_points - 5)

    # Add Player Objection Call
    obj_entry = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=session.current_phase,
        speaker=SpeakerType.PLAYER,
        text=f"OBJECTION, Your Honor! {obj.objection_type.value.replace('_', ' ').title()}.",
        action_type=CourtroomActionType.OBJECTION,
        created_at=datetime.utcnow().isoformat(),
        metadata={"objection_type": obj.objection_type}
    )
    session.dialogue_history.append(obj_entry)

    # Add Judge Ruling
    judge_entry = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=session.current_phase,
        speaker=SpeakerType.JUDGE,
        text=f"{ruling.explanation} {ruling.judge_comment}",
        action_type=CourtroomActionType.OBJECTION,
        created_at=datetime.utcnow().isoformat(),
        metadata={
            "is_sustained": ruling.is_sustained,
            "objection_type": obj.objection_type
        }
    )
    session.dialogue_history.append(judge_entry)

    valid_actions = CourtroomStateMachine.get_valid_actions(session)
    starters = CourtroomStateMachine.get_suggested_starters(case, session)
    progress = CourtroomStateMachine.get_phase_progress_pct(session.current_phase, session.phase_turn, session.max_turns_per_phase)

    return SessionStateResponse(
        session=session,
        valid_actions=valid_actions,
        suggested_starters=starters,
        current_speaker="player",
        phase_progress_pct=progress,
        judge_statement=judge_entry.text
    )

@router.post("/evidence/present", response_model=SessionStateResponse)
def present_evidence(session_id: str, sub: EvidenceSubmission):
    session = get_session_or_404(session_id)
    if session.is_finished:
        raise HTTPException(status_code=400, detail="Trial is already concluded")

    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    explanation = sub.get_explanation()
    if not explanation:
        raise HTTPException(status_code=400, detail="Explanation of what the evidence proves is required")

    try:
        review_result, new_entries = UniversalJudicialEngine.evaluate_presented_evidence(
            case=case,
            session=session,
            exhibit_id=sub.exhibit_id,
            user_explanation=explanation,
            turn_id=sub.turn_id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    valid_actions = CourtroomStateMachine.get_valid_actions(session)
    starters = CourtroomStateMachine.get_suggested_starters(case, session)
    progress = CourtroomStateMachine.get_phase_progress_pct(session.current_phase, session.phase_turn, session.max_turns_per_phase)

    judge_statement = next((e.text for e in reversed(new_entries) if e.speaker == SpeakerType.JUDGE), None)

    return SessionStateResponse(
        session=session,
        valid_actions=valid_actions,
        suggested_starters=starters,
        current_speaker="player",
        phase_progress_pct=progress,
        judge_statement=judge_statement
    )

@router.post("/verdict/assess", response_model=VerdictReadinessAssessment)
def assess_verdict_readiness(session_id: str):
    session = get_session_or_404(session_id)
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    assessment = UniversalJudicialEngine.assess_verdict_readiness(case, session)

    # If NOT ready, append a spoken guidance statement from Judge to dialogue history
    if not assessment.is_ready:
        judge_guidance_entry = DialogueEntry(
            id=f"entry_{uuid.uuid4().hex[:6]}",
            phase=TrialPhase.VERDICT_PENDING,
            speaker=SpeakerType.JUDGE,
            text=assessment.reason,
            action_type=CourtroomActionType.VERDICT_READINESS,
            created_at=datetime.utcnow().isoformat(),
            metadata={"status": "not_ready", "missing": assessment.missing_elements}
        )
        session.dialogue_history.append(judge_guidance_entry)

    return assessment

@router.post("/verdict/request")
def request_verdict(session_id: str):
    """
    Registers an explicit verdict request and initiates the confirmation phase.
    Does NOT finalize the case until the user provides positive confirmation.
    """
    session = get_session_or_404(session_id)
    if session.is_finished:
        raise HTTPException(status_code=400, detail="Trial is already concluded")
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    assessment = UniversalJudicialEngine.assess_verdict_readiness(case, session)
    vreq_id = f"vreq_{session_id[:8]}_{uuid.uuid4().hex[:6]}"
    session.verdict_request_id = vreq_id
    session.verdict_request_status = "pending_confirmation"

    judge_entry = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=session.current_phase,
        speaker=SpeakerType.JUDGE,
        text="A request for the final verdict has been entered. Concluding arguments now will submit the full trial record for judicial determination. Counsel, please confirm if you wish to proceed to the final verdict.",
        action_type=CourtroomActionType.VERDICT_READINESS,
        created_at=datetime.utcnow().isoformat(),
        metadata={
            "verdict_request_id": vreq_id,
            "status": "pending_confirmation",
            "is_ready": assessment.is_ready,
            "reason": assessment.reason
        }
    )
    session.dialogue_history.append(judge_entry)

    return {
        "status": "confirmation_required",
        "verdict_request_id": vreq_id,
        "judge_statement": judge_entry.text,
        "readiness": assessment.model_dump(),
        "session": session
    }

@router.post("/verdict/cancel", response_model=SessionStateResponse)
def cancel_verdict_request(session_id: str):
    """
    Cancels a pending verdict request and safely resumes normal courtroom turn-taking.
    """
    session = get_session_or_404(session_id)
    if session.is_finished:
        raise HTTPException(status_code=400, detail="Trial is already concluded")
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    session.verdict_request_status = "cancelled"
    session.verdict_request_id = None

    judge_entry = DialogueEntry(
        id=f"entry_{uuid.uuid4().hex[:6]}",
        phase=session.current_phase,
        speaker=SpeakerType.JUDGE,
        text="Verdict request cancelled. Counsel may continue presenting trial arguments.",
        action_type=CourtroomActionType.ARGUMENT,
        created_at=datetime.utcnow().isoformat(),
        metadata={"status": "cancelled"}
    )
    session.dialogue_history.append(judge_entry)

    valid_actions = CourtroomStateMachine.get_valid_actions(session)
    starters = CourtroomStateMachine.get_suggested_starters(case, session)
    progress = CourtroomStateMachine.get_phase_progress_pct(session.current_phase, session.phase_turn, session.max_turns_per_phase)

    return SessionStateResponse(
        session=session,
        valid_actions=valid_actions,
        suggested_starters=starters,
        current_speaker="player",
        phase_progress_pct=progress,
        judge_statement=judge_entry.text
    )

@router.post("/verdict/confirm", response_model=VerdictResult)
def confirm_verdict(session_id: str, request_data: Optional[Dict[str, Any]] = None):
    """
    Confirms and delivers the final reasoned verdict.
    Guarantees state safety and idempotent XP award.
    """
    session = get_session_or_404(session_id)
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    if session.is_finished and session.verdict:
        return session.verdict

    session.verdict_request_status = "confirmed"
    session.current_phase = TrialPhase.VERDICT
    return UniversalJudicialEngine.render_universal_final_verdict(case, session)

@router.post("/verdict", response_model=VerdictResult)
def deliver_verdict(session_id: str):
    session = get_session_or_404(session_id)
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    if session.is_finished and session.verdict:
        return session.verdict

    session.verdict_request_status = "confirmed"
    session.current_phase = TrialPhase.VERDICT
    return UniversalJudicialEngine.render_universal_final_verdict(case, session)

@router.get("/results", response_model=Optional[VerdictResult])
def get_results(session_id: str):
    session = get_session_or_404(session_id)
    if not session.verdict:
        raise HTTPException(status_code=400, detail="Trial is not finished or verdict not rendered yet")
    return session.verdict

@router.get("/intelligence")
def get_evidence_intelligence(session_id: str):
    session = get_session_or_404(session_id)
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    from ..engine.evidence_intelligence import EvidenceIntelligenceEngine
    if not session.evidence_intelligence_graph:
        session.evidence_intelligence_graph = EvidenceIntelligenceEngine.build_evidence_intelligence_graph(case)
    return session.evidence_intelligence_graph

@router.get("/verdict/download")
def download_judgment_pdf(session_id: str):
    session = get_session_or_404(session_id)
    case = get_case_by_id(session.case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    if not session.verdict:
        UniversalJudicialEngine.render_universal_final_verdict(case, session)

    from ..api.custom_cases import UPLOAD_DIR
    import os
    from fastapi.responses import FileResponse
    pdf_path = os.path.join(str(UPLOAD_DIR), "judgments", f"judgment_{session_id}.pdf")
    if os.path.exists(pdf_path):
        return FileResponse(
            path=pdf_path,
            filename=f"Court_Judgment_{case.case_number}.pdf",
            media_type="application/pdf"
        )
    raise HTTPException(status_code=404, detail="Judgment PDF could not be found or generated")
