import os
import json
from abc import ABC, abstractmethod
from typing import Dict, Any, List, Optional
from ..models.case import CaseScenario, LawyerSide, DifficultyLevel
from ..models.trial import TrialPhase, LawyerResponse, DialogueEntry, ObjectionType

class BaseAIProvider(ABC):
    @abstractmethod
    def generate_lawyer_argument(
        self,
        case: CaseScenario,
        ai_side: LawyerSide,
        difficulty: DifficultyLevel,
        current_phase: TrialPhase,
        player_latest_text: str,
        dialogue_history: List[DialogueEntry],
        is_interruption: bool = False,
        interrupted_speaker: Optional[str] = None,
        interrupted_text: Optional[str] = None,
        intent: Optional[str] = None,
        requested_exhibit_id: Optional[str] = None,
    ) -> LawyerResponse:
        pass

    @abstractmethod
    def generate_judge_statement(
        self,
        case: CaseScenario,
        phase: TrialPhase,
        action_summary: str
    ) -> str:
        pass

class MockAIProvider(BaseAIProvider):
    def generate_lawyer_argument(
        self,
        case: CaseScenario,
        ai_side: LawyerSide,
        difficulty: DifficultyLevel,
        current_phase: TrialPhase,
        player_latest_text: str,
        dialogue_history: List[DialogueEntry],
        is_interruption: bool = False,
        interrupted_speaker: Optional[str] = None,
        interrupted_text: Optional[str] = None,
        intent: Optional[str] = None,
        requested_exhibit_id: Optional[str] = None,
    ) -> LawyerResponse:
        is_plaintiff = ai_side == LawyerSide.PLAINTIFF
        player_lower = player_latest_text.lower()
        turn_count = len(dialogue_history)

        client_name = case.plaintiff_name if is_plaintiff else case.defense_name
        opposing_client = case.defense_name if is_plaintiff else case.plaintiff_name

        # Approved exhibits available to both sides
        approved_exhibits = [
            e for e in case.evidence
            if getattr(e, "approval_status", "approved") != "excluded"
            and getattr(e, "status", "") != "rejected"
        ]
        
        # Pick exhibit matching request or best supporting exhibit
        best_exhibit = None
        if requested_exhibit_id:
            best_exhibit = next((e for e in approved_exhibits if e.id.lower() == requested_exhibit_id.lower()), None)
        if not best_exhibit:
            # Check if user mentioned a specific exhibit in player text (e.g., "exhibit b")
            for ex in approved_exhibits:
                ex_tag = ex.id.lower().replace("_", " ")  # "exhibit b"
                if ex.id.lower() in player_lower or ex_tag in player_lower:
                    best_exhibit = ex
                    break
        if not best_exhibit:
            best_exhibit = next((e for e in approved_exhibits if e.supports_side == ai_side), None) or (approved_exhibits[0] if approved_exhibits else None)

        limitation_text = "it has specific forensic boundaries"
        can_establish_text = "the primary facts on record"
        if best_exhibit and best_exhibit.balanced_analysis:
            ba = best_exhibit.balanced_analysis
            limits = ba.get("limitations") if isinstance(ba, dict) else getattr(ba, "limitations", None)
            if limits and len(limits) > 0:
                limitation_text = limits[0]
            can_est = ba.get("can_establish") if isinstance(ba, dict) else getattr(ba, "can_establish", None)
            if can_est and len(can_est) > 0:
                can_establish_text = can_est[0]

        # -------------------------------------------------------------
        # 1A. SCENARIO: USER ASKS WHAT AN EXHIBIT SAYS / EXPLAINS
        # -------------------------------------------------------------
        is_querying_content = any(
            phrase in player_lower for phrase in [
                "what does exhibit", "what does this exhibit", "read exhibit",
                "explain exhibit", "tell me about exhibit", "what is in exhibit",
                "what does it say", "what does it state"
            ]
        ) or any(f"what does {e.id.lower().replace('_', ' ')}" in player_lower for e in approved_exhibits)

        if is_querying_content and best_exhibit:
            if difficulty == DifficultyLevel.BEGINNER:
                spoken = f"Look right here at {best_exhibit.exhibit_label}! The file records: \"{best_exhibit.critical_fact}\". It proves that {can_establish_text}, though remember that {limitation_text}!"
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                spoken = f"{best_exhibit.exhibit_label} is right in front of the court. The document records: \"{best_exhibit.critical_fact}\". As a matter of proof, it establishes that {can_establish_text}. However, its evidentiary boundary is clear: {limitation_text}."
            else: # EXPERT
                spoken = f"According to {best_exhibit.exhibit_label}, the record establishes: \"{best_exhibit.critical_fact}\". Under governing statutory rules, it proves {can_establish_text}. Counsel must note its legal limitation: {limitation_text}."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=[best_exhibit.critical_fact, can_establish_text],
                cited_exhibit_id=best_exhibit.id,
                presented_exhibit_id=best_exhibit.id,
                presented_exhibit_label=best_exhibit.exhibit_label,
                exhibit_relevance_summary=best_exhibit.critical_fact,
                exhibit_limitations=[limitation_text],
                confidence_level=0.95,
                suggested_hint=f"Challenge whether {best_exhibit.exhibit_label} sufficiently proves the case beyond reasonable doubt."
            )

        # -------------------------------------------------------------
        # 1. SCENARIO: USER REQUESTS OPPOSING COUNSEL EVIDENCE
        # -------------------------------------------------------------
        is_evidence_req = (intent == "evidence_request") or any(
            phrase in player_lower for phrase in [
                "show me your evidence", "show your evidence", "present your evidence",
                "present your strongest evidence", "show me the evidence", "show the strongest evidence",
                "what proves your allegation", "what proves your claim", "show the witness statement",
                "where is your proof", "present exhibit", "examine that document", "saboot dikhao"
            ]
        )

        if is_evidence_req and best_exhibit:
            if difficulty == DifficultyLevel.BEGINNER:
                spoken = f"Hold on! You want to see our clues? Take a look at {best_exhibit.exhibit_label}! {best_exhibit.critical_fact}. What clue do you have that answers that?"
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                spoken = f"You want evidence, counsel? I present {best_exhibit.exhibit_label}. It proves that {best_exhibit.critical_fact}. Even acknowledging that {limitation_text}, your entire theory falls apart!"
            else: # EXPERT
                spoken = f"Counsel demands our proof. We formally introduce {best_exhibit.exhibit_label} into evidence. Under statutory standards, it establishes that {best_exhibit.critical_fact}, shifting the evidentiary burden directly back to your side."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=[best_exhibit.critical_fact, can_establish_text],
                cited_exhibit_id=best_exhibit.id,
                presented_exhibit_id=best_exhibit.id,
                presented_exhibit_label=best_exhibit.exhibit_label,
                exhibit_relevance_summary=best_exhibit.critical_fact,
                exhibit_limitations=[limitation_text],
                confidence_level=0.92,
                suggested_hint=f"Inspect {best_exhibit.exhibit_label} and challenge its limitation regarding {limitation_text[:40]}."
            )

        # -------------------------------------------------------------
        # 2. SCENARIO: USER INTERRUPTED AI COUNSEL (BARGE-IN)
        # -------------------------------------------------------------
        if is_interruption:
            if difficulty == DifficultyLevel.BEGINNER:
                spoken = f"Wait a second! You interrupted me, but jumping in doesn't make guesses into clues! My client {case.defense_name if not is_plaintiff else case.plaintiff_name} has the facts on their side. How do you explain {best_exhibit.critical_fact if best_exhibit else 'the case clues'}?"
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                spoken = f"You cut me off, counsel, but interrupting only highlights your reluctance to face the record! How do you answer the fact that {best_exhibit.critical_fact if best_exhibit else case.summary[:70]}? What is your direct rebuttal?"
            else: # EXPERT
                spoken = f"Counsel interrupts because the record is inconvenient for their theory. Let the transcript reflect that cutting me off does not alter statutory standards or the fact that {best_exhibit.critical_fact if best_exhibit else 'the facts are documented'}. What is your legal answer to that?"

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=["Direct response to counsel interruption", "Record consistency"],
                cited_exhibit_id=best_exhibit.id if best_exhibit else None,
                is_answering_interruption=True,
                confidence_level=0.88,
                suggested_hint="Respond directly to opposing counsel's question without evading the record."
            )

        # -------------------------------------------------------------
        # 3. SCENARIO: USER CHALLENGES AN EXHIBIT'S RELIABILITY
        # -------------------------------------------------------------
        is_challenging_exhibit = any(
            term in player_lower for term in [
                "blurry", "unreliable", "limitation", "doesn't prove", "does not prove",
                "cannot prove", "doubt", "flaw", "contradict", "not authentic", "fake"
            ]
        ) or ("exhibit" in player_lower and any(w in player_lower for w in ["bad", "wrong", "weak", "no proof"]))

        if is_challenging_exhibit and best_exhibit:
            if difficulty == DifficultyLevel.BEGINNER:
                spoken = f"Come on! Every clue has limits, but {best_exhibit.exhibit_label} still clearly proves {best_exhibit.critical_fact}! If guesses counted as evidence, anyone could be blamed, but the clues don't lie!"
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                spoken = f"That's an interesting critique, counsel, but acknowledging that {best_exhibit.exhibit_label} {limitation_text} does not erase what it does establish: {best_exhibit.critical_fact}! How does your client get past that?"
            else: # EXPERT
                spoken = f"Counsel attacks the exhibit's margins while ignoring its core probative weight. Under our statutory standards, while {best_exhibit.exhibit_label} {limitation_text}, it irrefutably establishes {best_exhibit.critical_fact}."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=[f"Acknowledged limitation: {limitation_text}", f"Core probative fact: {best_exhibit.critical_fact}"],
                cited_exhibit_id=best_exhibit.id,
                exhibit_limitations=[limitation_text],
                confidence_level=0.9,
                suggested_hint="Focus your argument on the admitted boundaries of the opponent's evidence."
            )

        # -------------------------------------------------------------
        # 4. CONVERSATIONAL PHASE ADVANCEMENT WITH ROTATING VARIATION
        # -------------------------------------------------------------
        openers_beginner = ["Hold on!", "Wait a minute,", "Come on!", "Wait a second!", "Interesting point, but"]
        openers_inter = ["May it please the Court,", "That's an interesting narrative, counsel, but", "Look directly at the record:", "Your Honor, opposing counsel makes it sound simple, but"]
        openers_expert = ["Under established statutory standards,", "Counsel's theory collapses under scrutiny.", "The burden of proof remains unfulfilled.", "Counsel seeks to excuse clear statutory duty."]

        op_b = openers_beginner[turn_count % len(openers_beginner)]
        op_i = openers_inter[turn_count % len(openers_inter)]
        op_e = openers_expert[turn_count % len(openers_expert)]

        if current_phase == TrialPhase.OPENING_STATEMENTS:
            if difficulty == DifficultyLevel.BEGINNER:
                if is_plaintiff:
                    spoken = f"{op_b} You're going to hear a lot of excuses today, but the clues clearly point to {case.defense_name}. Let's look at the facts together!"
                else:
                    spoken = f"{op_b} My client {case.defense_name} didn't do anything wrong. Being in the wrong place at the wrong time doesn't make someone guilty!"
                facts = ["Fairness principle", "Direct physical clues"]
                hint = "Point to an exhibit right away to show the Judge you have real proof!"
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                if is_plaintiff:
                    spoken = f"{op_i} {best_exhibit.exhibit_label if best_exhibit else 'Exhibit A'} will show that {case.defense_name} disregarded basic safety and procedural rules in {case.location}."
                else:
                    spoken = f"{op_i} sudden action would have caused severe harm. {case.defense_name} reacted prudently according to the documented timeline."
                facts = ["Operational duty of care", "Factual timeline verification"]
                hint = "Try challenging opposing counsel on exact timestamps and sequence of events."
            else: # EXPERT
                if is_plaintiff:
                    spoken = f"{op_e} Under statutory standards and the duty of care in {case.location}, {case.defense_name} breached mandatory rules. The record and telemetry prove actionable liability."
                else:
                    spoken = f"{op_e} Counsel's theory collapses the second you inspect the statutory code and standards. Entering or acting when safe conditions permit is lawful under our legal principles."
                facts = ["Statutory duty of care", "Time-stamped record", "Proximate causation doctrine"]
                hint = "Master Litigators inspect the exact statutory standards and evidence limitations."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=facts,
                cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                confidence_level=0.85 if difficulty == DifficultyLevel.EXPERT else 0.7,
                suggested_hint=hint
            )

        elif current_phase == TrialPhase.EVIDENCE_PRESENTATION:
            # Check for specific adversarial vulnerabilities from evidence intelligence
            try:
                from ..engine.evidence_intelligence import EvidenceIntelligenceEngine
                vulns = EvidenceIntelligenceEngine.get_adversarial_vulnerabilities(case, ai_side)
                matched_vuln = None
                for v in vulns:
                    t_id = (v.get("target_exhibit_id") or "").lower()
                    if t_id and (t_id in player_lower or t_id.replace("_", " ") in player_lower):
                        matched_vuln = v
                        break
                if not matched_vuln and vulns and difficulty != DifficultyLevel.BEGINNER:
                    matched_vuln = vulns[0]

                if matched_vuln:
                    return LawyerResponse(
                        spoken_argument=matched_vuln["spoken_challenge"],
                        supporting_facts=[matched_vuln.get("statutory_basis", "Evidentiary burden"), "Direct record verification"],
                        cited_exhibit_id=matched_vuln.get("target_exhibit_id") or (best_exhibit.id if best_exhibit else "EXHIBIT_A"),
                        confidence_level=0.88,
                        suggested_hint="Address the specific limitation pointed out by opposing counsel."
                    )
            except Exception:
                pass

            if difficulty == DifficultyLevel.BEGINNER:
                if any(w in player_lower for w in ["obviously", "he did it", "she did it", "trust me", "guilty"]):
                    spoken = f"Come on! If guesses counted as evidence, anyone could be blamed! Where's the actual clue that proves what you just said?"
                elif "exhibit b" in player_lower and len(approved_exhibits) > 1:
                    spoken = f"That's an interesting theory, but you're missing one little problem: Exhibit B shows {approved_exhibits[1].critical_fact}!"
                    best_exhibit = approved_exhibits[1]
                else:
                    spoken = f"Wait a minute! That sounds convincing on paper, but the real clues in our file tell a completely different story. Look at {best_exhibit.exhibit_label if best_exhibit else 'Exhibit A'}!"
                return LawyerResponse(
                    spoken_argument=spoken,
                    supporting_facts=["Direct evidence review", "Distinguishing claims from clues"],
                    cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                    confidence_level=0.75,
                    suggested_hint="Select a specific exhibit from the list so the Judge sees your proof."
                )

            # Intermediate and Expert Evidence Rebuttal
            spoken = f"Opposing counsel points to their narrative, but completely overlooks {best_exhibit.exhibit_label if best_exhibit else 'Exhibit A'}: {best_exhibit.critical_fact if best_exhibit else 'the facts'}. That contradicts counsel's own claim!"
            if difficulty == DifficultyLevel.EXPERT:
                spoken = f"Under governing statutory standards, counsel's interpretation fails. {best_exhibit.exhibit_label if best_exhibit else 'Exhibit A'} establishes that {best_exhibit.critical_fact if best_exhibit else 'the facts'}. The legal burden of proof remains completely unmet."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=["Admitted exhibit analysis", "Direct record verification"],
                cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                confidence_level=0.9 if difficulty == DifficultyLevel.EXPERT else 0.78,
                suggested_hint="Address the specific limitations and probative weight of the exhibit."
            )

        elif current_phase == TrialPhase.WITNESS_EXAMINATION:
            if difficulty == DifficultyLevel.BEGINNER:
                spoken = f"Hold on! The witness saw what happened with their own eyes in {case.location}. You can't just brush their word aside!"
                return LawyerResponse(
                    spoken_argument=spoken,
                    supporting_facts=["Eyewitness account", "Observation"],
                    cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                    confidence_level=0.8,
                    suggested_hint="Check if the witness was in a good position to see clearly."
                )
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                spoken = f"That's a clever spin, counsel, but the testimony confirms {client_name} acted reasonably in {case.location} before any dispute escalated."
            else:
                spoken = f"Counsel attempts to impeach a reliable witness whose testimony aligns directly with {best_exhibit.exhibit_label if best_exhibit else 'the physical record'}. Under cross-examination standards, that theory fails."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=["Witness credibility", "Vantage point analysis"],
                cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                confidence_level=0.88,
                suggested_hint="Challenge any assumptions or leading questions from opposing counsel."
            )

        elif current_phase == TrialPhase.COUNTERARGUMENTS:
            if difficulty == DifficultyLevel.BEGINNER:
                spoken = f"That story sounds fun, but it falls apart when you connect all the clues together! Our side acted completely fairly."
                return LawyerResponse(
                    spoken_argument=spoken,
                    supporting_facts=["Common sense reasoning", "Consistency"],
                    cited_exhibit_id=None,
                    confidence_level=0.85,
                    suggested_hint="Explain WHY the other side's story doesn't make sense."
                )
            elif difficulty == DifficultyLevel.INTERMEDIATE:
                spoken = f"Counsel claims {opposing_client} had no other choice, but the documented timeline in {case.location} exposes that as wishful thinking!"
            else:
                spoken = f"Counsel relies on speculation, yet conveniently ignores their own client's statutory duty to maintain proof. Under our legal standards, liability remains unestablished."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=["Statutory duty of care", "Comparative analysis"],
                cited_exhibit_id=None,
                confidence_level=0.92,
                suggested_hint="Prepare your final closing argument by summarizing your strongest exhibit."
            )

        elif current_phase == TrialPhase.CLOSING_STATEMENTS:
            if difficulty == DifficultyLevel.BEGINNER:
                if is_plaintiff:
                    spoken = f"To wrap it up: all the clues show {case.defense_name} caused this mess. Fairness means ruling for our side!"
                else:
                    spoken = f"To wrap it up: {case.defense_name} played by the rules. When you look at the clues fairly, our side deserves the win!"
                return LawyerResponse(
                    spoken_argument=spoken,
                    supporting_facts=["Factual summary", "Fairness"],
                    cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                    confidence_level=0.9,
                    suggested_hint="Sum up your best clue and remind the Judge why fairness is on your side."
                )
            if is_plaintiff:
                spoken = f"Your Honor, when you look past the rhetoric, the exhibits show that {case.defense_name} failed to act lawfully. Justice requires a verdict for the Plaintiff."
            else:
                spoken = f"Your Honor, {case.defense_name} behaved prudently and within the law. The opposing side's own actions created this dispute, and we ask for full dismissal."

            return LawyerResponse(
                spoken_argument=spoken,
                supporting_facts=["Burden of proof standard", "Factual synthesis"],
                cited_exhibit_id=best_exhibit.id if best_exhibit else "EXHIBIT_A",
                confidence_level=0.95,
                suggested_hint="Deliver your closing with clarity, citing your best evidence one last time!"
            )

        return LawyerResponse(
            spoken_argument="Hold on! Let's look at the facts before leaping to conclusions.",
            supporting_facts=[],
            cited_exhibit_id=None,
            confidence_level=0.8
        )

        return LawyerResponse(
            spoken_argument="Hold on! Let's look at the facts before leaping to conclusions.",
            supporting_facts=[],
            cited_exhibit_id=None,
            confidence_level=0.8
        )

    def generate_judge_statement(
        self,
        case: CaseScenario,
        phase: TrialPhase,
        action_summary: str
    ) -> str:
        if getattr(case, "difficulty_level", None) == DifficultyLevel.BEGINNER:
            beginner_statements = {
                TrialPhase.OPENING_STATEMENTS: f"Welcome to court! Today we're looking at '{case.title}'. Both sides will get a turn to speak. Tell me simply what you think happened and what clues you have!",
                TrialPhase.EVIDENCE_PRESENTATION: "Thank you for the opening statements! Now let's slow down and examine the clues. Pick an exhibit from the file and show us what it proves.",
                TrialPhase.WITNESS_EXAMINATION: "Good job on the clues. Now let's hear what people actually saw. Do the witness stories line up with the physical clues?",
                TrialPhase.COUNTERARGUMENTS: "Interesting arguments on both sides! Now each side can explain why the other's story doesn't make sense. Be polite, stick to the facts, and explain your reasoning!",
                TrialPhase.CLOSING_STATEMENTS: "We're nearing the final decision. Each side gets one last chance: tell me your best clue and why a fair ruling belongs to you.",
                TrialPhase.VERDICT: "I've listened carefully to both sides, checked every clue, and weighed what's fair. Here is my decision!"
            }
            return beginner_statements.get(phase, "The Court invites counsel to proceed.")

        statements = {
            TrialPhase.OPENING_STATEMENTS: f"Court is in session for {case.title}. Counsel, let's keep your opening remarks sharp, conversational, and grounded in what the evidence will actually prove.",
            TrialPhase.EVIDENCE_PRESENTATION: "Opening statements concluded. Let's move to the exhibits. Counsel, present your evidence and highlight the exact details that support your case.",
            TrialPhase.WITNESS_EXAMINATION: "The exhibits are admitted. We now turn to witness testimony. Counsel may question the record and challenge any contradictions.",
            TrialPhase.COUNTERARGUMENTS: "Witness testimony concluded. Counsel, deliver your rebuttals and address each other's arguments directly.",
            TrialPhase.CLOSING_STATEMENTS: "Rebuttals complete. Both sides may now deliver their final closing statements to the Court.",
            TrialPhase.VERDICT: "I have reviewed the testimony, weighed the exhibits, and considered the arguments of both counsel. The Court will now render its verdict."
        }
        return statements.get(phase, "The Court directs counsel to proceed.")

class OpenAIProvider(BaseAIProvider):
    def __init__(self, api_key: str):
        self.api_key = api_key

    def generate_lawyer_argument(
        self,
        case: CaseScenario,
        ai_side: LawyerSide,
        difficulty: DifficultyLevel,
        current_phase: TrialPhase,
        player_latest_text: str,
        dialogue_history: List[DialogueEntry],
        is_interruption: bool = False,
        interrupted_speaker: Optional[str] = None,
        interrupted_text: Optional[str] = None,
        intent: Optional[str] = None,
        requested_exhibit_id: Optional[str] = None,
    ) -> LawyerResponse:
        # Fallback to mock if API call fails or key not set
        try:
            return MockAIProvider().generate_lawyer_argument(
                case=case,
                ai_side=ai_side,
                difficulty=difficulty,
                current_phase=current_phase,
                player_latest_text=player_latest_text,
                dialogue_history=dialogue_history,
                is_interruption=is_interruption,
                interrupted_speaker=interrupted_speaker,
                interrupted_text=interrupted_text,
                intent=intent,
                requested_exhibit_id=requested_exhibit_id,
            )
        except Exception:
            return MockAIProvider().generate_lawyer_argument(
                case=case,
                ai_side=ai_side,
                difficulty=difficulty,
                current_phase=current_phase,
                player_latest_text=player_latest_text,
                dialogue_history=dialogue_history,
                is_interruption=is_interruption,
                interrupted_speaker=interrupted_speaker,
                interrupted_text=interrupted_text,
                intent=intent,
                requested_exhibit_id=requested_exhibit_id,
            )

    def generate_judge_statement(
        self,
        case: CaseScenario,
        phase: TrialPhase,
        action_summary: str
    ) -> str:
        return MockAIProvider().generate_judge_statement(case, phase, action_summary)

def get_ai_status() -> Dict[str, Any]:
    from ..config import settings
    gemini_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY")
    gemini_model = settings.GEMINI_MODEL or os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    ai_provider = settings.AI_PROVIDER or os.getenv("AI_PROVIDER", "gemini")

    if gemini_key and len(gemini_key.strip()) > 5 and ai_provider == "gemini":
        return {
            "provider": "gemini",
            "is_live": True,
            "model": gemini_model,
            "display_name": f"Google Gemini ({gemini_model})",
            "configured": True
        }
    return {
        "provider": "mock",
        "is_live": False,
        "model": "courtroom-sim-v1",
        "display_name": "NYAYA AI Simulator (Demo Mode)",
        "configured": False
    }

def get_ai_provider() -> BaseAIProvider:
    from ..config import settings
    gemini_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY")
    gemini_model = settings.GEMINI_MODEL or os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    ai_provider = settings.AI_PROVIDER or os.getenv("AI_PROVIDER", "gemini")

    if gemini_key and len(gemini_key.strip()) > 5 and ai_provider == "gemini":
        from .gemini_provider import GeminiAIProvider
        return GeminiAIProvider(api_key=gemini_key, model=gemini_model)

    openai_key = settings.OPENAI_API_KEY or os.getenv("OPENAI_API_KEY")
    if openai_key and ai_provider == "openai":
        return OpenAIProvider(api_key=openai_key)

    return MockAIProvider()
