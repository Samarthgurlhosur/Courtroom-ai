import os
import pytest
from datetime import datetime
from app.models.case import (
    CaseScenario, LawyerSide, DifficultyLevel, EvidenceItem,
    EvidenceType, EvidenceStatus, TimestampNote, WitnessStatement, TimelineEvent
)
from app.models.trial import TrialPhase, SpeakerType, CourtroomActionType, DialogueEntry
from app.models.session import CourtroomSession
from app.models.evidence import EvidenceProvenanceType
from app.engine.evidence_intelligence import EvidenceIntelligenceEngine
from app.engine.judicial_engine import UniversalJudicialEngine
from app.engine.scoring import ScoringEngine
from app.engine.judgment_document import JudgmentDocumentGenerator
from app.engine.completion_registry import CompletionRegistry
from app.ai.provider import MockAIProvider

# --- Test Fixtures for 5 Scenarios ---

def create_davangere_murder_case() -> CaseScenario:
    """Scenario 1: Davangere Murder (Criminal - Fictional)"""
    return CaseScenario(
        id="case_davangere_001",
        case_number="SC-DAV-2026-904",
        title="State of Karnataka v. R. Manjunath",
        subtitle="The Davangere Mill Murder",
        summary="Prosecution alleges the accused entered the mill corridor and committed homicide under IPC Section 302.",
        incident_type="criminal_homicide",
        weather="Heavy Monsoon Rain",
        location="Davangere, Karnataka",
        plaintiff_name="State of Karnataka (Public Prosecutor)",
        plaintiff_role="Prosecution",
        plaintiff_claim="Accused was present at the scene at 23:14 IST and assaulted the deceased with a blunt instrument.",
        defense_name="R. Manjunath",
        defense_role="Accused",
        defense_claim="Accused was 3 km away purchasing supplies at Metro Pharmacy at 23:16 IST; CCTV is an unidentifiable silhouette.",
        legal_principles=[
            "Section 300 & 302 IPC / Section 103 BNS (Culpable Homicide / Murder)",
            "Section 11 Indian Evidence Act (Plea of Alibi)",
            "Section 65B Indian Evidence Act (Admissibility of Electronic Records)"
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Corridor Surveillance Visual",
                exhibit_label="Exhibit A — Mill Corridor Visual",
                evidence_type=EvidenceType.VIDEO,
                category="cctv_video",
                description="Low-contrast monochrome surveillance footage of mill rear corridor.",
                critical_fact="Subject of similar height and build traversed the corridor at 23:14:02 IST.",
                supports_side=LawyerSide.PLAINTIFF,
                provenance_type=EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value,
                balanced_analysis={
                    "depicts": "Perimeter corridor visual at 23:14 IST.",
                    "related_event": "Corridor transit proximate to murder time.",
                    "disputed_issue": "Identity and presence of accused at the scene.",
                    "can_establish": ["A person of matching height and build traversed the corridor at 23:14 IST."],
                    "cannot_establish": ["Facial identity cannot be established due to low ambient lighting.", "Weapon possession cannot be resolved."],
                    "limitations": ["Shadow artifacts and low framerate (8 fps).", "Corroboration required."],
                    "prosecution_interpretation": "Places accused directly at scene seconds prior to assault.",
                    "defense_interpretation": "Generic silhouette; fails to establish identity beyond reasonable doubt."
                }
            ),
            EvidenceItem(
                id="EXHIBIT_B",
                title="Metro Pharmacy UPI Payment Log",
                exhibit_label="Exhibit B — Digital Payment Record",
                evidence_type=EvidenceType.AI_DOCUMENT,
                category="digital_record",
                description="Bank-certified electronic transaction for water and medicine at 23:16:04 IST.",
                critical_fact="Two-factor authenticated payment logged at Metro Pharmacy counter at 23:16:04 IST.",
                supports_side=LawyerSide.DEFENSE,
                provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
                balanced_analysis={
                    "depicts": "NPCI digital banking transaction timestamp.",
                    "related_event": "Defendant alibi purchase at 23:16 IST.",
                    "disputed_issue": "Impossibility of transit between scene and pharmacy.",
                    "can_establish": ["Defendant's UPI credential executed transaction at 23:16:04 IST."],
                    "cannot_establish": ["Cannot verify whether defendant personally held device or handed phone to third party."],
                    "limitations": ["Store CCTV was overwritten."],
                    "prosecution_interpretation": "Device could have been operated by an associate.",
                    "defense_interpretation": "Physical impossibility to travel 3 km through Davangere rain in 2 minutes."
                }
            )
        ],
        witnesses=[
            WitnessStatement(
                id="WIT_01",
                witness_name="Girish (Night Guard)",
                occupation="Security Guard",
                testimony="I saw someone in a dark rain jacket run past the mill gate around 23:15 IST.",
                credibility_notes="Observation made through heavy rainfall without floodlights."
            )
        ],
        timeline=[
            TimelineEvent(time="23:10 IST", event="Deceased entered the mill office."),
            TimelineEvent(time="23:14 IST", event="Individual traverses rear corridor."),
            TimelineEvent(time="23:16 IST", event="Transaction logged at Metro Pharmacy counter.")
        ],
        thumbnail_color="#1E3A8A",
        hidden_ground_truth={
            "primary_at_fault": "R. Manjunath",
            "reasoning": "Forensic telemetry and corridor geometry corroborate proximity, but reasonable doubt persists regarding second party involvement."
        }
    )

def create_road_accident_case() -> CaseScenario:
    """Scenario 2: Road Accident (Civil/Tort - Predefined)"""
    return CaseScenario(
        id="case_accident_002",
        case_number="MACT-BLR-2026-412",
        title="P. Sharma v. QuickCab Logistics",
        subtitle="MG Road Intersection Collision",
        summary="Civil tort action claiming damages for vehicular collision at controlled signal.",
        incident_type="motor_accident_claim",
        weather="Clear Daylight",
        location="Bengaluru, Karnataka",
        plaintiff_name="P. Sharma",
        plaintiff_role="Claimant",
        plaintiff_claim="Commercial taxi entered intersection on red signal causing severe impact.",
        defense_name="QuickCab Logistics",
        defense_role="Respondent / Insurer",
        defense_claim="Taxi entered legally on amber signal when sudden braking would have caused pileup.",
        legal_principles=[
            "Section 166 Motor Vehicles Act 1988 (Compensation for motor accident)",
            "Doctrine of Contributory Negligence",
            "Rule of Last Clear Chance"
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Traffic Signal Cam",
                exhibit_label="Exhibit A — Intersection Signal Camera",
                evidence_type=EvidenceType.VIDEO,
                category="cctv_video",
                description="Traffic surveillance recording vehicle entry times.",
                critical_fact="Taxi nose entered boundary 0.4 seconds after signal cycle changed to amber.",
                supports_side=LawyerSide.PLAINTIFF,
                provenance_type=EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value,
                balanced_analysis={
                    "depicts": "Vehicle trajectories at junction boundary.",
                    "related_event": "Impact sequence at 14:02 IST.",
                    "disputed_issue": "Signal phase upon crossing stopline.",
                    "can_establish": ["Taxi crossed stopline during amber cycle."],
                    "cannot_establish": ["Braking latency or coefficient of road friction."],
                    "limitations": ["Single viewpoint perspective."],
                    "prosecution_interpretation": "Demonstrates failure to exercise caution.",
                    "defense_interpretation": "Confirms lawful amber clearance pursuant to traffic rules."
                }
            )
        ],
        witnesses=[],
        timeline=[
            TimelineEvent(time="14:02:10", event="Signal shifts to amber."),
            TimelineEvent(time="14:02:11", event="Taxi enters intersection."),
            TimelineEvent(time="14:02:13", event="Side impact occurs.")
        ],
        thumbnail_color="#047857",
        hidden_ground_truth={
            "primary_at_fault": "QuickCab Logistics",
            "reasoning": "Commercial vehicle failed duty of reasonable speed approaching intersection."
        }
    )

def create_property_dispute_case() -> CaseScenario:
    """Scenario 3: Civil Property Dispute (Civil - Fictional)"""
    return CaseScenario(
        id="case_property_003",
        case_number="OS-MYS-2026-108",
        title="K. Suresh v. M. Ramesh",
        subtitle="Mandya Ancestral Partition & Gift Deed",
        summary="Civil suit challenging validity of registered gift deed of agricultural land.",
        incident_type="civil_property_partition",
        weather="N/A",
        location="Mandya, Karnataka",
        plaintiff_name="K. Suresh",
        plaintiff_role="Plaintiff / Coparcener",
        plaintiff_claim="Contested 3-acre parcel is ancestral coparcenary land and donor had no alienable right.",
        defense_name="M. Ramesh",
        defense_role="Defendant / Donee",
        defense_claim="Property was self-acquired property gifted validly under Section 122 Transfer of Property Act.",
        legal_principles=[
            "Sections 122 & 123 Transfer of Property Act (Requisites of Gift Deed)",
            "Section 6 Hindu Succession Act (Coparcenary Rights)",
            "Section 114 Indian Evidence Act (Presumption of regularity)"
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Registered Gift Deed Extract",
                exhibit_label="Exhibit A — Registered Gift Deed",
                evidence_type=EvidenceType.AI_DOCUMENT,
                category="deed_document",
                description="Certified copy of registered conveyance executed on 14 June 2021.",
                critical_fact="Registered instrument contains signatures of two attesting witnesses but no title flow recital.",
                supports_side=LawyerSide.DEFENSE,
                provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
                balanced_analysis={
                    "depicts": "Registered conveyance of Survey No. 49/1B.",
                    "related_event": "Registration before Sub-Registrar.",
                    "disputed_issue": "Self-acquired vs ancestral character of property.",
                    "can_establish": ["Formal execution and registration of instrument."],
                    "cannot_establish": ["Title flow proving property was self-acquired."],
                    "limitations": ["Attesting witnesses have not been deposed."],
                    "prosecution_interpretation": "Void ab initio as donor lacked unilateral alienable title.",
                    "defense_interpretation": "Valid registered gift carrying statutory presumption."
                }
            )
        ],
        witnesses=[],
        timeline=[],
        thumbnail_color="#B45309",
        hidden_ground_truth={
            "primary_at_fault": "M. Ramesh",
            "reasoning": "Ancestral coparcenary nature remained undisputed on revenue records."
        }
    )

def create_cybercrime_case() -> CaseScenario:
    """Scenario 4: Cybercrime / Unauthorized Access (Criminal/IT Act - Fictional)"""
    return CaseScenario(
        id="case_cyber_004",
        case_number="CC-CYBER-2026-55",
        title="State of Maharashtra v. Aniket Deshmukh",
        subtitle="The Core Banking Gateway Breach",
        summary="Prosecution under Sections 66, 66C and 66D IT Act for unauthorized database penetration.",
        incident_type="cybercrime_intrusion",
        weather="N/A",
        location="Mumbai, Maharashtra",
        plaintiff_name="State (Cyber Crime Police)",
        plaintiff_role="Prosecution",
        plaintiff_claim="Defendant executed automated SQL injection scripts using administrator access token.",
        defense_name="Aniket Deshmukh",
        defense_role="Accused",
        defense_claim="Session token was compromised in earlier phishing campaign; defendant did not initiate packets.",
        legal_principles=[
            "Section 43 & 66 Information Technology Act (Hacking & Data Theft)",
            "Section 65B Indian Evidence Act (Mandatory Certificate for Electronic Evidence)",
            "State of Karnataka v. Selvi (Chain of Custody for Digital Forensic Logs)"
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Network Ingress Trace Diagram",
                exhibit_label="Exhibit A — Network Trace Diagram",
                evidence_type=EvidenceType.DIAGRAM,
                category="network_trace_diagram",
                description="Technical routing topology mapping origin IP through VPN exit node.",
                critical_fact="Packets originated from subnet associated with defendant's residential broadband.",
                supports_side=LawyerSide.PLAINTIFF,
                provenance_type=EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value,
                balanced_analysis={
                    "depicts": "Routing hops and VPN exit nodes.",
                    "related_event": "Packet burst at 02:14 UTC.",
                    "disputed_issue": "Origin of attack traffic.",
                    "can_establish": ["Packets were routed via defendant's residential IP block."],
                    "cannot_establish": ["Identity of physical user behind terminal.", "Absence of malware or botnet proxy on router."],
                    "limitations": ["Router logs were wiped after router restart."],
                    "prosecution_interpretation": "Direct electronic link to defendant's terminal.",
                    "defense_interpretation": "Open residential WiFi vulnerability / DNS spoofing."
                }
            )
        ],
        witnesses=[],
        timeline=[],
        thumbnail_color="#6D28D9",
        hidden_ground_truth={
            "primary_at_fault": "Aniket Deshmukh",
            "reasoning": "Broadband router logs corroborate deliberate session initiation."
        }
    )

def create_rag_real_court_case() -> CaseScenario:
    """Scenario 5: Real Indian Court Judgment (RAG Case)"""
    return CaseScenario(
        id="case_rag_005",
        case_number="AIR-2017-SC-4609",
        title="Shayara Bano v. Union of India",
        subtitle="Constitution Bench Judgment on Talaq-e-Biddat",
        summary="Supreme Court of India landmark judgment declaring Triple Talaq unconstitutional.",
        incident_type="constitutional_adjudication",
        weather="N/A",
        location="Supreme Court of India, New Delhi",
        plaintiff_name="Shayara Bano",
        plaintiff_role="Petitioner",
        plaintiff_claim="Instant arbitrary divorce violates fundamental rights under Articles 14, 15 and 21.",
        defense_name="Union of India / All India Muslim Personal Law Board",
        defense_role="Respondent",
        defense_claim="Personal laws are protected under Article 25 and cannot be judicially reviewed.",
        legal_principles=[
            "Article 14 Constitution of India (Manifest Arbitrariness Test)",
            "Article 25 Constitution of India (Freedom of Religion)",
            "Section 2 Dissolution of Muslim Marriages Act"
        ],
        evidence=[
            EvidenceItem(
                id="EXHIBIT_A",
                title="Supreme Court Judgment Extract (2017) 9 SCC 1",
                exhibit_label="Exhibit A — SC Landmark Judgment",
                evidence_type=EvidenceType.AI_DOCUMENT,
                category="authentic_court_record",
                description="Authentic certified extract of binding Constitution Bench decision.",
                critical_fact="Held by 3:2 majority that talaq-e-biddat is manifestly arbitrary and violative of Article 14.",
                supports_side=LawyerSide.PLAINTIFF,
                provenance_type=EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value,
                source_url="https://indiankanoon.org/doc/1188494/",
                balanced_analysis={
                    "depicts": "Majority ratio decidendi of Constitution Bench.",
                    "related_event": "Pronouncement of judgment on 22 August 2017.",
                    "disputed_issue": "Constitutional validity of instant triple divorce.",
                    "can_establish": ["Binding legal precedent that talaq-e-biddat lacks legal force."],
                    "cannot_establish": ["Cannot resolve retrospective property distribution without separate trial."],
                    "limitations": ["Operates prospectively regarding statutory penal provisions."],
                    "prosecution_interpretation": "Settles constitutional invalidity conclusively.",
                    "defense_interpretation": "Dissenting minority observed matters of faith remain personal."
                }
            )
        ],
        witnesses=[],
        timeline=[],
        thumbnail_color="#DC2626",
        hidden_ground_truth={
            "primary_at_fault": "All India Muslim Personal Law Board",
            "reasoning": "Supreme Court majority declared the practice unconstitutional under Article 14."
        }
    )

# --- Test Cases ---

def test_evidence_intelligence_graph_construction():
    """Verify Phase 1: Construction of unified Evidence Relationship Graph."""
    case = create_davangere_murder_case()
    graph = EvidenceIntelligenceEngine.build_evidence_intelligence_graph(case)

    assert graph["case_id"] == "case_davangere_001"
    assert graph["standard_of_proof"] == "beyond_reasonable_doubt"
    assert graph["total_nodes"] >= 5
    assert graph["total_edges"] >= 2
    assert len(graph["exhibit_profiles"]) == 2

    # Check node types
    node_types = set(n["type"] for n in graph["nodes"])
    assert "party" in node_types
    assert "exhibit" in node_types
    assert "timeline_event" in node_types
    assert "witness" in node_types
    assert "legal_principle" in node_types

    # Check contradiction detection
    contras = graph["contradictions"]
    assert len(contras) >= 1
    assert contras[0]["type"] == "ALIBI_VS_PRESENCE"
    assert "Metro Pharmacy" in contras[0]["summary"]

def test_burden_of_proof_standard_differentiation():
    """Verify Phase 1 & 4: Correct standard of proof for criminal vs civil cases."""
    murder_case = create_davangere_murder_case()
    cyber_case = create_cybercrime_case()
    accident_case = create_road_accident_case()
    property_case = create_property_dispute_case()
    rag_case = create_rag_real_court_case()

    assert EvidenceIntelligenceEngine.determine_standard_of_proof(murder_case) == "beyond_reasonable_doubt"
    assert EvidenceIntelligenceEngine.determine_standard_of_proof(cyber_case) == "beyond_reasonable_doubt"
    assert EvidenceIntelligenceEngine.determine_standard_of_proof(accident_case) == "preponderance_of_probabilities"
    assert EvidenceIntelligenceEngine.determine_standard_of_proof(property_case) == "preponderance_of_probabilities"
    assert EvidenceIntelligenceEngine.determine_standard_of_proof(rag_case) == "preponderance_of_probabilities"

def test_exhibit_intelligence_and_probative_weight():
    """Verify Phase 1: Evaluates what exhibit can and cannot establish with proper weights."""
    case = create_davangere_murder_case()
    ex_a = case.evidence[0] # CCTV
    ex_b = case.evidence[1] # UPI Document

    intel_a = EvidenceIntelligenceEngine.evaluate_exhibit_intelligence(ex_a, case)
    assert intel_a["provenance_type"] == EvidenceProvenanceType.AI_VISUAL_RECONSTRUCTION.value
    assert len(intel_a["can_establish"]) >= 1
    assert len(intel_a["cannot_establish"]) >= 1
    assert "facial" in intel_a["cannot_establish"][0].lower() or "identity" in intel_a["cannot_establish"][0].lower()
    # Visual reconstruction has lower weight under criminal standard
    assert intel_a["judicial_weight"] < 90

    intel_b = EvidenceIntelligenceEngine.evaluate_exhibit_intelligence(ex_b, case)
    assert intel_b["provenance_type"] == EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value
    assert intel_b["judicial_weight"] >= 75

def test_adversarial_vulnerabilities_and_ai_lawyer():
    """Verify Phase 3: Opposing counsel reasoning uses real vulnerabilities without hallucinating."""
    case = create_davangere_murder_case()
    defense_attacks = EvidenceIntelligenceEngine.get_adversarial_vulnerabilities(case, LawyerSide.DEFENSE)

    assert len(defense_attacks) >= 1
    # Check that defense attack targets Exhibit A's facial limitation
    challenges = [a["spoken_challenge"] for a in defense_attacks]
    assert any("EXHIBIT_A" in c or "facial" in c or "cannot" in c for c in challenges)

    # Test Mock AI Lawyer responses dynamically use the vulnerability
    ai_provider = MockAIProvider()
    resp = ai_provider.generate_lawyer_argument(
        case=case,
        ai_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        player_latest_text="I submit Exhibit A which proves the defendant was the killer at the mill.",
        dialogue_history=[]
    )
    assert resp.spoken_argument is not None
    assert len(resp.spoken_argument) > 10
    assert resp.cited_exhibit_id == "EXHIBIT_A"

def test_live_courtroom_evidence_review_and_overreach():
    """Verify Phase 2: Live courtroom exhibit admission and judicial evaluation."""
    case = create_davangere_murder_case()
    session = CourtroomSession(
        session_id="sess_test_123",
        case_id=case.id,
        player_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.EVIDENCE_PRESENTATION,
        created_at=datetime.utcnow().isoformat()
    )
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    # Player presents Exhibit A claiming it proves identity
    res, entries = UniversalJudicialEngine.evaluate_presented_evidence(
        case=case,
        session=session,
        exhibit_id="EXHIBIT_A",
        user_explanation="Exhibit A proves the defendant was traversing the corridor and committed the murder."
    )

    assert res.admitted is True
    assert res.status == "accepted"
    # Judge notes spatial reconstruction caveat
    assert "illustrative spatial aid" in res.ruling_text or "trial record" in res.ruling_text
    # Opposing counsel notes weight limitation
    assert "objection on weight" in res.opposing_counsel_challenge.lower()

    # Session dialogue history was updated
    speakers = [e.speaker for e in entries]
    assert SpeakerType.PLAYER in speakers
    assert SpeakerType.AI_LAWYER in speakers
    assert SpeakerType.JUDGE in speakers

def test_judicial_reasoning_and_comprehensive_verdict():
    """Verify Phase 4: Structured final verdict with PDF generation and legal synthesis."""
    case = create_davangere_murder_case()
    session = CourtroomSession(
        session_id="sess_verdict_test",
        case_id=case.id,
        player_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.CLOSING_STATEMENTS,
        created_at=datetime.utcnow().isoformat()
    )
    UniversalJudicialEngine.initialize_session_evidence(case, session)

    # Add mock dialogue entries
    session.dialogue_history.append(DialogueEntry(
        id="ent_1",
        phase=TrialPhase.EVIDENCE_PRESENTATION,
        speaker=SpeakerType.PLAYER,
        text="Exhibit A clearly proves corridor presence because the timestamp aligns with the incident.",
        cited_exhibit_id="EXHIBIT_A",
        action_type=CourtroomActionType.EVIDENCE_PRESENTATION,
        created_at=datetime.utcnow().isoformat()
    ))
    session.dialogue_history.append(DialogueEntry(
        id="ent_2",
        phase=TrialPhase.COUNTERARGUMENTS,
        speaker=SpeakerType.PLAYER,
        text="Therefore, the alibi in Exhibit B is uncorroborated by physical eyewitnesses.",
        action_type=CourtroomActionType.ARGUMENT,
        created_at=datetime.utcnow().isoformat()
    ))

    verdict = UniversalJudicialEngine.render_universal_final_verdict(case, session)

    assert verdict is not None
    assert verdict.winning_side in ["player", "ai_lawyer", "inconclusive"]
    assert verdict.standard_of_proof == "beyond_reasonable_doubt"
    assert len(verdict.adjudicated_issues) >= 1
    assert len(verdict.evaluated_evidence) >= 1
    assert verdict.xp_earned > 0
    assert "objection_accuracy" in verdict.xp_breakdown
    assert "evidence_presentation" in verdict.xp_breakdown
    assert "verdict_outcome" in verdict.xp_breakdown
    assert verdict.downloadable_judgment_url is not None
    assert verdict.downloadable_judgment_url.endswith(".pdf")

    # Verify session marked finished
    assert session.is_finished is True
    assert session.xp_awarded is True

def test_idempotent_case_completion_and_xp():
    """Verify Phase 5: Guaranteed idempotent completion and transparent XP persistence."""
    case = create_road_accident_case()
    session_id = "sess_idempotent_test"

    # Register first completion
    res1 = CompletionRegistry.register_case_completion(
        session_id=session_id,
        case_id=case.id,
        case_title=case.title,
        player_side="plaintiff",
        difficulty="intermediate",
        winning_side="player",
        player_score=85,
        stars=3,
        xp_earned=280,
        xp_breakdown={"objection_accuracy": 25, "evidence_presentation": 60, "argument_coherence": 50, "verdict_outcome": 145, "total_xp": 280},
        ruling_summary="Verdict for the Plaintiff",
        downloadable_judgment_url="/uploads/judgments/test.pdf"
    )
    assert res1["is_duplicate"] is False
    total_xp_after_first = res1["total_xp"]

    # Re-register same session (e.g. page refresh or replay attempt)
    res2 = CompletionRegistry.register_case_completion(
        session_id=session_id,
        case_id=case.id,
        case_title=case.title,
        player_side="plaintiff",
        difficulty="intermediate",
        winning_side="player",
        player_score=85,
        stars=3,
        xp_earned=280,
        xp_breakdown={"objection_accuracy": 25, "evidence_presentation": 60, "argument_coherence": 50, "verdict_outcome": 145, "total_xp": 280},
        ruling_summary="Verdict for the Plaintiff",
        downloadable_judgment_url="/uploads/judgments/test.pdf"
    )
    assert res2["is_duplicate"] is True
    # XP was NOT added a second time
    assert res2["total_xp"] == total_xp_after_first

def test_five_scenarios_comprehensive_intelligence():
    """Verify all 5 required case scenarios across both Plaintiff and Defense sides."""
    scenarios = [
        ("Davangere Murder", create_davangere_murder_case(), "beyond_reasonable_doubt"),
        ("Road Accident", create_road_accident_case(), "preponderance_of_probabilities"),
        ("Property Dispute", create_property_dispute_case(), "preponderance_of_probabilities"),
        ("Cybercrime", create_cybercrime_case(), "beyond_reasonable_doubt"),
        ("Real RAG Precedent", create_rag_real_court_case(), "preponderance_of_probabilities"),
    ]

    for name, case, expected_standard in scenarios:
        # Check standard of proof
        std = EvidenceIntelligenceEngine.determine_standard_of_proof(case)
        assert std == expected_standard, f"Failed standard for {name}: got {std}, expected {expected_standard}"

        # Check graph generation
        graph = EvidenceIntelligenceEngine.build_evidence_intelligence_graph(case)
        assert graph["case_title"] == case.title
        assert len(graph["nodes"]) >= 2

        # Check both Plaintiff and Defense side trial verdict rendering
        for side in [LawyerSide.PLAINTIFF, LawyerSide.DEFENSE]:
            session = CourtroomSession(
                session_id=f"sess_{case.id}_{side.value}",
                case_id=case.id,
                player_side=side,
                difficulty=DifficultyLevel.INTERMEDIATE,
                current_phase=TrialPhase.CLOSING_STATEMENTS,
                created_at=datetime.utcnow().isoformat()
            )
            UniversalJudicialEngine.initialize_session_evidence(case, session)
            verdict = UniversalJudicialEngine.render_universal_final_verdict(case, session)
            assert verdict.standard_of_proof == expected_standard
            assert verdict.xp_earned > 0
            assert verdict.winning_side in ["player", "ai_lawyer", "inconclusive"]
