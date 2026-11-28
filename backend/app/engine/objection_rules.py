from typing import Tuple
from ..models.trial import ObjectionType, ObjectionRuling
from ..models.case import CaseScenario, LawyerSide

class ObjectionJudgeEngine:
    @staticmethod
    def evaluate_objection(
        objection_type: ObjectionType,
        ai_last_statement: str,
        case: CaseScenario,
        player_side: LawyerSide,
        user_reason: str = ""
    ) -> ObjectionRuling:
        lower_stmt = ai_last_statement.lower()

        # Detailed contextual rule checking
        if objection_type == ObjectionType.CONTRADICTS_EVIDENCE:
            # Check if statement claims something false about timestamps or facts
            contradiction_keywords = [
                "without looking", "ignored the red", "solid red", "reckless", 
                "without signaling", "blind-backed", "never braked", "excessive speed"
            ]
            matched = any(kw in lower_stmt for kw in contradiction_keywords)
            if matched:
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=True,
                    explanation="Sustained! Counsel's statement overstates or directly conflicts with the verified video telemetry in the case exhibits.",
                    judge_comment="The court agrees. Counsel will confine arguments strictly to what the exhibits establish."
                )
            else:
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=False,
                    explanation="Overruled. While counsel draws an inference, it does not directly contradict the admitted exhibits.",
                    judge_comment="Counsel is permitted reasonable latitude in framing their interpretation of the footage."
                )

        elif objection_type == ObjectionType.UNSUPPORTED_CLAIM:
            unsupported_triggers = [
                "obviously", "undeniably", "everyone knows", "deliberately", "admitted", "secretly"
            ]
            if any(trig in lower_stmt for trig in unsupported_triggers) or len(lower_stmt) < 40:
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=True,
                    explanation="Sustained! Counsel has asserted facts not in evidence without citing any supporting exhibit.",
                    judge_comment="Sustained. The jury will disregard assertions that lack evidentiary foundation."
                )
            else:
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=False,
                    explanation="Overruled. The statement is a permissible argument drawn from the witness accounts.",
                    judge_comment="Counsel may proceed, but remember to tie your assertions to concrete exhibits."
                )

        elif objection_type == ObjectionType.IRRELEVANT:
            irrelevant_keywords = ["character", "attitude", "reputation", "personality", "expensive", "luxury"]
            if any(kw in lower_stmt for kw in irrelevant_keywords):
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=True,
                    explanation="Sustained. Personal impressions and character remarks bear no relevance to the physical collision.",
                    judge_comment="Sustained. Stick to the mechanics of the collision and the traffic laws, Counsel."
                )
            else:
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=False,
                    explanation="Overruled. The statement relates directly to driver reaction time and conditions on the road.",
                    judge_comment="Overruled. The line of argument is relevant to the question of ordinary care."
                )

        elif objection_type == ObjectionType.LEADING_QUESTION:
            if "?" in ai_last_statement and any(starter in lower_stmt for starter in ["isn't it true", "wouldn't you agree", "didn't you"]):
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=True,
                    explanation="Sustained. Counsel is putting words into the mouth of the witness rather than eliciting testimony.",
                    judge_comment="Sustained. Rephrase your inquiry, Counsel."
                )
            else:
                return ObjectionRuling(
                    objection_type=objection_type,
                    is_sustained=False,
                    explanation="Overruled. Counsel is merely asking for clarification of a factual detail.",
                    judge_comment="Overruled. The witness may answer."
                )

        # Default fallback
        return ObjectionRuling(
            objection_type=objection_type,
            is_sustained=True,
            explanation="Sustained on the grounds of sound courtroom procedure.",
            judge_comment="The court sustains the objection. Counsel will move to their next point."
        )
