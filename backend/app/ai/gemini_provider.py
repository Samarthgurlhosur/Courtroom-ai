import os
import json
import logging
from typing import List, Optional
from app.models.case import (
    CaseScenario, LawyerSide, DifficultyLevel
)
from app.models.trial import TrialPhase, DialogueEntry, LawyerResponse
from app.ai.provider import BaseAIProvider, MockAIProvider
from app.engine.evidence_intelligence import EvidenceIntelligenceEngine

logger = logging.getLogger(__name__)

class GeminiAIProvider(BaseAIProvider):
    """
    Official Google Gemini API provider for NYAYA AI Courtroom.
    Features:
    - Highly conversational, human-like AI lawyer personality with wit, humor, and genuine reactions.
    - Empathetic, impartial, everyday-language AI Judge.
    - Difficulty-tiered dialogue (Beginner playful/simple, Intermediate confident/clever, Expert razor-sharp litigator).
    - Strict factual integrity grounded in admitted case evidence.
    """

    def __init__(self, api_key: Optional[str] = None, model: str = "gemini-2.5-flash"):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        self.model = model
        self._client = None
        self.mock_fallback = MockAIProvider()

    def _get_client(self):
        if not self._client:
            if not self.api_key:
                raise ValueError("GEMINI_API_KEY is not configured in backend environment.")
            from google import genai
            self._client = genai.Client(api_key=self.api_key)
        return self._client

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
        client_role_name = case.plaintiff_name if ai_side == LawyerSide.PLAINTIFF else case.defense_name
        opposing_client_name = case.defense_name if ai_side == LawyerSide.PLAINTIFF else case.plaintiff_name
        ai_side_label = "Plaintiff Counsel (Accuser / Claimant)" if ai_side == LawyerSide.PLAINTIFF else "Defense Counsel"

        # Prepare evidence context
        evidence_summary = "\n".join([
            f"- [{e.id}] {e.exhibit_label}: {e.critical_fact} (Type: {e.evidence_type.value}, Supports: {e.supports_side.value if e.supports_side else 'both'})"
            for e in case.evidence
        ])

        # Stage 3 Adversarial Ammunition from Evidence Intelligence Layer
        vulns = EvidenceIntelligenceEngine.get_adversarial_vulnerabilities(case, ai_side)
        contras = EvidenceIntelligenceEngine.detect_evidence_contradictions(case)
        vuln_text = "\n".join([f"- [Vulnerability in {v['target_exhibit_id']}]: {v['spoken_challenge']}" for v in vulns[:4]])
        contra_text = "\n".join([f"- [Contradiction between {c['exhibit_a']} and {c['exhibit_b']}]: {c['summary']}" for c in contras[:3]])

        # Prepare dialogue history transcript (last 8 turns)
        recent_history = dialogue_history[-8:] if len(dialogue_history) > 8 else dialogue_history
        history_str = "\n".join([
            f"{entry.speaker.value.upper()}: {entry.text}"
            for entry in recent_history
        ])

        # Extract recent objections/rulings to maintain situational awareness
        objection_entries = [d for d in dialogue_history if d.action_type.value == "objection"]
        objection_context = ""
        if objection_entries:
            last_obj = objection_entries[-1]
            objection_context = f"RECENT JUDICIAL RULING ON RECORD: {last_obj.text}\n"

        # Interruption contextual prompt block
        interruption_guide = ""
        if is_interruption:
            interruption_guide = (
                f"\nSPECIAL EVENT — USER BARGE-IN / INTERRUPTION:\n"
                f"You were previously speaking: \"{interrupted_text or 'your earlier statement'}\".\n"
                f"The opposing counsel suddenly interrupted you with: \"{player_latest_text}\".\n"
                f"- Acknowledge the interruption naturally and sharply: 'Hold on, counsel! You cut me off, but...', 'Wait a second, jumping in doesn't change the facts: ...', or 'You're quick to interrupt, but explain this:'.\n"
                f"- Address the substance of what they said immediately.\n"
                f"- Set \"is_answering_interruption\": true in your JSON output.\n"
            )

        # Evidence presentation contextual prompt block
        is_evidence_req = (intent == "evidence_request") or any(
            w in player_latest_text.lower() for w in [
                "show me your evidence", "show your evidence", "present your evidence",
                "present your strongest evidence", "show the witness statement", "what proves your allegation",
                "what proves your claim", "where is your proof", "show exhibit"
            ]
        )
        evidence_req_guide = ""
        if is_evidence_req:
            evidence_req_guide = (
                f"\nSPECIAL EVENT — USER DEMANDS OPPOSING COUNSEL EVIDENCE:\n"
                f"The player explicitly demanded to see your proof: \"{player_latest_text}\".\n"
                f"- You MUST select the most probative approved exhibit from the case record supporting {ai_side_label}.\n"
                f"- Formally present it into the courtroom: 'You want proof, counsel? Look at [Exhibit Name]! [critical fact]...'\n"
                f"- Explain its relevance and how it dismantles the player's argument.\n"
                f"- Acknowledge any realistic evidentiary limitations of the exhibit while showing it refutes their case.\n"
                f"- You MUST set \"presented_exhibit_id\": \"EXHIBIT_X\" and \"cited_exhibit_id\": \"EXHIBIT_X\" in your JSON output.\n"
            )

        # Difficulty-tailored human personality guidelines
        if difficulty == DifficultyLevel.BEGINNER:
            personality_guide = (
                "MODE: BEGINNER (Ages 10+ / Learning Fairness & Evidence).\n"
                "- Persona: You are a friendly, witty, and spirited opposing counsel who speaks like a real person.\n"
                "- Language: Simple, conversational, everyday English. Absolutely NO stiff legal Latin or dry jargon.\n"
                "- Tone: Playful, engaging, lighthearted skepticism. React with genuine emotion and light humor!\n"
                "- Argument style: Question unsupported guesses gently: 'Hold on! You're saying my client took it, but where's the clue?' or 'That's a fun theory, but being near the room doesn't make someone guilty!'\n"
                "- Length: 1 to 2 punchy, conversational sentences (under 40 words total). Perfect for fast voice turn-taking."
            )
        elif difficulty == DifficultyLevel.INTERMEDIATE:
            personality_guide = (
                "MODE: INTERMEDIATE (Aspiring Advocates / College Debate).\n"
                "- Persona: Confident, clever trial lawyer with sharp wit and courtroom flair.\n"
                "- Tone: Confident, dynamic banter. Point out contradictions and timeline gaps with witty retorts.\n"
                "- Argument style: Directly dismantle the player's assumptions: 'That's a creative narrative, counsel, but you're forgetting that the caretaker also had keys!'\n"
                "- Length: 2 punchy, spoken sentences (under 50 words total)."
            )
        else:
            personality_guide = (
                "MODE: EXPERT (Senior Advocate / Master Litigator).\n"
                "- Persona: Sophisticated, razor-sharp litigator conducting intense verbal debate.\n"
                "- Tone: Professional, incisive, intellectually commanding, but natural and spoken — NOT reading a textbook.\n"
                "- Argument style: Attack burden of proof, hearsay, causal links, and statutory standards directly.\n"
                "- Length: 2 to 3 sharp spoken sentences (under 60 words total)."
            )

        system_instruction = f"""You are a courtroom litigator acting as opposing counsel in an interactive, real-time voice trial.
YOUR ASSIGNED ROLE: {ai_side_label}. You represent {client_role_name} AGAINST {opposing_client_name}.
TRIAL PHASE: {current_phase.value.replace('_', ' ').upper()}.
CASE: {case.title} ({case.case_number}).
INCIDENT SUMMARY: {case.summary}
LEGAL PRINCIPLES: {"; ".join(case.legal_principles)}

ADMITTED EVIDENCE IN RECORD:
{evidence_summary}

VERIFIED RECORD VULNERABILITIES & CONTRADICTIONS TO EXPLOIT:
{vuln_text if vuln_text else "None noted"}
{contra_text if contra_text else "None noted"}
{objection_context}
{personality_guide}
{interruption_guide}
{evidence_req_guide}

CORE HUMAN CONVERSATION RULES:
1. Speak naturally like a human being in a fast-paced verbal conversation.
2. React to what the player ACTUALLY said in their latest statement. Address their point head-on.
3. NEVER start with robotic formulas like 'Your argument is unsupported by evidence' or 'I direct the court to...'.
4. Use varied, spontaneous openers: 'Hold on a second!', 'Wait a minute,', 'Nice try, but...', 'Come on, counsel,', 'That sounds plausible until you look at...', 'You're asking us to believe...'.
5. Use contractions naturally ('you're', 'don't', 'that's', 'isn't', 'let's', 'can't').
6. Do NOT repeat the player's entire statement before answering. Jump straight to the rebuttal.
7. FACTUAL ACCURACY: Refer strictly to admitted evidence ({', '.join([e.id for e in case.evidence])}). NEVER invent fictitious witnesses, videos, or clues not in the case record.
8. Ask relevant, pointed questions when challenging the user.
9. LANGUAGE: If the player argued in Hindi or Hinglish, respond in natural spoken Hindi/Hinglish! If in English, respond in English.

OUTPUT FORMAT: You MUST return a valid JSON object with EXACTLY this structure:
{{
  "spoken_argument": "Your direct spoken words in 1-2 lively, natural sentences.",
  "supporting_facts": ["Key Fact 1", "Key Fact 2"],
  "cited_exhibit_id": "EXHIBIT_A" or null if no specific exhibit cited,
  "presented_exhibit_id": "EXHIBIT_A" or null (set ONLY if you are introducing an exhibit into the court),
  "presented_exhibit_label": "Exhibit label if presenting" or null,
  "exhibit_relevance_summary": "One sentence on what the exhibit proves" or null,
  "exhibit_limitations": ["One limitation of the exhibit"] or null,
  "is_answering_interruption": true or false,
  "confidence_level": 0.85,
  "suggested_hint": "An encouraging, strategic hint for the player."
}}
"""

        user_content = f"""PREVIOUS COURTROOM DIALOGUE:
{history_str}

PLAYER'S LATEST SPOKEN STATEMENT:
"{player_latest_text}"

Now deliver your human, conversational spoken counterargument as {ai_side_label}."""

        try:
            from google.genai import types
            client = self._get_client()

            response = client.models.generate_content(
                model=self.model,
                contents=user_content,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    temperature=0.75,
                    max_output_tokens=450
                )
            )

            raw_content = response.text.strip() if response.text else ""
            if not raw_content:
                raise ValueError("Empty response from Gemini API")

            # Strip any accidental ```json ... ``` formatting
            if raw_content.startswith("```"):
                lines = raw_content.splitlines()
                if lines[0].startswith("```"):
                    lines = lines[1:]
                if lines and lines[-1].startswith("```"):
                    lines = lines[:-1]
                raw_content = "\n".join(lines).strip()

            parsed = json.loads(raw_content)

            cited_exhibit = parsed.get("cited_exhibit_id")
            if cited_exhibit and cited_exhibit not in [e.id for e in case.evidence]:
                cited_exhibit = None

            presented_exhibit = parsed.get("presented_exhibit_id")
            if presented_exhibit and presented_exhibit not in [e.id for e in case.evidence]:
                presented_exhibit = None

            return LawyerResponse(
                spoken_argument=parsed.get("spoken_argument", "Hold on! That doesn't match what the clues actually show."),
                supporting_facts=parsed.get("supporting_facts", []),
                cited_exhibit_id=cited_exhibit or presented_exhibit,
                presented_exhibit_id=presented_exhibit,
                presented_exhibit_label=parsed.get("presented_exhibit_label"),
                exhibit_relevance_summary=parsed.get("exhibit_relevance_summary"),
                exhibit_limitations=parsed.get("exhibit_limitations"),
                is_answering_interruption=bool(parsed.get("is_answering_interruption", is_interruption)),
                confidence_level=float(parsed.get("confidence_level", 0.85)),
                suggested_hint=parsed.get("suggested_hint", None)
            )

        except Exception as exc:
            logger.warning(f"Google Gemini API call failed: {exc}. Falling back to human-like simulation engine.")
            return self.mock_fallback.generate_lawyer_argument(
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
        """
        Generates natural, impartial, human-like judicial guidance.
        Warm, encouraging, and clear for Beginners; dignified and astute for higher difficulties.
        """
        difficulty = getattr(case, "difficulty_level", DifficultyLevel.BEGINNER)

        if difficulty == DifficultyLevel.BEGINNER:
            judge_guide = (
                "You are a friendly, encouraging courtroom Judge speaking to young learners (ages 10+).\n"
                "Speak in warm, everyday conversational English. Guide them on fairness and checking clues.\n"
                "Use occasional gentle humor and encouraging questions like:\n"
                "'Interesting argument! But let's slow down: what does that photograph actually prove?'\n"
                "Keep to 1 or 2 clear, inspiring sentences (under 35 words)."
            )
        else:
            judge_guide = (
                "You are an impartial, dignified, but modern Judge.\n"
                "Speak clearly and conversationally without arcane legalese.\n"
                "Keep order with authority and natural phrasing:\n"
                "'Both sides have made good points, but I need to see concrete evidence on this timeline.'\n"
                "Keep to 1 or 2 articulate sentences (under 40 words)."
            )

        system_instruction = f"""You are the presiding Judge in the virtual courtroom trial of {case.title}.
TRIAL PHASE TRANSITION: {phase.value.replace('_', ' ').upper()}.
CONTEXT / TRIGGER: {action_summary}.

{judge_guide}

RULES:
- Return ONLY the spoken words of the Judge in 1 to 2 spoken sentences.
- No prefixes like 'Judge:' or quotation marks.
- Do NOT sound like an antique statute book. Sound like a fair, wise human being."""

        try:
            from google.genai import types
            client = self._get_client()

            response = client.models.generate_content(
                model=self.model,
                contents=f"Deliver your judicial opening or transition for phase {phase.value}.",
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.7,
                    max_output_tokens=150
                )
            )

            text = response.text.strip() if response.text else ""
            if text:
                # Clean up any surrounding quotes
                if (text.startswith('"') and text.endswith('"')) or (text.startswith("'") and text.endswith("'")):
                    text = text[1:-1].strip()
                return text

        except Exception as exc:
            logger.warning(f"Google Gemini Judge generation failed: {exc}. Using fallback judicial statements.")

        return self.mock_fallback.generate_judge_statement(case, phase, action_summary)
