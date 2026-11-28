from typing import List, Dict, Any, Tuple
from ..models.case import CaseScenario, LawyerSide, DifficultyLevel
from ..models.trial import TrialPhase, CourtroomActionType, DialogueEntry, SpeakerType
from ..models.session import CourtroomSession

PHASE_ORDER = [
    TrialPhase.PREPARATION,
    TrialPhase.OPENING_STATEMENTS,
    TrialPhase.EVIDENCE_PRESENTATION,
    TrialPhase.EVIDENCE_REVIEW,
    TrialPhase.WITNESS_EXAMINATION,
    TrialPhase.COUNTERARGUMENTS,
    TrialPhase.CLOSING_STATEMENTS,
    TrialPhase.VERDICT_READY,
    TrialPhase.VERDICT,
]

PHASE_NAMES = {
    TrialPhase.PREPARATION: "Preparation & Briefing",
    TrialPhase.OPENING_STATEMENTS: "Phase 1: Opening Statements",
    TrialPhase.EVIDENCE_PRESENTATION: "Phase 2: Evidence Presentation",
    TrialPhase.EVIDENCE_REVIEW: "Phase 2b: Judicial Review",
    TrialPhase.WITNESS_EXAMINATION: "Phase 3: Witness Examination",
    TrialPhase.COUNTERARGUMENTS: "Phase 4: Rebuttal & Counterarguments",
    TrialPhase.CLOSING_STATEMENTS: "Phase 5: Closing Arguments",
    TrialPhase.VERDICT_READY: "Phase 5b: Verdict Readiness",
    TrialPhase.VERDICT_PENDING: "Phase 5c: Additional Information Needed",
    TrialPhase.VERDICT: "Phase 6: Final Verdict",
}

class CourtroomStateMachine:
    @staticmethod
    def get_next_phase(current_phase: TrialPhase) -> TrialPhase:
        if current_phase not in PHASE_ORDER:
            return TrialPhase.VERDICT
        idx = PHASE_ORDER.index(current_phase)
        if idx < len(PHASE_ORDER) - 1:
            return PHASE_ORDER[idx + 1]
        return TrialPhase.VERDICT

    @staticmethod
    def get_phase_progress_pct(phase: TrialPhase, turn: int, max_turns: int) -> int:
        if phase not in PHASE_ORDER:
            return 100
        idx = PHASE_ORDER.index(phase)
        base = (idx / (len(PHASE_ORDER) - 1)) * 100
        within = ((turn - 1) / max_turns) * (100 / (len(PHASE_ORDER) - 1))
        return min(100, int(base + within))

    @staticmethod
    def get_valid_actions(session: CourtroomSession) -> List[str]:
        if session.is_finished or session.current_phase == TrialPhase.VERDICT:
            return ["view_verdict", "replay"]

        phase = session.current_phase
        actions = ["submit_argument", "present_evidence", "give_verdict"]

        if phase == TrialPhase.OPENING_STATEMENTS:
            actions.append("choose_starter")
        elif phase in [TrialPhase.EVIDENCE_PRESENTATION, TrialPhase.EVIDENCE_REVIEW]:
            actions.extend(["cite_exhibit", "present_fact"])
        elif phase == TrialPhase.WITNESS_EXAMINATION:
            actions.extend(["question_witness", "challenge_contradiction"])
        elif phase == TrialPhase.COUNTERARGUMENTS:
            actions.extend(["rebut_claim", "raise_objection"])
        elif phase in [TrialPhase.CLOSING_STATEMENTS, TrialPhase.VERDICT_READY]:
            actions.extend(["deliver_closing", "summarize_evidence"])

        # Player can always raise objection if AI spoke last
        if session.dialogue_history and session.dialogue_history[-1].speaker == SpeakerType.AI_LAWYER:
            if "raise_objection" not in actions:
                actions.append("raise_objection")

        return actions

    @staticmethod
    def get_suggested_starters(case: CaseScenario, session: CourtroomSession) -> List[str]:
        phase = session.current_phase
        is_plaintiff = session.player_side == LawyerSide.PLAINTIFF

        if phase == TrialPhase.OPENING_STATEMENTS:
            if is_plaintiff:
                return [
                    f"Your Honor, we will prove that {case.defense_name} failed to observe the basic rules of the road and caused this collision.",
                    f"The physical evidence will clearly establish that my client had lawful right of way.",
                    f"We intend to present unshakeable video surveillance showing the opposing party's reckless disregard for safety."
                ]
            else:
                return [
                    f"Your Honor, the evidence will prove that {case.defense_name} acted reasonably and with utmost prudence under challenging conditions.",
                    f"The plaintiff's rushed actions, not my client's driving, was the direct proximate cause of this accident.",
                    f"When the facts are examined without bias, you will find my client innocent of any negligence."
                ]

        elif phase == TrialPhase.EVIDENCE_PRESENTATION:
            if is_plaintiff:
                return [
                    f"I direct the court's attention to Exhibit A, which clearly demonstrates the timing of the vehicles.",
                    f"Exhibit B telemetry confirms my client's established position before the impact occurred.",
                    f"The recorded footage at timestamp 00:06 proves the opposing vehicle breached safe road conduct."
                ]
            else:
                return [
                    f"As demonstrated in Exhibit A, my client was already legally committed before any hazard appeared.",
                    f"Exhibit D engineering telemetry confirms stopping distance made abrupt braking impossible.",
                    f"The surveillance video timestamp shows the plaintiff started moving prematurely before the signal authorized it."
                ]

        elif phase == TrialPhase.WITNESS_EXAMINATION:
            return [
                "Can you confirm whether the opposing driver had an unobstructed view of the roadway?",
                "Isn't it true that the independent witness verified my client's cautious behavior?",
                "The testimony clearly contradicts the opposing side's claim about who moved first."
            ]

        elif phase == TrialPhase.COUNTERARGUMENTS:
            return [
                "The opposing counsel's assertion contradicts the objective timecode in the surveillance video.",
                "Counsel assumes facts not supported by any mechanical or witness evidence in this record.",
                "My opponent claims reasonable care, yet disregards the documented stopping distance data."
            ]

        elif phase == TrialPhase.CLOSING_STATEMENTS:
            if is_plaintiff:
                return [
                    f"Your Honor, the evidence leaves no doubt: {case.defense_name}'s negligence brought about this collision. We ask for a verdict in our favor.",
                    "From the dashcam telemetry to witness statements, every piece of evidence points to liability on the defense.",
                    "Justice requires that drivers who create hazards take responsibility for the resulting harm."
                ]
            else:
                return [
                    f"Your Honor, the facts show {case.defense_name} drove safely. The plaintiff caused their own misfortune through haste.",
                    "The objective video evidence vindicates my client. We respectfully ask for a finding of no liability.",
                    "A verdict must be based on proven facts, not speculative claims. The defense rests."
                ]

        return [
            "Your Honor, the evidence speaks for itself.",
            "We submit our position based strictly on the factual record."
        ]
