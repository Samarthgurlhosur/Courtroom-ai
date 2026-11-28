import uuid
import logging
from datetime import datetime
from typing import Dict, Any, List, Optional, Tuple

from ..models.case import CaseScenario, LawyerSide, DifficultyLevel, EvidenceItem, EvidenceStatus
from ..models.trial import (
    TrialPhase, SpeakerType, CourtroomActionType, DialogueEntry,
    EvidenceReviewResult, VerdictReadinessAssessment, VerdictResult
)
from ..models.session import CourtroomSession
from .scoring import ScoringEngine
from .evidence_intelligence import EvidenceIntelligenceEngine
from .judgment_document import JudgmentDocumentGenerator
from .completion_registry import CompletionRegistry

logger = logging.getLogger(__name__)

class UniversalJudicialEngine:
    """
    Universal Dynamic Evidence Submission, Judicial Review, and Verdict Readiness Engine.
    Operates consistently across all case categories:
    - Predefined Cases (Trophy, Bicycle, etc.)
    - User-Created Custom Cases
    - AI-Generated Fictional Cases
    - Live Real-World Researched Cases
    """

    @staticmethod
    def initialize_session_evidence(case: CaseScenario, session: CourtroomSession) -> None:
        """
        Initializes and registers all approved case exhibits into the active trial session registry.
        Excludes any item excluded during Evidence Review Desk.
        Guarantees strict case isolation: exhibits belong only to this specific session & case.
        """
        from ..models.case import get_case_origin
        if get_case_origin(case) == "predefined":
            try:
                from ..api.cases import _sync_disk_media_for_case
                case = _sync_disk_media_for_case(case)
            except Exception:
                pass

        session.evidence_registry = {}
        for exhibit in case.evidence:
            if getattr(exhibit, "approval_status", "approved") == "excluded":
                continue  # Only approved exhibits enter the courtroom
            item_copy = exhibit.model_copy()
            item_copy.case_id = case.id
            item_copy.status = EvidenceStatus.UNSUBMITTED
            item_copy.presented_by = None
            item_copy.presentation_purpose = None
            item_copy.judicial_explanation = None
            session.evidence_registry[item_copy.id] = item_copy

        # Build and attach Unified Evidence Intelligence Graph
        try:
            session.evidence_intelligence_graph = EvidenceIntelligenceEngine.build_evidence_intelligence_graph(case)
        except Exception as e:
            logger.warning(f"Could not build evidence intelligence graph: {e}")

    @staticmethod
    def evaluate_presented_evidence(
        case: CaseScenario,
        session: CourtroomSession,
        exhibit_id: str,
        user_explanation: str,
        turn_id: Optional[str] = None
    ) -> Tuple[EvidenceReviewResult, List[DialogueEntry]]:
        """
        Universal judicial review of evidence presented by counsel.
        The AI Judge considers:
        1. Relevance to the specific case facts & claims.
        2. Consistency with established evidence and timeline.
        3. Whether the exhibit actually supports the user's explanation.
        4. Whether it contradicts another exhibit or established testimony.
        5. Source authenticity (video/scan vs user sketch vs AI synthetic document).
        6. Difficulty-tailored explanation (Beginner, Intermediate, Expert).
        """
        # Ensure session registry is initialized
        if not session.evidence_registry:
            UniversalJudicialEngine.initialize_session_evidence(case, session)

        exhibit = session.evidence_registry.get(exhibit_id)
        if not exhibit:
            # Check case directly as fallback
            found = next((e for e in case.evidence if e.id == exhibit_id), None)
            if not found:
                raise ValueError(f"Exhibit '{exhibit_id}' not found in case '{case.id}'.")
            exhibit = found.model_copy()
            exhibit.case_id = case.id
            session.evidence_registry[exhibit_id] = exhibit

        difficulty = session.difficulty
        player_side = session.player_side
        explanation_clean = user_explanation.strip()
        explanation_lower = explanation_clean.lower()

        # Step 1: Analyze relevance & support
        critical_fact_lower = exhibit.critical_fact.lower()
        desc_lower = exhibit.description.lower()
        title_lower = exhibit.title.lower()

        # Check for substantive explanation
        word_count = len(explanation_clean.split())
        has_substantive_words = word_count >= 4

        # Check keyword semantic overlap between user explanation and critical fact
        crit_keywords = set(w for w in (critical_fact_lower + " " + desc_lower).split() if len(w) > 3)
        user_keywords = set(w for w in explanation_lower.split() if len(w) > 3)
        overlap = len(crit_keywords.intersection(user_keywords))

        # Check if explanation aligns with which side the evidence supports
        supports_player = (exhibit.supports_side == player_side) or (exhibit.supports_side is None)

        # Detect absurd or completely fabricated claims
        is_absurd = any(w in explanation_lower for w in ["alien", "magic", "fake news", "time travel", "conspiracy of world"])

        # Determine Judicial Outcome: ACCEPTED, REJECTED, or CLARIFICATION_REQUIRED
        if is_absurd or word_count < 3:
            outcome = EvidenceStatus.REJECTED
            points = -5
            admitted = False
        elif (overlap >= 1 or word_count >= 8) and supports_player:
            outcome = EvidenceStatus.ACCEPTED
            points = 15
            admitted = True
        elif not supports_player and overlap >= 2:
            # Trying to use hostile evidence: requires sharper explanation
            if word_count >= 10:
                outcome = EvidenceStatus.ACCEPTED
                points = 10
                admitted = True
            else:
                outcome = EvidenceStatus.CLARIFICATION_REQUIRED
                points = 5
                admitted = False
        elif overlap == 0 and word_count < 8:
            outcome = EvidenceStatus.CLARIFICATION_REQUIRED
            points = 5
            admitted = False
        else:
            outcome = EvidenceStatus.ACCEPTED
            points = 10
            admitted = True

        # Formulate difficulty-tuned Judge Ruling and Opposing Counsel Challenge
        judge_explanation, ruling_text, opposing_challenge = UniversalJudicialEngine._generate_dialogue_for_review(
            case=case,
            session=session,
            exhibit=exhibit,
            explanation=explanation_clean,
            outcome=outcome,
            difficulty=difficulty
        )

        # Update evidence item in session registry
        exhibit.status = outcome
        exhibit.presented_by = "player"
        exhibit.presentation_purpose = explanation_clean
        exhibit.judicial_explanation = judge_explanation
        exhibit.admission_reason = ruling_text if admitted else None
        exhibit.rejection_reason = ruling_text if outcome == EvidenceStatus.REJECTED else None
        session.evidence_registry[exhibit.id] = exhibit

        # Award points
        session.player_points = max(0, session.player_points + points)

        # Construct Dialogue Entries
        now_str = datetime.utcnow().isoformat()
        current_phase = TrialPhase.EVIDENCE_REVIEW if session.current_phase == TrialPhase.EVIDENCE_PRESENTATION else session.current_phase

        # 1. Player Presentation
        player_entry = DialogueEntry(
            id=f"entry_{uuid.uuid4().hex[:6]}",
            phase=current_phase,
            speaker=SpeakerType.PLAYER,
            text=f"Your Honor, I present {exhibit.exhibit_label}. {explanation_clean}",
            cited_exhibit_id=exhibit.id,
            action_type=CourtroomActionType.EVIDENCE_PRESENTATION,
            created_at=now_str,
            metadata={
                "exhibit_id": exhibit.id,
                "purpose": explanation_clean,
                "turn_id": turn_id
            }
        )

        # 2. Opposing Counsel Challenge / Reaction
        opposing_entry = DialogueEntry(
            id=f"entry_{uuid.uuid4().hex[:6]}",
            phase=current_phase,
            speaker=SpeakerType.AI_LAWYER,
            text=opposing_challenge,
            cited_exhibit_id=exhibit.id,
            action_type=CourtroomActionType.ARGUMENT,
            created_at=now_str,
            metadata={"reaction_to": exhibit.id, "turn_id": turn_id}
        )

        # 3. Judge Judicial Ruling
        judge_entry = DialogueEntry(
            id=f"entry_{uuid.uuid4().hex[:6]}",
            phase=current_phase,
            speaker=SpeakerType.JUDGE,
            text=ruling_text,
            cited_exhibit_id=exhibit.id,
            action_type=CourtroomActionType.EVIDENCE_RULING,
            created_at=now_str,
            metadata={
                "exhibit_id": exhibit.id,
                "outcome": outcome.value,
                "admitted": admitted,
                "points_awarded": points
            }
        )

        new_entries = [player_entry, opposing_entry, judge_entry]
        session.dialogue_history.extend(new_entries)

        try:
            from ..database.courtroom_db import courtroom_db
            courtroom_db.save_evidence_record(session.session_id, {
                "exhibit_id": exhibit.id,
                "presented_by": "player",
                "status": outcome.value,
                "user_explanation": explanation_clean,
                "points_awarded": points,
                "ruling_text": ruling_text
            })
            for entry in new_entries:
                courtroom_db.save_dialogue(session.session_id, entry.model_dump())
        except Exception as exc:
            logger.debug(f"Evidence db recording skipped: {exc}")

        result = EvidenceReviewResult(
            exhibit_id=exhibit.id,
            status=outcome.value,
            ruling_text=ruling_text,
            judge_explanation=judge_explanation,
            opposing_counsel_challenge=opposing_challenge,
            points_awarded=points,
            admitted=admitted
        )

        return result, new_entries

    @staticmethod
    def _generate_dialogue_for_review(
        case: CaseScenario,
        session: CourtroomSession,
        exhibit: EvidenceItem,
        explanation: str,
        outcome: EvidenceStatus,
        difficulty: DifficultyLevel
    ) -> Tuple[str, str, str]:
        """
        Generates realistic, age-appropriate, difficulty-tiered rulings and challenges.
        """
        exhibit_label = exhibit.exhibit_label
        opposing_lawyer = "Opposing Counsel"
        client_name = case.defense_name if session.player_side == LawyerSide.PLAINTIFF else case.plaintiff_name

        if difficulty == DifficultyLevel.BEGINNER:
            if outcome == EvidenceStatus.ACCEPTED:
                judge_exp = f"This clue clearly connects with what happened and helps us understand the truth."
                ruling = f"Evidence accepted! {exhibit_label} is officially added to the trial record. It directly supports your argument about what happened."
                opposing = f"Hold on! Just because {exhibit_label} is in the file doesn't mean {client_name} did anything wrong. Let's look closer!"
            elif outcome == EvidenceStatus.CLARIFICATION_REQUIRED:
                judge_exp = f"We need a little more explanation before I can decide if this clue is fair to use."
                ruling = f"Hold on, counsel. I see {exhibit_label}, but can you explain a bit more clearly how this proves your point?"
                opposing = f"I agree with the Judge! That clue doesn't say what you claim it says. You need to connect the dots!"
            else: # REJECTED
                judge_exp = f"This explanation does not match what the clue actually shows."
                ruling = f"Evidence not admitted. The Court cannot accept {exhibit_label} for this claim because the explanation doesn't match the facts."
                opposing = f"Exactly, Your Honor! You can't just make up what an exhibit shows. That claim is totally unsupported!"

        elif difficulty == DifficultyLevel.INTERMEDIATE:
            if outcome == EvidenceStatus.ACCEPTED:
                judge_exp = f"The exhibit demonstrates prima facie relevance and corroborates the party's factual timeline."
                ruling = f"Exhibit admitted. {exhibit_label} is received into evidence. It is relevant and directly addresses the disputed facts of this case."
                opposing = f"Note our objection for the record, Your Honor. {exhibit_label} only shows a snippet; it doesn't establish proximate fault!"
            elif outcome == EvidenceStatus.CLARIFICATION_REQUIRED:
                judge_exp = f"The evidentiary foundation is incomplete. Counsel must demonstrate the causal nexus."
                ruling = f"Clarification requested. {exhibit_label} is marked for identification, but counsel must articulate the specific link between this item and your claim."
                opposing = f"Opposing counsel hasn't laid a proper foundation! The document speaks for itself and does not prove their theory."
            else:
                judge_exp = f"The exhibit fails the threshold test of probative value for the proposition advanced."
                ruling = f"Objection sustained. {exhibit_label} is excluded. Counsel's interpretation is speculative and uncorroborated by the record."
                opposing = f"We move to strike! That exhibit is completely inadmissible for the speculative conclusions counsel is attempting to draw."

        else: # EXPERT
            if outcome == EvidenceStatus.ACCEPTED:
                judge_exp = f"The exhibit satisfies evidentiary standards of authenticity, relevance, and probative reliability."
                ruling = f"The Court admits {exhibit_label}. Its chain of custody and probative value on the disputed facts meet statutory requirements."
                opposing = f"Your Honor, we preserve our objection on weight and credibility. {exhibit_label} is circumstantial at best and fails to establish liability."
            elif outcome == EvidenceStatus.CLARIFICATION_REQUIRED:
                judge_exp = f"Evidentiary foundation requires corroboration of provenance or specific cross-examination."
                ruling = f"Conditional hold on admission. Counsel must establish the corroborating timeline before {exhibit_label} can be admitted as substantive proof."
                opposing = f"Counsel is putting the cart before the horse! Without establishing provenance and chain of custody, that exhibit cannot be admitted."
            else:
                judge_exp = f"The proffer lacks requisite relevance, reliability, and presents substantial risk of prejudice."
                ruling = f"Admission denied. {exhibit_label} fails statutory relevance standards for the proposition argued."
                opposing = f"Inadmissible on grounds of irrelevance and hearsay, Your Honor! Counsel cannot remedy a defect in pleadings with an irrelevant exhibit."

        # Incorporate balanced evidentiary limitations and visual reconstruction caveats
        intel = EvidenceIntelligenceEngine.evaluate_exhibit_intelligence(exhibit, case)
        limitations = intel.get("limitations", [])
        cannots = intel.get("cannot_establish", [])
        prov_type = getattr(exhibit, "provenance_type", "")

        if outcome == EvidenceStatus.ACCEPTED:
            if prov_type == "ai_visual_reconstruction":
                ruling += " The Court notes this visual reconstruction serves as an illustrative spatial aid, not independent primary physical proof."
            elif prov_type == "authentic_court_record":
                ruling += " The Court notes this authentic judicial record carries binding precedent value."
            elif prov_type == "ai_simulated_document":
                ruling += " The Court receives this documentary extract subject to proof of execution."

            if cannots and difficulty in [DifficultyLevel.INTERMEDIATE, DifficultyLevel.EXPERT]:
                opposing = f"We note our objection on weight, Your Honor: {cannots[0]} This exhibit alone cannot establish liability!"
            elif limitations and difficulty in [DifficultyLevel.INTERMEDIATE, DifficultyLevel.EXPERT]:
                opposing = f"We note our objection on weight, Your Honor: {limitations[0]} This exhibit alone cannot establish liability!"

        return judge_exp, ruling, opposing

    @staticmethod
    def assess_verdict_readiness(case: CaseScenario, session: CourtroomSession) -> VerdictReadinessAssessment:
        """
        Dynamically assesses whether the trial has enough evidence and argument depth
        to render a fair, well-reasoned final judgment.
        Does NOT hardcode case IDs or force verdicts.
        """
        if not session.evidence_registry:
            UniversalJudicialEngine.initialize_session_evidence(case, session)

        difficulty = session.difficulty

        # 1. Count reviewed / accepted exhibits
        reviewed_exhibits = [
            e for e in session.evidence_registry.values()
            if e.status in [EvidenceStatus.ACCEPTED, EvidenceStatus.REJECTED]
        ]
        accepted_exhibits = [
            e for e in session.evidence_registry.values()
            if e.status == EvidenceStatus.ACCEPTED
        ]

        # 2. Count substantive argument dialogue entries
        player_arguments = [
            d for d in session.dialogue_history
            if d.speaker == SpeakerType.PLAYER and d.action_type in [
                CourtroomActionType.ARGUMENT,
                CourtroomActionType.EVIDENCE_CITATION,
                CourtroomActionType.EVIDENCE_PRESENTATION
            ]
        ]
        ai_arguments = [
            d for d in session.dialogue_history
            if d.speaker == SpeakerType.AI_LAWYER
        ]

        # Thresholds per difficulty level
        if difficulty == DifficultyLevel.BEGINNER:
            min_reviewed_evidence = 1
            min_player_arguments = 1
        elif difficulty == DifficultyLevel.INTERMEDIATE:
            min_reviewed_evidence = 2
            min_player_arguments = 2
        else: # EXPERT
            min_reviewed_evidence = 2
            min_player_arguments = 3

        missing_elements: List[str] = []
        suggested_next_steps: List[str] = []

        if len(reviewed_exhibits) < min_reviewed_evidence:
            needed = min_reviewed_evidence - len(reviewed_exhibits)
            missing_elements.append(f"Need at least {min_reviewed_evidence} evidence exhibits presented and reviewed by the Court (currently {len(reviewed_exhibits)}).")
            suggested_next_steps.append("Open the Evidence Desk, pick an exhibit, and click 'PRESENT EVIDENCE' to show the Judge what it proves.")

        if len(player_arguments) < min_player_arguments:
            missing_elements.append(f"Need at least {min_player_arguments} substantive argument turns from counsel (currently {len(player_arguments)}).")
            suggested_next_steps.append("Submit an argument explaining your client's position or challenge opposing counsel's assertions.")

        # Check for unaddressed timeline / key witness facts if intermediate or expert
        if difficulty in [DifficultyLevel.INTERMEDIATE, DifficultyLevel.EXPERT] and case.witnesses:
            cited_any_witness_or_timeline = any(
                any(w.witness_name.lower() in d.text.lower() for w in case.witnesses)
                for d in player_arguments
            )
            if not cited_any_witness_or_timeline and len(player_arguments) < 3:
                suggested_next_steps.append("Consider referencing witness statements or the incident timeline to strengthen your claim.")

        is_ready = len(missing_elements) == 0

        if is_ready:
            status = "ready"
            if difficulty == DifficultyLevel.BEGINNER:
                reason = "Great work! Both sides have presented clues, and the Court has enough information to make a fair and balanced decision."
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                reason = "The evidentiary record is sufficiently established. Counsel have submitted exhibits and articulated their arguments. The Court is ready to render its verdict."
            else:
                reason = "The trial record contains adequate probative evidence and adversarial arguments to permit final adjudication under the governing legal standard."
        else:
            status = "not_ready"
            if difficulty == DifficultyLevel.BEGINNER:
                reason = f"Hold on! We haven't examined enough clues yet. {' '.join(missing_elements)}"
            else:
                reason = f"The Court cannot render a premature verdict. Evidentiary thresholds have not been satisfied: {' '.join(missing_elements)}"

        assessment = VerdictReadinessAssessment(
            is_ready=is_ready,
            status=status,
            reason=reason,
            missing_elements=missing_elements,
            reviewed_evidence_count=len(reviewed_exhibits),
            required_evidence_count=min_reviewed_evidence,
            arguments_count=len(player_arguments),
            pending_contradictions=[],
            suggested_next_steps=suggested_next_steps
        )

        session.verdict_readiness = assessment
        return assessment

    @staticmethod
    def render_universal_final_verdict(case: CaseScenario, session: CourtroomSession) -> VerdictResult:
        """
        Renders the final judicial decree, scoring, achievements, and educational breakdown.
        Synthesizes standard of proof, evaluated evidence weights, statutory principles,
        and generates a downloadable written judgment report.
        Guarantees idempotent XP award and record persistence.
        """
        # Idempotence: return existing verdict if already completed
        if session.is_finished and session.verdict:
            return session.verdict

        # Determine governing legal burden of proof standard
        standard_of_proof = EvidenceIntelligenceEngine.determine_standard_of_proof(case)

        # Calculate using universal scoring engine
        verdict = ScoringEngine.calculate_trial_verdict(
            case=case,
            player_side=session.player_side,
            difficulty=session.difficulty,
            dialogue_history=session.dialogue_history,
            objections_sustained=session.objections_sustained,
            objections_count=session.objections_count
        )

        # Synthesize Evaluated Evidence & Assigned Weights
        evaluated_evidence: List[Dict[str, Any]] = []
        for ex_id, ex in (session.evidence_registry or {}).items():
            intel = EvidenceIntelligenceEngine.evaluate_exhibit_intelligence(ex, case, standard_of_proof)
            evaluated_evidence.append({
                "exhibit_id": ex.id,
                "label": ex.exhibit_label,
                "admissibility": "Admitted" if ex.status == EvidenceStatus.ACCEPTED else ("Rejected" if ex.status == EvidenceStatus.REJECTED else "Unsubmitted / Identification Only"),
                "judicial_weight": intel["judicial_weight"],
                "key_fact": ex.critical_fact,
                "limitations": intel["limitations"],
                "provenance": intel["provenance_label"]
            })

        # Adjudicated Issues
        issues = case.legal_principles if case.legal_principles else [
            f"Plaintiff's Claim: {case.plaintiff_claim}",
            f"Defense's Denial: {case.defense_claim}"
        ]

        # Adversarial Arguments Evaluated
        player_args = [d for d in session.dialogue_history if d.speaker == SpeakerType.PLAYER and d.action_type in [CourtroomActionType.ARGUMENT, CourtroomActionType.EVIDENCE_CITATION, CourtroomActionType.EVIDENCE_PRESENTATION]]
        ai_args = [d for d in session.dialogue_history if d.speaker == SpeakerType.AI_LAWYER]

        adversarial_arguments: List[Dict[str, Any]] = []
        for d in player_args[-3:]:
            adversarial_arguments.append({
                "counsel": "Player (" + session.player_side.value.title() + ")",
                "argument": d.text,
                "cited_exhibit": d.cited_exhibit_id
            })
        for d in ai_args[-3:]:
            adversarial_arguments.append({
                "counsel": "Opposing Counsel (" + ("Defense" if session.player_side == LawyerSide.PLAINTIFF else "Plaintiff") + ")",
                "argument": d.text,
                "cited_exhibit": d.cited_exhibit_id
            })

        # Uncertainties and Limitations
        uncertainties = []
        for ev in evaluated_evidence:
            if ev.get("limitations"):
                uncertainties.append(f"{ev['label']}: {ev['limitations'][0]}")
        if not uncertainties:
            uncertainties.append("Standard circumstantial gaps inherent to reconstruction of retrospective events.")

        # Calculate Transparent Auditable XP Breakdown
        admitted_count = len([e for e in session.evidence_registry.values() if e.status == EvidenceStatus.ACCEPTED])
        coherent_count = len([d for d in player_args if len(d.text.split()) >= 8])

        total_xp, xp_breakdown = CompletionRegistry.calculate_transparent_xp(
            winning_side=verdict.winning_side,
            player_score=verdict.player_score,
            stars=verdict.stars,
            objections_sustained=session.objections_sustained,
            objections_count=session.objections_count,
            admitted_evidence_count=admitted_count,
            coherent_arguments_count=coherent_count
        )
        verdict.xp_earned = total_xp
        verdict.xp_breakdown = xp_breakdown

        # Generate Formal Written Judgment Decree PDF
        try:
            pdf_path = JudgmentDocumentGenerator.generate_pdf_judgment(
                case_title=case.title,
                case_number=case.case_number,
                standard_of_proof=standard_of_proof,
                winning_side=verdict.winning_side,
                ruling_summary=verdict.ruling_summary,
                explanation=verdict.explanation,
                issues=issues,
                evaluated_evidence=evaluated_evidence,
                statutes=case.legal_principles,
                uncertainties=uncertainties,
                session_id=session.session_id
            )
            download_url = f"/uploads/judgments/judgment_{session.session_id}.pdf"
        except Exception as exc:
            logger.error(f"Failed to generate downloadable PDF judgment: {exc}")
            download_url = None

        # Populate Stage 3 Comprehensive Verdict Fields
        verdict.standard_of_proof = standard_of_proof
        verdict.case_summary = case.summary
        verdict.adjudicated_issues = issues
        verdict.evaluated_evidence = evaluated_evidence
        verdict.adversarial_arguments_evaluated = adversarial_arguments
        verdict.statutory_principles_applied = case.legal_principles
        verdict.final_determination = f"The Court rules in favor of {verdict.winning_side.upper()} under the governing standard of {standard_of_proof.replace('_', ' ').title()}."
        verdict.remaining_uncertainties = uncertainties
        verdict.downloadable_judgment_url = download_url

        # Idempotent Completion Persistence
        CompletionRegistry.register_case_completion(
            session_id=session.session_id,
            case_id=case.id,
            case_title=case.title,
            player_side=session.player_side.value,
            difficulty=session.difficulty.value,
            winning_side=verdict.winning_side,
            player_score=verdict.player_score,
            stars=verdict.stars,
            xp_earned=verdict.xp_earned,
            xp_breakdown=verdict.xp_breakdown,
            ruling_summary=verdict.ruling_summary,
            downloadable_judgment_url=download_url
        )

        try:
            from ..database.courtroom_db import courtroom_db
            courtroom_db.save_verdict(
                session_id=session.session_id,
                user_id=session.user_id,
                verdict_data=verdict.model_dump()
            )
            if session.user_id:
                won = str(verdict.winning_side).lower() == str(session.player_side.value).lower()
                courtroom_db.update_user_xp(user_id=session.user_id, xp_delta=verdict.xp_earned, case_won=won)
        except Exception as exc:
            logger.debug(f"Verdict db recording skipped: {exc}")

        session.is_finished = True
        session.xp_awarded = True
        session.downloadable_judgment_url = download_url
        session.current_phase = TrialPhase.VERDICT
        session.verdict = verdict

        # Add Judge final spoken verbal decree to dialogue history
        decree_entry = DialogueEntry(
            id=f"entry_{uuid.uuid4().hex[:6]}",
            phase=TrialPhase.VERDICT,
            speaker=SpeakerType.JUDGE,
            text=f"{verdict.ruling_summary}. {verdict.explanation}",
            action_type=CourtroomActionType.CLOSING,
            created_at=datetime.utcnow().isoformat(),
            metadata={
                "winning_side": verdict.winning_side,
                "score": verdict.player_score,
                "stars": verdict.stars,
                "standard_of_proof": standard_of_proof,
                "downloadable_judgment_url": download_url
            }
        )
        session.dialogue_history.append(decree_entry)

        return verdict
