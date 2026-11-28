from typing import List, Dict, Any, Tuple
from ..models.case import CaseScenario, LawyerSide, DifficultyLevel
from ..models.trial import VerdictResult, DialogueEntry, TrialPhase, SpeakerType

class ScoringEngine:
    @staticmethod
    def calculate_trial_verdict(
        case: CaseScenario,
        player_side: LawyerSide,
        difficulty: DifficultyLevel,
        dialogue_history: List[DialogueEntry],
        objections_sustained: int,
        objections_count: int
    ) -> VerdictResult:
        # Ground truth evaluation
        ground_truth = case.hidden_ground_truth
        primary_fault = ground_truth.get("primary_at_fault", "")

        # Base scoring
        player_score = 50
        ai_score = 50

        # Difficulty adjustments
        diff_multiplier = {
            DifficultyLevel.BEGINNER: 1.15,
            DifficultyLevel.INTERMEDIATE: 1.0,
            DifficultyLevel.EXPERT: 0.88,
        }.get(difficulty, 1.0)

        # Count player evidence citations
        player_citations = [
            d for d in dialogue_history 
            if d.speaker == SpeakerType.PLAYER and d.cited_exhibit_id
        ]
        citation_bonus = len(player_citations) * 12
        player_score += citation_bonus

        # Count dialogue depth and length
        player_statements = [d for d in dialogue_history if d.speaker == SpeakerType.PLAYER]
        for s in player_statements:
            if len(s.text.split()) >= 12:
                player_score += 4
            # Look for logical connector keywords
            if any(term in s.text.lower() for term in ["because", "therefore", "telemetry", "timestamp", "clearly shows", "establishes"]):
                player_score += 6

        # Objection performance
        player_score += objections_sustained * 8
        overruled = objections_count - objections_sustained
        player_score -= overruled * 4

        # Scale by difficulty
        player_score = int(player_score * diff_multiplier)
        player_score = max(20, min(98, player_score))

        # Check alignment with ground truth dynamically for ANY case (predefined, custom, real, or AI)
        aligned_with_facts = False
        plaintiff_name = (case.plaintiff_name or "").lower()
        defense_name = (case.defense_name or "").lower()
        primary_fault_lower = primary_fault.lower()

        # If primary fault points to plaintiff or plaintiff role and player is defense
        if any(term in primary_fault_lower for term in [plaintiff_name, "plaintiff", "accuser", "claimant"]) and player_side == LawyerSide.DEFENSE:
            aligned_with_facts = True
            player_score += 15
        # If primary fault points to defense or defense role and player is plaintiff
        elif any(term in primary_fault_lower for term in [defense_name, "defense", "defendant", "accused"]) and player_side == LawyerSide.PLAINTIFF:
            aligned_with_facts = True
            player_score += 15
        elif player_score >= 65:
            aligned_with_facts = True

        player_score = min(99, player_score)
        ai_score = max(35, 100 - player_score + 15)
        ai_score = min(92, ai_score)

        # Determine winner
        if player_score > ai_score + 5:
            winning_side = "player"
        elif ai_score > player_score + 10:
            winning_side = "ai_lawyer"
        else:
            winning_side = "inconclusive"

        # Stars calculation
        if player_score >= 82:
            stars = 3
        elif player_score >= 65:
            stars = 2
        else:
            stars = 1

        xp_earned = int(player_score * 3.5) + (stars * 50)

        # Achievements
        achievements = []
        if difficulty == DifficultyLevel.BEGINNER:
            if len(player_citations) >= 1:
                achievements.append("Clue Detective")
            if any(term in s.text.lower() for s in player_statements for term in ["because", "why", "shows"]):
                achievements.append("Fair Thinker")
            if player_score >= 70:
                achievements.append("Junior Advocate")
            if not achievements:
                achievements.append("Courtroom Learner")
        else:
            if len(player_citations) >= 2:
                achievements.append("Evidence Detective")
            if any("because" in s.text.lower() or "therefore" in s.text.lower() for s in player_statements):
                achievements.append("Logical Thinker")
            if objections_sustained >= 1:
                achievements.append("Sharp Cross-Examiner")
            if player_score >= 85:
                achievements.append("Master Advocate")
            if not achievements:
                achievements.append("Courtroom Debut")

        # Find best citations and statements
        strongest_player_arg = "Your argument pointing directly to the case clues." if difficulty == DifficultyLevel.BEGINNER else "Your presentation highlighting the timecode alignment and driver duties."
        best_cit = f"{case.evidence[0].exhibit_label}" if case.evidence else "Exhibit A"
        for s in player_statements:
            if s.cited_exhibit_id:
                best_cit = f"{s.cited_exhibit_id}: {s.text[:80]}..."
                strongest_player_arg = s.text
                break

        strongest_ai_arg = (
            "Opposing counsel's reminder that assumptions cannot replace real clues."
            if difficulty == DifficultyLevel.BEGINNER
            else "Opposing counsel's rigorous focus on the strict statutory definitions of right-of-way."
        )

        if difficulty == DifficultyLevel.BEGINNER:
            clues_cited_count = len(player_citations)
            clue_rating = min(10, 4 + (clues_cited_count * 3))
            logic_rating = min(10, 5 + (len([s for s in player_statements if "because" in s.text.lower() or "shows" in s.text.lower()]) * 2))
            fairness_rating = 9 if aligned_with_facts else 7

            summary_title = (
                "Great Job! You Won the Case!" if winning_side == "player"
                else "Close Match! Opposing Side Made Good Points" if winning_side == "ai_lawyer"
                else "Tie! Both Sides Showed Thoughtful Points"
            )

            clue_msg = "You connected your arguments directly to the clues!" if clues_cited_count > 0 else "Try clicking on an exhibit next time to show your proof!"
            logic_msg = "You explained why things happened using clear logic." if logic_rating >= 7 else "Use words like 'because' to explain your thinking step-by-step."
            fairness_msg = "Your argument supported a fair, honest resolution." if fairness_rating >= 8 else "Make sure not to blame someone without checking what the witnesses saw."
            gt_reasoning = ground_truth.get("reasoning", "You presented your case thoughtfully.")

            explanation = (
                f"🌟 Learning Pillars Breakdown:\n"
                f"• 🔍 Clues & Evidence: {clue_rating}/10 — {clue_msg}\n"
                f"• 💡 Clear Reasoning: {logic_rating}/10 — {logic_msg}\n"
                f"• ⚖️ Fairness & Truth: {fairness_rating}/10 — {fairness_msg}\n\n"
                f"Judge's Summary: {gt_reasoning}"
            )

            missed_opps = [
                "Remember to pick a clue like Exhibit A or B from the file to show proof instead of just making a claim.",
                "Take a close look at the witness statements to see if anyone else could be responsible."
            ]

            improvement_tips = [
                "Always pair a claim with a clue (for example: 'Exhibit A shows that...').",
                "Explain your reasoning step by step using the word 'because'.",
                "Stay calm and listen to the other side's story so you can answer it politely."
            ]
        else:
            missed_opps = [
                "Could have probed the witness's line-of-sight obstruction during cross-examination.",
                "The engineering telemetry in Exhibit D contained crucial stopping distance data that wasn't fully weaponized.",
                "A timely objection to opposing counsel's assumptions about driver mindset would have yielded extra judicial favor."
            ]

            improvement_tips = [
                "Pinpoint exact video timestamps (e.g. 00:05.4) when referencing surveillance to leave no room for rebuttal.",
                "Pair statutory legal rules directly with physical telemetry rather than relying on witness subjective memory.",
                "Use targeted objections when opposing counsel asserts facts not found in the admitted exhibits."
            ]

            summary_title = (
                "Verdict for the Player" if winning_side == "player"
                else "Verdict for Opposing Counsel" if winning_side == "ai_lawyer"
                else "Inconclusive / Split Liability Finding"
            )

            explanation = (
                f"After reviewing the totality of physical exhibits, witness depositions, and arguments presented, the Court finds that the weight of credible evidence {'supports the position advanced by counsel' if winning_side == 'player' else 'remains evenly contested with significant contributory factors'}. "
                f"{ground_truth.get('reasoning', '')}"
            )

        return VerdictResult(
            winning_side=winning_side,
            player_score=player_score,
            ai_score=ai_score,
            ruling_summary=summary_title,
            explanation=explanation,
            strongest_player_argument=strongest_player_arg,
            strongest_ai_argument=strongest_ai_arg,
            best_evidence_citation=best_cit,
            missed_opportunities=missed_opps[:2],
            improvement_tips=improvement_tips,
            xp_earned=xp_earned,
            stars=stars,
            unlocked_achievements=achievements,
            hidden_ground_truth_revealed=f"Ground Truth Reality: {ground_truth.get('reasoning', '')}"
        )
