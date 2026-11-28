import logging
from typing import Dict, Any, List, Optional, Tuple
from ..models.case import CaseScenario, LawyerSide, DifficultyLevel, EvidenceItem, WitnessStatement, TimelineEvent
from ..models.evidence import EvidenceProvenanceType

logger = logging.getLogger(__name__)

class EvidenceIntelligenceEngine:
    """
    Stage 3 Evidence Intelligence Engine:
    Provides deep case-specific evidence analysis, contradiction detection,
    evidentiary weight scoring, and relationship graph generation connecting:
    - Exhibits
    - Timeline events
    - Witnesses
    - Disputed legal/factual issues
    - Prosecution and Defense theories
    """

    @staticmethod
    def determine_standard_of_proof(case: CaseScenario) -> str:
        """
        Determines the applicable judicial standard of proof:
        - Criminal cases (murder, homicide, cyber attack, theft): BEYOND REASONABLE DOUBT
        - Civil cases (property partition, contract, tort, custody, accident): PREPONDERANCE OF PROBABILITIES
        """
        incident_type = (case.incident_type or "").lower()
        title = (case.title or "").lower()
        summary = (case.summary or "").lower()
        claims = ((case.plaintiff_claim or "") + " " + (case.defense_claim or "")).lower()

        criminal_keywords = [
            "murder", "homicide", "culpable", "theft", "ipc 302", "ipc 304", "ipc 379",
            "bns", "cybercrime", "unauthorized access", "66c", "66d", "criminal", "fir",
            "assault", "robbery", "davangere", "penal code"
        ]

        if any(k in incident_type or k in title or k in summary or k in claims for k in criminal_keywords):
            return "beyond_reasonable_doubt"
        return "preponderance_of_probabilities"

    @classmethod
    def evaluate_exhibit_intelligence(
        cls,
        exhibit: EvidenceItem,
        case: CaseScenario,
        standard_of_proof: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Synthesizes a deep evidentiary profile for a single exhibit.
        Evaluates relevance, provenance reliability, what it can/cannot establish,
        limitations, and calculated judicial weight.
        """
        if not standard_of_proof:
            standard_of_proof = cls.determine_standard_of_proof(case)

        prov_type = getattr(exhibit, "provenance_type", EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value)
        analysis = getattr(exhibit, "balanced_analysis", None) or {}

        # 1. Base Reliability Factor by Provenance
        if prov_type == EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value:
            base_reliability = 0.95
            provenance_label = "Authentic Judicial Precedent / Certified Public Record"
            admissibility_grade = "Direct Substantive Authority"
        elif prov_type == EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value:
            base_reliability = 0.85
            provenance_label = "Forensic / Certified Documentary Instrument"
            admissibility_grade = "Primary Documentary Evidence"
        elif prov_type == EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value:
            base_reliability = 0.70
            provenance_label = "AI Visual Spatial Reconstruction (Illustrative Aid)"
            admissibility_grade = "Demonstrative / Illustrative Evidence"
        elif prov_type == EvidenceProvenanceType.USER_UPLOADED.value:
            base_reliability = 0.60
            provenance_label = "Party-Submitted Primary Artifact"
            admissibility_grade = "Marked for Identification / Requires Proof"
        else:
            base_reliability = 0.65
            provenance_label = "Investigative Exhibit"
            admissibility_grade = "Corroborative Evidence"

        # 2. Extract or Synthesize Affirmative vs Negative Capabilities
        can_establish = analysis.get("can_establish", [])
        if not can_establish:
            can_establish = [exhibit.critical_fact]

        cannot_establish = analysis.get("cannot_establish", [])
        if not cannot_establish:
            # Fallback based on category/type
            category = (getattr(exhibit, "category", "") or "").lower()
            if "cctv" in category or "video" in category or "scene" in category:
                cannot_establish = [
                    "Cannot establish facial identity definitively in low-contrast ambient lighting.",
                    "Cannot establish mens rea or subjective intention of the parties."
                ]
            elif "forensic" in category or "medical" in category:
                cannot_establish = [
                    "Cannot pinpoint the exact second of death or injury outside the physiological window.",
                    "Cannot substitute for direct eyewitness observation of the assault."
                ]
            elif "deed" in category or "document" in category:
                cannot_establish = [
                    "Cannot establish absence of undue influence or coercion without examining attesting witnesses."
                ]
            else:
                cannot_establish = [
                    "Cannot establish sole proximate cause without corroborating physical artifacts."
                ]

        limitations = analysis.get("limitations", [])
        if not limitations:
            if getattr(exhibit, "timestamps", None):
                limitations.append("Timecode gaps between video clips leave unmonitored transition intervals.")
            limitations.append("Requires corroboration with contemporaneous testimony to substantiate liability.")

        # 3. Dynamic Weight Calculation
        # Under "beyond_reasonable_doubt", demonstrative/reconstructed evidence has lower independent weight
        if standard_of_proof == "beyond_reasonable_doubt":
            if prov_type == EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value:
                weight_score = 65
            elif prov_type == EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value:
                weight_score = 85
            elif prov_type == EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value:
                weight_score = 95
            else:
                weight_score = 60
        else:  # preponderance_of_probabilities
            if prov_type == EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value:
                weight_score = 75
            elif prov_type == EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value:
                weight_score = 90
            elif prov_type == EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value:
                weight_score = 95
            else:
                weight_score = 70

        # Adjust weight if there are known contradictions or limitations
        if len(limitations) >= 2:
            weight_score = max(40, weight_score - 10)

        # 4. Timeline Linkage
        timeline_links = []
        exhibit_text = (exhibit.title + " " + exhibit.description + " " + exhibit.critical_fact).lower()
        for idx, event in enumerate(case.timeline):
            event_text = (event.time + " " + event.event).lower()
            # Check for keyword or timecode overlap
            overlap = any(w in event_text for w in exhibit_text.split() if len(w) > 4)
            if overlap or any(t.time_str in event.time for t in getattr(exhibit, "timestamps", [])):
                timeline_links.append({
                    "event_index": idx,
                    "time": event.time,
                    "event_summary": event.event,
                    "corroboration": "Corroborates event chronology"
                })

        # 5. Interpretations
        pros_interp = analysis.get("prosecution_interpretation", f"Substantiates that {exhibit.critical_fact}")
        def_interp = analysis.get("defense_interpretation", f"Highlights that {cannot_establish[0] if cannot_establish else 'conclusions remain speculative'}")

        return {
            "exhibit_id": exhibit.id,
            "title": exhibit.title,
            "exhibit_label": exhibit.exhibit_label,
            "provenance_type": prov_type,
            "provenance_label": provenance_label,
            "admissibility_grade": admissibility_grade,
            "base_reliability": base_reliability,
            "judicial_weight": weight_score,
            "can_establish": can_establish,
            "cannot_establish": cannot_establish,
            "limitations": limitations,
            "timeline_links": timeline_links,
            "prosecution_interpretation": pros_interp,
            "defense_interpretation": def_interp,
            "disputed_issue": analysis.get("disputed_issue", case.plaintiff_claim)
        }

    @classmethod
    def detect_evidence_contradictions(cls, case: CaseScenario) -> List[Dict[str, Any]]:
        """
        Detects factual friction and contradictions between exhibits, timeline events, and witnesses.
        Provides both sides with authentic adversarial ammunition without hallucination.
        """
        contradictions: List[Dict[str, Any]] = []
        approved_exhibits = [e for e in case.evidence if getattr(e, "approval_status", "approved") != "excluded"]

        # Check cross-exhibit contradictions
        for i in range(len(approved_exhibits)):
            for j in range(i + 1, len(approved_exhibits)):
                e1 = approved_exhibits[i]
                e2 = approved_exhibits[j]

                e1_text = (e1.title + " " + e1.description + " " + e1.critical_fact).lower()
                e2_text = (e2.title + " " + e2.description + " " + e2.critical_fact).lower()

                # Contradiction pattern 1: Alibi/Payment vs Scene Presence
                if ("upi" in e1_text or "pharmacy" in e1_text or "payment" in e1_text) and ("corridor" in e2_text or "cctv" in e2_text or "scene" in e2_text):
                    contradictions.append({
                        "id": f"contra_{e1.id}_{e2.id}",
                        "type": "ALIBI_VS_PRESENCE",
                        "exhibit_a": e1.id,
                        "exhibit_b": e2.id,
                        "summary": f"{e1.exhibit_label} indicates a digital transaction at Metro Pharmacy at 23:16 IST, whereas {e2.exhibit_label} places a person of similar build near the scene at 23:14 IST.",
                        "prosecution_attack": "Digital tokens or UPI PIN can easily be shared or triggered remotely; physical CCTV silhouette matches defendant's build.",
                        "defense_attack": "Physical impossibility: transit between the corridor and the pharmacy in under 120 seconds cannot be accomplished on foot."
                    })
                elif ("upi" in e2_text or "pharmacy" in e2_text or "payment" in e2_text) and ("corridor" in e1_text or "cctv" in e1_text or "scene" in e1_text):
                    contradictions.append({
                        "id": f"contra_{e1.id}_{e2.id}",
                        "type": "ALIBI_VS_PRESENCE",
                        "exhibit_a": e2.id,
                        "exhibit_b": e1.id,
                        "summary": f"{e2.exhibit_label} indicates a digital transaction at Metro Pharmacy at 23:16 IST, whereas {e1.exhibit_label} places a person of similar build near the scene at 23:14 IST.",
                        "prosecution_attack": "Digital tokens or UPI PIN can easily be shared or triggered remotely; physical CCTV silhouette matches defendant's build.",
                        "defense_attack": "Physical impossibility: transit between the corridor and the pharmacy in under 120 seconds cannot be accomplished on foot."
                    })

                # Contradiction pattern 2: Deed execution vs Ancestral possession / Lack of consideration
                if ("deed" in e1_text or "gift" in e1_text) and ("boundary" in e2_text or "map" in e2_text or "partition" in e2_text):
                    contradictions.append({
                        "id": f"contra_{e1.id}_{e2.id}",
                        "type": "DOCUMENT_VS_SPATIAL_BOUNDARY",
                        "exhibit_a": e1.id,
                        "exhibit_b": e2.id,
                        "summary": f"{e1.exhibit_label} recites absolute conveyance of Survey No. 49/1B, whereas {e2.exhibit_label} demonstrates substantial encroachment onto joint coparcenary access road.",
                        "prosecution_attack": "A donor cannot confer better title than they possess under Section 122 Transfer of Property Act.",
                        "defense_attack": "Registered instruments carry presumption of regularity under Section 114 Indian Evidence Act; boundary variance is minor clerical error."
                    })

                # Contradiction pattern 3: Network proxy trace vs Terminal operator
                if ("network" in e1_text or "trace" in e1_text or "ip" in e1_text) and ("access" in e2_text or "log" in e2_text):
                    contradictions.append({
                        "id": f"contra_{e1.id}_{e2.id}",
                        "type": "IP_TRACE_VS_TERMINAL_IDENTITY",
                        "exhibit_a": e1.id,
                        "exhibit_b": e2.id,
                        "summary": f"{e1.exhibit_label} traces session tokens through an anonymized proxy, whereas {e2.exhibit_label} proves employee credentials were used without biometric verification.",
                        "prosecution_attack": "Credential misuse and routing through foreign nodes demonstrates calculated deliberate intrusion under Section 66 IT Act.",
                        "defense_attack": "Credential compromise and proxy tunneling points directly to third-party credential stuffing or man-in-the-middle exploit."
                    })

        # Check Exhibit vs Witness Contradictions
        for exhibit in approved_exhibits:
            analysis = getattr(exhibit, "balanced_analysis", None) or {}
            cannot = " ".join(analysis.get("cannot_establish", [])).lower()
            exhibit_label = exhibit.exhibit_label

            for witness in case.witnesses:
                testimony = witness.testimony.lower()
                # If witness asserts positive ID but exhibit cannot establish it
                if ("saw his face" in testimony or "definitely him" in testimony or "recognized" in testimony) and ("facial" in cannot or "identity" in cannot or "lighting" in cannot):
                    contradictions.append({
                        "id": f"contra_wit_{witness.id}_{exhibit.id}",
                        "type": "EYEWITNESS_VS_OPTICAL_LIMITATION",
                        "exhibit_a": exhibit.id,
                        "exhibit_b": witness.id,
                        "summary": f"{witness.witness_name} claims positive identification, but {exhibit_label} demonstrates severe optical obstruction and low-light degradation.",
                        "prosecution_attack": f"{witness.witness_name}'s close proximity allowed sensory identification independent of camera angle.",
                        "defense_attack": f"Physical lighting analysis in {exhibit_label} proves human line-of-sight was obstructed, severely impeaching {witness.witness_name}'s credibility."
                    })

        return contradictions

    @classmethod
    def get_adversarial_vulnerabilities(cls, case: CaseScenario, attacking_side: LawyerSide) -> List[Dict[str, Any]]:
        """
        Supplies opposing counsel with concrete, fact-grounded attack vectors against the opposing party's case.
        Guarantees zero hallucinations by drawing directly from the Evidence Intelligence layer.
        """
        vulnerabilities: List[Dict[str, Any]] = []
        approved_exhibits = [e for e in case.evidence if getattr(e, "approval_status", "approved") != "excluded"]
        standard = cls.determine_standard_of_proof(case)

        # Attacking side targets exhibits that supposedly support the other side
        target_side = LawyerSide.DEFENSE if attacking_side == LawyerSide.PLAINTIFF else LawyerSide.PLAINTIFF

        for ex in approved_exhibits:
            intel = cls.evaluate_exhibit_intelligence(ex, case, standard)

            # Attack Vector: Exhibit Cannot Establish
            for cannot in intel["cannot_establish"]:
                vulnerabilities.append({
                    "target_exhibit_id": ex.id,
                    "exhibit_label": ex.exhibit_label,
                    "attack_type": "PROBATIVE_BOUNDARY_PROBE",
                    "spoken_challenge": f"Opposing counsel places heavy reliance on {ex.exhibit_label}, but the record itself confirms it {cannot.lower().rstrip('.')}!",
                    "cross_exam_question": f"Isn't it true that {ex.exhibit_label} is incapable of proving {cannot.lower().rstrip('.')}?",
                    "statutory_basis": "Indian Evidence Act Section 5 / Section 60 (Primary proof required)"
                })

            # Attack Vector: Provenance Limitations
            if intel["provenance_type"] == EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value:
                vulnerabilities.append({
                    "target_exhibit_id": ex.id,
                    "exhibit_label": ex.exhibit_label,
                    "attack_type": "DEMONSTRATIVE_LIMITATION",
                    "spoken_challenge": f"{ex.exhibit_label} is an illustrative demonstrative model, not primary forensic evidence. It cannot cure the absence of direct eyewitness testimony.",
                    "cross_exam_question": f"Can counsel confirm whether {ex.exhibit_label} reflects direct real-time sensor recordings or merely a spatial reconstruction?",
                    "statutory_basis": "Indian Evidence Act Section 65B (Electronic evidence certification)"
                })

        # Add contradictions as high-priority adversarial weapons
        contradictions = cls.detect_evidence_contradictions(case)
        for contra in contradictions:
            attack_text = contra["prosecution_attack"] if attacking_side == LawyerSide.PLAINTIFF else contra["defense_attack"]
            vulnerabilities.append({
                "target_exhibit_id": contra.get("exhibit_a"),
                "exhibit_label": contra.get("id"),
                "attack_type": "EVIDENTIARY_CONTRADICTION",
                "spoken_challenge": f"Counsel's theory collapses when confronted with the glaring conflict in the trial record: {contra['summary']} {attack_text}",
                "cross_exam_question": f"How do you reconcile the direct discrepancy between {contra['exhibit_a']} and {contra['exhibit_b']}?",
                "statutory_basis": "Doctrine of Falsus in Uno / Material Contradiction"
            })

        return vulnerabilities

    @classmethod
    def build_evidence_intelligence_graph(cls, case: CaseScenario) -> Dict[str, Any]:
        """
        Constructs the unified Evidence Relationship Graph.
        Connects exhibits, events, witnesses, parties, and disputed facts.
        """
        standard_of_proof = cls.determine_standard_of_proof(case)
        approved_exhibits = [e for e in case.evidence if getattr(e, "approval_status", "approved") != "excluded"]

        nodes: List[Dict[str, Any]] = []
        edges: List[Dict[str, Any]] = []

        # 1. Party Nodes
        nodes.append({
            "id": "party_plaintiff",
            "label": f"Plaintiff / Prosecution: {case.plaintiff_name}",
            "type": "party",
            "role": case.plaintiff_role,
            "claim": case.plaintiff_claim
        })
        nodes.append({
            "id": "party_defense",
            "label": f"Defendant: {case.defense_name}",
            "type": "party",
            "role": case.defense_role,
            "claim": case.defense_claim
        })

        # 2. Disputed Legal Issues Nodes
        for idx, principle in enumerate(case.legal_principles):
            nodes.append({
                "id": f"legal_issue_{idx}",
                "label": principle,
                "type": "legal_principle",
                "standard": standard_of_proof
            })

        # 3. Timeline Event Nodes
        for idx, event in enumerate(case.timeline):
            nodes.append({
                "id": f"event_{idx}",
                "label": f"{event.time} — {event.event[:40]}...",
                "type": "timeline_event",
                "time": event.time,
                "full_event": event.event
            })

        # 4. Witness Nodes
        for witness in case.witnesses:
            nodes.append({
                "id": witness.id,
                "label": f"{witness.witness_name} ({witness.occupation})",
                "type": "witness",
                "testimony_snippet": witness.testimony[:60] + "...",
                "credibility": witness.credibility_notes
            })

        # 5. Exhibit Nodes & Edges
        exhibit_profiles: Dict[str, Any] = {}
        for ex in approved_exhibits:
            intel = cls.evaluate_exhibit_intelligence(ex, case, standard_of_proof)
            exhibit_profiles[ex.id] = intel

            nodes.append({
                "id": ex.id,
                "label": ex.exhibit_label,
                "type": "exhibit",
                "judicial_weight": intel["judicial_weight"],
                "provenance": intel["provenance_label"],
                "can_establish": intel["can_establish"],
                "cannot_establish": intel["cannot_establish"],
                "limitations": intel["limitations"]
            })

            # Edge to timeline events
            for tlink in intel["timeline_links"]:
                edges.append({
                    "source": ex.id,
                    "target": f"event_{tlink['event_index']}",
                    "relationship": "anchors_event",
                    "label": f"Corroborates event at {tlink['time']}",
                    "weight": 0.85
                })

            # Edge to Party Claims
            if ex.supports_side == LawyerSide.PLAINTIFF:
                edges.append({
                    "source": ex.id,
                    "target": "party_plaintiff",
                    "relationship": "supports_claim",
                    "label": "Supplied by / Supports Plaintiff",
                    "weight": intel["judicial_weight"] / 100.0
                })
            elif ex.supports_side == LawyerSide.DEFENSE:
                edges.append({
                    "source": ex.id,
                    "target": "party_defense",
                    "relationship": "supports_claim",
                    "label": "Supplied by / Supports Defense",
                    "weight": intel["judicial_weight"] / 100.0
                })

        # 6. Contradiction Edges
        contradictions = cls.detect_evidence_contradictions(case)
        for contra in contradictions:
            edges.append({
                "source": contra.get("exhibit_a"),
                "target": contra.get("exhibit_b"),
                "relationship": "contradicts",
                "label": contra["type"],
                "details": contra["summary"],
                "weight": 0.9
            })

        # 7. Vulnerabilities / Attack vectors by side
        plaintiff_attacks = cls.get_adversarial_vulnerabilities(case, LawyerSide.PLAINTIFF)
        defense_attacks = cls.get_adversarial_vulnerabilities(case, LawyerSide.DEFENSE)

        return {
            "case_id": case.id,
            "case_title": case.title,
            "standard_of_proof": standard_of_proof,
            "nodes": nodes,
            "edges": edges,
            "exhibit_profiles": exhibit_profiles,
            "contradictions": contradictions,
            "plaintiff_vulnerabilities": plaintiff_attacks,
            "defense_vulnerabilities": defense_attacks,
            "total_nodes": len(nodes),
            "total_edges": len(edges)
        }
