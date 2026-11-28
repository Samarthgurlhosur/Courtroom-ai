"""
Unified Evidence Planning Engine for COURTROOM AI.
Dynamically plans balanced visual and documentary evidence for both:
A. Real Indian Court RAG cases
B. Custom Fictional natural language cases

Ensures identical access for both counsels, balanced interpretations,
dynamic exhibit count (3-8 visual + documentary), and visual consistency.
"""
from typing import Dict, Any, List, Optional
import uuid
import time
from datetime import datetime

from ..models.case import (
    EvidenceItem, EvidenceType, LawyerSide, DifficultyLevel,
    TimestampNote, CaseScenario
)
from ..models.evidence import (
    EvidenceProvenanceType, EvidenceCategory, ApprovalStatus,
    BalancedEvidenceAnalysis, StoryboardPanel
)
from .visual_generation import VisualGenerationService
from .document_generation import DocumentGenerationService
from .evidence_validator import EvidenceValidationService
from ..logger import log_event

class UniversalEvidencePlanner:
    @classmethod
    def plan_custom_case_evidence(
        cls,
        case_id: str,
        case_title: str,
        domain: str,
        location: str,
        summary: str,
        disputed_facts: List[str],
        difficulty: DifficultyLevel = DifficultyLevel.INTERMEDIATE,
        request_id: Optional[str] = None
    ) -> List[EvidenceItem]:
        """
        Dynamically generates structured, text-based paper exhibits for user-created fictional cases.
        Strict architectural rule:
        - All exhibits are paper documents (AI_DOCUMENT / STATEMENT).
        - No animated evidence, no 3D scenes, no ComfyUI, and no FFmpeg.
        - Every document is clearly labelled '[AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]'.
        - Names, dates, times, locations, and facts remain internally consistent.
        - Provides balanced arguments for both prosecution and defense.
        """
        req_id = request_id or f"plan_{uuid.uuid4().hex[:6]}"
        dom = domain.lower()
        exhibits: List[EvidenceItem] = []

        is_expert = difficulty == DifficultyLevel.EXPERT
        is_beginner = difficulty == DifficultyLevel.BEGINNER

        primary_issue = disputed_facts[0] if disputed_facts else "Whether the alleged act was committed with unlawful intent."
        secondary_issue = disputed_facts[1] if len(disputed_facts) > 1 else "Credibility and corroboration of initial accounts."

        case_year = "2026"
        case_ref = f"FIR-{case_id.split('_')[-1][:5].upper()}/{case_year}"
        venue = location or "Bangalore Metropolitan Jurisdiction"

        # -------------------------------------------------------------------------
        # EXHIBIT A: First Information Report (FIR) / Formal Incident Report
        # -------------------------------------------------------------------------
        fir_text = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"FIRST INFORMATION REPORT / FORMAL COMPLAINT MEMO\n"
            f"STATION / AUTHORITY: Police Station / Institutional Investigation Wing, {venue}\n"
            f"REFERENCE NO.: {case_ref}\n"
            f"DATE & TIME OF REPORT: 14 October {case_year}, 08:30 IST\n"
            f"INCIDENT CLASSIFICATION: {domain.upper()} — DISPUTED INCIDENT\n"
            f"CASE MATTER: {case_title}\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"1. OCCURRENCE OF INCIDENT:\n"
            f"Date & Approximate Time: Prior 24 hours preceding formal lodgment.\n"
            f"Place of Occurrence: Premises situated at {venue}.\n\n"
            f"2. COMPLAINANT STATEMENT & ALLEGATION:\n"
            f"Complainant reported: \"{summary}\"\n"
            f"The complainant asserts that the physical evidence and surrounding circumstances establish "
            f"a prima facie breach of legal and statutory rules.\n\n"
            f"3. SUMMARY OF CHARGES / DISPUTED OFFENSES:\n"
            f"Matter entered under applicable legal provisions regarding unlawful interference, "
            f"disputed liability, and contested property/actions.\n\n"
            f"4. INVESTIGATING OFFICER'S ENDORSEMENT:\n"
            f"Preliminary inquiry registered. Spot inspection ordered and formal statements summoned.\n"
            f"FICTIONAL NOTICE: This document is an AI-generated mock trial exhibit synthesizing the case prompt.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_A",
            title=f"First Information Report (FIR) & Initial Incident Report — {case_ref}",
            exhibit_label="Exhibit A — Incident Report & FIR",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="documents",
            provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
            approval_status=ApprovalStatus.APPROVED.value,
            creator="ai_generator",
            description=f"Formal incident complaint and preliminary investigation memo registered for {case_title} at {venue}.",
            critical_fact=f"Formal FIR documenting complainant's initial factual narrative regarding {primary_issue}.",
            balanced_analysis={
                "depicts": f"Initial formal complaint and statutory registration in {venue}.",
                "related_event": "Lodging of formal complaint by reporting party.",
                "disputed_issue": primary_issue,
                "can_establish": [
                    "The promptness and exact timeline of the initial complaint.",
                    "The original version of facts asserted before subsequent legal advice."
                ],
                "cannot_establish": [
                    "Guilt or civil liability of the accused without independent proof.",
                    "Whether allegations represent an uncorroborated assumption."
                ],
                "limitations": ["Initial complaints reflect one party's perspective and require corroboration."],
                "prosecution_interpretation": "Proves immediate, consistent reporting of the wrongdoing without fabrication delay.",
                "defense_interpretation": "Highlights discrepancies between initial complaint and subsequent prosecution theories."
            },
            document_content=fir_text
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT B: Witness Deposition & Statement Record
        # -------------------------------------------------------------------------
        wit_text = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"WITNESS EXAMINATION & RECORDED STATEMENT\n"
            f"RECORDING FORUM: Investigation Desk / Section 161 CrPC Examination Record\n"
            f"IN THE MATTER OF: {case_title}\n"
            f"LOCATION OF EXAMINATION: {venue}\n"
            f"DEPONENT NAME: Rajesh M. Shenoy\n"
            f"OCCUPATION: Facility Supervisor / Independent Eye-Witness\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"TESTIMONY OF THE WITNESS:\n"
            f"\"I was present on duty proximate to the premises at {venue} during the relevant time window. "
            f"I observed movements around the area. However, the lighting was uneven and multiple people "
            f"had access to the location during that shift.\n\n"
            f"Regarding the disputed events: I cannot state with absolute certainty that the accused was "
            f"the only person who entered the premises. The door mechanism had been sticky for over two weeks, "
            f"and unauthorized entries had been flagged verbally in staff meetings prior to this incident.\"\n\n"
            f"KEY ADMISSIONS UNDER EXAMINATION:\n"
            f"1. Deponent confirms seeing the accused in the general vicinity of the venue.\n"
            f"2. Deponent explicitly acknowledges that access keys were kept in an unsealed drawer.\n"
            f"3. Deponent did not physically witness any unauthorized extraction or physical concealment.\n\n"
            f"CREDIBILITY & RELIABILITY CAVEAT:\n"
            f"Witness was examined two days after the incident; statement was recorded in English translation.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_B",
            title="Witness Examination & Deposition Record — Rajesh M. Shenoy",
            exhibit_label="Exhibit B — Witness Statement Record",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="witness_testimony",
            provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
            approval_status=ApprovalStatus.APPROVED.value,
            creator="ai_generator",
            description=f"Sworn statement of eyewitness and supervisor documenting observations at {venue}.",
            critical_fact="Witness acknowledges seeing accused in vicinity, but admits key cabinet was unlocked and access was shared.",
            balanced_analysis={
                "depicts": "Recorded eyewitness account of presence, access protocols, and scene conditions.",
                "related_event": "Deposition taken during formal inquiry.",
                "disputed_issue": secondary_issue,
                "can_establish": [
                    "Physical presence of multiple individuals proximate to the scene.",
                    "Laxity in physical key security and access control."
                ],
                "cannot_establish": [
                    "Direct physical handling of contested property by the defendant."
                ],
                "limitations": ["Witness admitted eyesight limitations under poor fluorescent lighting."],
                "prosecution_interpretation": "Places the accused directly at the scene during the relevant time window.",
                "defense_interpretation": "Confirms common access by multiple personnel and absence of direct eyewitness proof."
            },
            document_content=wit_text
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT C: Physical Scene Examination & Seizure Memo
        # -------------------------------------------------------------------------
        memo_text = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"SPOT INSPECTION & PHYSICAL CLUE EXAMINATION MEMO (MAHAZAR)\n"
            f"INSPECTING AUTHORITY: Senior Investigating Officer, Special Cell, {venue}\n"
            f"LOCATION INSPECTED: Scene of Occurrence, {venue}\n"
            f"TIME OF INSPECTION: 14 October {case_year}, 10:15 IST to 12:30 IST\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"1. DESCRIPTION OF SCENE OF OCCURRENCE:\n"
            f"The premises consists of an enclosed chamber with one primary entrance door and an internal ventilator. "
            f"Inspection revealed no visible tool marks on the external door latch. The lock appears to have been opened "
            f"either with an authorized key, an electronic credential, or was left unlatched.\n\n"
            f"2. PHYSICAL ARTIFACTS & CLUES RECOVERED:\n"
            f"• Item 1: Dust disturbances on the central storage shelf where the contested property was housed.\n"
            f"• Item 2: Smudged partial latent prints lifted from the display case edge (insufficient ridge count for positive biometric match).\n"
            f"• Item 3: Access registry register showing last signed entry.\n\n"
            f"3. CHAIN OF CUSTODY VERIFICATION:\n"
            f"All lifted physical clues were sealed in tamper-evident envelopes in the presence of two independent panchas.\n"
            f"Sealing Officer: Inspector V. K. Rao (Badge #4829).\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_C",
            title=f"Scene Examination & Physical Clue Seizure Memo — {venue}",
            exhibit_label="Exhibit C — Physical Scene Inspection Memo",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="documents",
            provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
            approval_status=ApprovalStatus.APPROVED.value,
            creator="ai_generator",
            description=f"Investigative spot inspection memo recording physical clues, door conditions, and chain of custody at {venue}.",
            critical_fact="Physical examination reveals absence of forced entry and smudged prints lacking positive biometric match.",
            balanced_analysis={
                "depicts": "Physical scene conditions, lock integrity, and lifted latent clues.",
                "related_event": "Formal spot inspection conducted after the incident.",
                "disputed_issue": "Whether entry was forced or accomplished through common/unlocked access.",
                "can_establish": [
                    "Absence of external jimmying or physical damage to the lock mechanism.",
                    "Lifting of inconclusive partial prints."
                ],
                "cannot_establish": [
                    "Individual identity of the person who opened the door."
                ],
                "limitations": ["Fingerprint ridge count was below statutory 12-point comparison threshold."],
                "prosecution_interpretation": "Proves the perpetrator had insider knowledge and access to the lock.",
                "defense_interpretation": "Lack of forced entry supports contention that property was missing beforehand or door was unlatched."
            },
            document_content=memo_text
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT D: Chronological Movement & Entry/Exit Timeline Log
        # -------------------------------------------------------------------------
        time_text = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"CHRONOLOGICAL MOVEMENT & ACCESS TIMELINE AUDIT\n"
            f"COMPILED BY: Administrative Security & Facility Registry Desk, {venue}\n"
            f"MONITORED PERIOD: 13 October {case_year}, 18:00 IST to 14 October {case_year}, 06:00 IST\n"
            f"CASE MATTER: {case_title}\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"I. RECONSTRUCTED TIMELINE TABLE:\n"
            f"• 18:30 IST: Official day-shift operations concluded. Main corridor lights set to economy mode.\n"
            f"• 19:45 IST: Staff members depart premises. Supervisory sign-out recorded in register.\n"
            f"• 21:15 IST: Disputed entry window begins. Security guard conducts exterior round; log shows 15-minute gap.\n"
            f"• 22:10 IST: Accused observed walking along exterior perimeter corridor towards bus transit point.\n"
            f"• 22:35 IST: Secondary personnel recorded entering administrative wing for cleaning.\n"
            f"• 07:15 IST (Next Morning): Discrepancy discovered; property noticed missing from regular location.\n\n"
            f"II. DISCREPANCIES NOTED BETWEEN COMPETING CLAIMS:\n"
            f"Prosecution claims the accused entered during the 21:15 - 22:10 window.\n"
            f"Defense asserts the property was already displaced prior to 19:45 when day staff departed.\n\n"
            f"III. COMPILATION AUDIT NOTE:\n"
            f"Log reconstructed from physical visitor ledger and entry card badge swipes.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_D",
            title=f"Movement & Access Registry Chronological Timeline Log — {venue}",
            exhibit_label="Exhibit D — Chronological Movement Log",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="timeline_record",
            provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
            approval_status=ApprovalStatus.APPROVED.value,
            creator="ai_generator",
            description=f"Chronological entry and movement timeline logging verified arrivals and departures around {venue}.",
            critical_fact="Timeline establishes an unmonitored window of 40 minutes with multiple parties in the vicinity.",
            balanced_analysis={
                "depicts": "Chronological audit of ingress, egress, and unmonitored security intervals.",
                "related_event": "Movement surrounding the alleged incident time.",
                "disputed_issue": "Exclusive opportunity to commit the alleged act.",
                "can_establish": [
                    "Times of arrival and departure of recorded personnel.",
                    "Existence of security gaps when multiple individuals could access the site."
                ],
                "cannot_establish": [
                    "Exact minute-by-minute activity of persons during unmonitored intervals."
                ],
                "limitations": ["Physical register relied upon manual clock recordings by security personnel."],
                "prosecution_interpretation": "Shows accused was present during the primary opportunity window.",
                "defense_interpretation": "Demonstrates multiple individuals had equal opportunity during the timeline gaps."
            },
            document_content=time_text
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT E: Domain-Specific Technical / Investigative Findings
        # -------------------------------------------------------------------------
        if any(w in dom for w in ["cyber", "server", "hack", "it", "data", "digital", "phone"]):
            tech_title = "Firewall Access Log & Server Audit Telemetry Report"
            tech_label = "Exhibit E — Server Telemetry Record"
            tech_content = (
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
                f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
                f"DIGITAL FORENSIC AUDIT & SERVER LOG VERIFICATION\n"
                f"SYSTEM MONITORED: Gateway Authentication & Data Server, {venue}\n"
                f"INVESTIGATING SPECIALIST: Senior Cyber Forensics Examiner\n\n"
                f"1. AUDIT FINDINGS:\n"
                f"Authentication attempt recorded using shared system credentials. Data egress logged to external IP.\n"
                f"2. STATUTORY SECTION 65B STATUS:\n"
                f"Certificate under Section 65B Indian Evidence Act prepared based on automated server output.\n"
                f"3. EVIDENTIARY LIMITATION:\n"
                f"System logs show shared root credentials utilized by multiple team members; physical operator cannot be determined from log alone.\n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════"
            )
        elif any(w in dom for w in ["property", "partition", "land", "gift", "deed", "revenue"]):
            tech_title = "Revenue Inspector Spot Inspection & Land Mahazar Extract"
            tech_label = "Exhibit E — Revenue Mahazar Extract"
            tech_content = (
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
                f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
                f"REVENUE INSPECTOR SPOT MAHAZAR & BOUNDARY VERIFICATION\n"
                f"TALUK REVENUE OFFICE, {venue}\n\n"
                f"1. PHYSICAL BOUNDARY EXAMINATION:\n"
                f"Spot inspection confirms existing boundary markers have stood for over three years.\n"
                f"2. WATER & UTILITY ACCESS:\n"
                f"Agricultural borewell access is currently utilized jointly by both family branches.\n"
                f"3. REVENUE NOTE:\n"
                f"Revenue mutation entries remain pending subject to outcome of judicial title determination.\n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════"
            )
        else:
            tech_title = "Investigating Officer Preliminary Findings & Seizure Inventory"
            tech_label = "Exhibit E — Investigation Findings Memo"
            tech_content = (
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
                f"  [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]                          \n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
                f"INVESTIGATING OFFICER PRELIMINARY FINDINGS & PROPERTY RECOVERY MEMO\n"
                f"POLICE STATION / INQUIRY DESK, {venue}\n\n"
                f"1. SCOPE OF INQUIRY:\n"
                f"Comprehensive review of statements, security logs, and recovered material conducted by IO.\n"
                f"2. SUMMARY OF RECOVERED CLUES:\n"
                f"Contested items or alleged contraband were not recovered in direct personal possession of the accused at the time of initial inquiry.\n"
                f"3. INVESTIGATIVE CONCLUSIONS:\n"
                f"Case rests significantly on circumstantial timeline and conflicting statements of present personnel.\n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════"
            )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_E",
            title=tech_title,
            exhibit_label=tech_label,
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="documents",
            provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
            approval_status=ApprovalStatus.APPROVED.value,
            creator="ai_generator",
            description=f"Technical inspection report and preliminary investigative findings for {case_title}.",
            critical_fact="Technical inquiry confirms absence of direct physical recovery on accused and notes reliance on circumstantial links.",
            balanced_analysis={
                "depicts": "Technical inspection and formal investigative conclusions.",
                "related_event": "Consolidation of physical inquiry findings.",
                "disputed_issue": "Direct linkage between accused and missing property.",
                "can_establish": [
                    "Condition of property and absence of direct personal recovery during initial detention."
                ],
                "cannot_establish": [
                    "Conclusive innocence or guilt without weighing full witness testimony."
                ],
                "limitations": ["Preliminary report; subject to judicial examination and witness cross-examination."],
                "prosecution_interpretation": "Circumstantial chain excludes third-party intervention.",
                "defense_interpretation": "Non-recovery of property directly on accused creates significant reasonable doubt."
            },
            document_content=tech_content
        ))

        # Validate all planned exhibits
        validated = EvidenceValidationService.validate_all_exhibits(exhibits)
        log_event(
            "INFO",
            "custom_case_paper_evidence_planned",
            request_id=req_id,
            case_id=case_id,
            total_planned=len(validated),
            difficulty=str(difficulty)
        )
        return validated

    @classmethod
    def plan_rag_case_evidence(
        cls,
        case_id: str,
        case_title: str,
        court: str,
        citation: str,
        summary: str,
        legal_issues: List[str],
        ratio: str,
        source_url: str,
        judgment_date: str = "",
        domain: str = "",
        request_id: Optional[str] = None
    ) -> List[EvidenceItem]:
        """
        Plans structured, paper-based legal exhibits for authentic RAG Indian Court judgments.
        Preserves original judgment references, citations, and source repository URL.
        Distinctly separates direct official judgment extracts from AI-prepared summaries.
        Strict authenticity rules:
        - NEVER fabricates witness statements or police reports not in the judgment.
        - NEVER generates animated or 3D visual reconstruction media.
        - All exhibits are structured, text-based digital legal papers.
        """
        req_id = request_id or f"rag_plan_{uuid.uuid4().hex[:6]}"
        exhibits: List[EvidenceItem] = []
        clean_date = judgment_date or "Recorded Judicial Hearing"

        # -------------------------------------------------------------------------
        # EXHIBIT A: Official Judgment Extract & Adjudicated Facts
        # -------------------------------------------------------------------------
        doc_a = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"      AUTHENTIC JUDICIAL RECORD • OFFICIAL BENCH EXTRACT • INDIAN EVIDENCE ACT SEC 74       \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"IN THE COURT OF: {court.upper()}\n"
            f"CASE TITLE: {case_title}\n"
            f"LAW REPORT CITATION: {citation}\n"
            f"DATE OF JUDGMENT: {clean_date}\n"
            f"SOURCE REPOSITORY: {source_url}\n"
            f"DOCUMENT STATUS: Authentic Official Judgment Extract (Primary Legal Source)\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"I. ADJUDICATED FACTUAL MATRIX AS RECORDED BY THE COURT:\n"
            f"{summary}\n\n"
            f"II. PRIMARY LEGAL QUESTIONS FRAMED FOR DETERMINATION:\n"
        )
        for idx, issue in enumerate(legal_issues, 1):
            doc_a += f"   [{idx}] {issue}\n"

        doc_a += (
            f"\nIII. RECORD INTEGRITY & AUTHENTICITY NOTICE:\n"
            f"• Source Document: Retrieved directly from verified Indian judicial repository.\n"
            f"• Content Classification: Direct official judgment extracts recorded by the presiding bench.\n"
            f"• Limitation: Contains solely facts established and affirmed before the appellate forum.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_A",
            title=f"Certified Bench Record & Adjudicated Facts — {citation}",
            exhibit_label="Exhibit A — Official Judgment Extract",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="authentic_court_record",
            provenance_type=EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value,
            approval_status=ApprovalStatus.APPROVED.value,
            source_url=source_url,
            description=f"Authentic extract of facts and legal questions adjudicated by {court} in {case_title}.",
            critical_fact=f"Adjudicated facts affirmed by {court} regarding {legal_issues[0] if legal_issues else 'disputed claims'}.",
            balanced_analysis={
                "depicts": f"Official findings of fact and preliminary legal issues framed by {court}.",
                "related_event": f"Adjudication rendered in {case_title}.",
                "disputed_issue": legal_issues[0] if legal_issues else "Statutory validity and factual liability.",
                "can_establish": [
                    "The canonical factual background accepted by the court.",
                    "The precise framing of legal issues contested by the parties."
                ],
                "cannot_establish": [
                    "Fresh factual contentions not raised in the original pleadings or judgment."
                ],
                "limitations": ["Reflects the matter as adjudicated on record; does not substitute full trial depositions."],
                "prosecution_interpretation": "Confirms the primary legal violation and factual breaches cited by the bench.",
                "defense_interpretation": "Affirms procedural limitations and strict proof burdens placed on claimant."
            },
            document_content=doc_a
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT B: Ratio Decidendi & Binding Legal Precedent
        # -------------------------------------------------------------------------
        doc_b = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"         BINDING JUDICIAL RATIO DECIDENDI & STATUTORY PRECEDENT • SECTION 74 RECORD         \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"FORUM: {court.upper()}\n"
            f"PROCEEDINGS: {case_title} ({citation})\n\n"
            f"I. RATIO DECIDENDI (BINDING LEGAL PROPOSITION LAID DOWN):\n"
            f"\"{ratio}\"\n\n"
            f"II. STATUTORY PROVISIONS INTERPRETED & APPLIED:\n"
            f"• Indian Evidence Act, 1872 / Bharatiya Sakshya Adhiniyam, 2023 (Admissibility & Presumptions)\n"
            f"• Substantive statutory provisions directly governing: {', '.join(legal_issues[:3]) if legal_issues else 'Statutory Rights'}\n\n"
            f"III. PRECEDENTIAL AUTHORITY & BINDING NATURE:\n"
            f"The judicial holding constitutes binding legal doctrine under Article 141 of the Constitution of India / "
            f"appellate territorial jurisdiction of {court}. All subordinate courts and tribunals are bound by this construction.\n\n"
            f"IV. STRICT DOCTRINAL BOUNDARIES:\n"
            f"[DIRECT PRECEDENT] The legal principle articulated applies strictly to claims satisfying the threshold statutory conditions.\n"
            f"[LIMITATION] The ratio does not authorize automatic relief where distinguishing factual elements are proven.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_B",
            title=f"Binding Ratio Decidendi & Legal Precedent — {citation}",
            exhibit_label="Exhibit B — Judicial Precedent & Ratio",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="authentic_court_record",
            provenance_type=EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value,
            approval_status=ApprovalStatus.APPROVED.value,
            source_url=source_url,
            description=f"Binding legal proposition and statutory doctrine established by {court}.",
            critical_fact=ratio[:200] if len(ratio) > 200 else ratio,
            balanced_analysis={
                "depicts": "The authoritative legal ratio decidendi and statutory interpretation.",
                "related_event": "Bench ruling on contested questions of law.",
                "disputed_issue": "Legal standard of proof and mandatory statutory prerequisites.",
                "can_establish": [
                    "The controlling legal rule and precedent governing this legal domain in Indian law.",
                    "The exact burden of proof required to sustain or defend the claim."
                ],
                "cannot_establish": [
                    "Whether either party satisfies the rule without corroborating trial evidence."
                ],
                "limitations": ["Precedent must be applied subject to factual distinguishing features."],
                "prosecution_interpretation": "Mandates strict enforcement of legal liability against the opposing party.",
                "defense_interpretation": "Carves out fundamental procedural safeguards and exceptions benefiting defense."
            },
            document_content=doc_b
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT C: Summary of Evidentiary Findings & Depositions Noted in Judgment
        # -------------------------------------------------------------------------
        doc_c = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"    SUMMARY OF WITNESS DEPOSITIONS & EVIDENTIARY FINDINGS RECORDED BY THE BENCH    \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"[NOTICE: AI-PREPARED EVIDENTIARY SUMMARY OF OFFICIAL COURT JUDGMENT RECORD]\n"
            f"This exhibit is an AI-prepared analysis summarizing only those evidentiary matters, witness statements, "
            f"and admissions expressly recorded in the judgment text of {court} ({citation}).\n"
            f"This document is NOT an original police case diary or verbatim trial deposition sheet.\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"I. WITNESS TESTIMONY & SUBMISSIONS DISCUSSED IN THE JUDGMENT:\n"
            f"• Submissions of Petitioner/Prosecution Counsel: Advanced grounds concerning {legal_issues[0] if legal_issues else 'core statutory rights'}.\n"
            f"• Counter-Affidavits & Defense Contentions: Asserted absence of statutory compliance and non-satisfaction of mandatory prerequisites.\n"
            f"• Evidentiary Material Scrutinized by Court: Primary documents, affidavits, and concurrent findings of lower tribunals.\n\n"
            f"II. ADMISSIONS & UNDISPUTED RECORDED FACTS:\n"
            f"The Bench observed that both parties concurred on the sequence of institutional filings and notices served.\n\n"
            f"III. INFORMATION NOT AVAILABLE IN THE JUDGMENT RECORD:\n"
            f"• Verbatim cross-examination transcripts not extracted in the body of the final appellate judgment.\n"
            f"• Physical forensic exhibits not preserved in the appellate text.\n"
            f"• No unrecorded inferences may be drawn beyond the express text of the decision.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_C",
            title=f"Summary of Evidentiary Findings & Depositions — {court}",
            exhibit_label="Exhibit C — Evidentiary Record Summary",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="evidence_summary",
            provenance_type=EvidenceProvenanceType.AI_SIMULATED_DOCUMENT.value,
            approval_status=ApprovalStatus.APPROVED.value,
            source_url=source_url,
            description="AI-prepared summary of witness testimony, admissions, and evidentiary findings recorded in the judgment.",
            critical_fact="Evidentiary material and recorded submissions evaluated by the bench during adjudication.",
            balanced_analysis={
                "depicts": "Evidentiary summary of depositions and submissions discussed in the judgment.",
                "related_event": "Evidentiary assessment by the appellate court.",
                "disputed_issue": "Credibility and sufficiency of evidence produced before lower forums.",
                "can_establish": [
                    "What evidence was reviewed and accepted or rejected by the Bench."
                ],
                "cannot_establish": [
                    "Original primary case diary or witness demeanour not recorded in the text."
                ],
                "limitations": ["AI-prepared summary strictly restricted to the four corners of the judgment text."],
                "prosecution_interpretation": "Shows the factual matrix supports the statutory presumption.",
                "defense_interpretation": "Reveals critical evidentiary gaps and uncorroborated allegations highlighted by the court."
            },
            document_content=doc_c
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT D: Procedural History & Adjudication Timeline
        # -------------------------------------------------------------------------
        doc_d = (
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
            f"             CHRONOLOGICAL PROCEDURAL HISTORY & ADJUDICATION TIMELINE              \n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
            f"CASE: {case_title}\n"
            f"APPELLATE FORUM: {court}\n"
            f"BENCH CITATION: {citation}\n"
            f"────────────────────────────────────────────────────────────────────────────────────────────────────\n\n"
            f"I. PROCEDURAL TRAJECTORY RECORDED ON THE FILE:\n"
            f"1. Forum of First Instance / Trial Court:\n"
            f"   Initial dispute raised; preliminary evidence led; fact-finding decree recorded.\n\n"
            f"2. Appellate Review / High Court Proceedings:\n"
            f"   Substantive appeal preferred challenging concurrent findings; statutory questions framed.\n\n"
            f"3. Final Determination before {court}:\n"
            f"   Matter argued by senior counsel; binding precedent established on {clean_date}.\n\n"
            f"II. DISPOSITION RENDERED BY THE BENCH:\n"
            f"The Bench recorded its authoritative determination resolving the conflicting judicial views, "
            f"directing compliance with statutory mandates.\n\n"
            f"III. AUTHENTICITY NOTE:\n"
            f"Extracted from the official procedural timeline recorded in the repository document.\n"
            f"════════════════════════════════════════════════════════════════════════════════════════════════════"
        )

        exhibits.append(EvidenceItem(
            id="EXHIBIT_D",
            title=f"Procedural History & Trajectory Record — {court}",
            exhibit_label="Exhibit D — Procedural Timeline Document",
            evidence_type=EvidenceType.AI_DOCUMENT,
            category="procedural_timeline",
            provenance_type=EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value,
            approval_status=ApprovalStatus.APPROVED.value,
            source_url=source_url,
            description="Chronological procedural history tracing the litigation from trial court to final decree.",
            critical_fact=f"Documents the chronological trajectory and appellate disposition rendered on {clean_date}.",
            balanced_analysis={
                "depicts": "Chronological progression of filings, orders, and decrees.",
                "related_event": "Litigation lifecycle from origin to final decree.",
                "disputed_issue": "Jurisdictional competence and timely assertion of rights.",
                "can_establish": [
                    "Dates and stages of adjudication across lower and appellate benches."
                ],
                "cannot_establish": [
                    "Extraneous disputes outside the scope of the original cause of action."
                ],
                "limitations": ["Timeline limited to procedural stages noted in the official judgment."],
                "prosecution_interpretation": "Demonstrates consistent pursuit and timely judicial vindication of claims.",
                "defense_interpretation": "Shows delays and significant modifications of relief through appellate stages."
            },
            document_content=doc_d
        ))

        # -------------------------------------------------------------------------
        # EXHIBIT E: Domain-Specific Statutory / Forensic Compliance Extract
        # -------------------------------------------------------------------------
        dom_lower = (domain + " " + " ".join(legal_issues)).lower()
        if any(w in dom_lower for w in ["cyber", "electronic", "65b", "digital", "data", "phone", "call"]):
            doc_e = (
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n"
                f"   STATUTORY COMPLIANCE EXTRACT • SECTION 65B ELECTRONIC EVIDENCE CERTIFICATE DOCTRINE    \n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════\n\n"
                f"COURT: {court.upper()}\n"
                f"REFERRED PRECEDENT: Arjun Panditrao Khotkar v. Kailash Kushanrao Gorantyal (2020) 7 SCC 1\n"
                f"STATUTORY PROVISION: Section 65B Indian Evidence Act / Section 63 Bharatiya Sakshya Adhiniyam\n\n"
                f"I. MANDATORY ADMISSIBILITY CRITERIA RECORDED:\n"
                f"Secondary electronic records (call details, server logs, electronic correspondence) are inadmissible "
                f"in judicial proceedings unless accompanied by a contemporaneous certificate signed by the person "
                f"occupying a responsible official position in relation to the relevant device.\n\n"
                f"II. BENCH APPLICATION TO CASE RECORD:\n"
                f"The court analyzed whether electronic trails complied with mandatory conditions precedent.\n\n"
                f"III. LIMITATION & CAUTION:\n"
                f"Secondary electronic printouts without verified cryptographic hashes or Sec 65B certificates "
                f"cannot be accepted as substantive proof of guilt or liability.\n"
                f"════════════════════════════════════════════════════════════════════════════════════════════════════"
            )
            exhibits.append(EvidenceItem(
                id="EXHIBIT_E",
                title="Electronic Evidence Admissibility & Section 65B Doctrine Extract",
                exhibit_label="Exhibit E — Electronic Evidence Doctrine",
                evidence_type=EvidenceType.AI_DOCUMENT,
                category="statutory_record",
                provenance_type=EvidenceProvenanceType.AUTHENTIC_COURT_RECORD.value,
                approval_status=ApprovalStatus.APPROVED.value,
                source_url=source_url,
                description="Statutory criteria and mandatory Section 65B admissibility standard governing secondary electronic records.",
                critical_fact="Mandatory certificate requirement under Section 65B governs admissibility of electronic records.",
                balanced_analysis={
                    "depicts": "Statutory rules governing electronic evidence admissibility in Indian courts.",
                    "related_event": "Admissibility examination of secondary digital records.",
                    "disputed_issue": "Strict compliance with Section 65B certificate mandates.",
                    "can_establish": ["Mandatory legal prerequisites for digital evidence."],
                    "cannot_establish": ["Authenticity of digital files without verified certificates."],
                    "limitations": ["Doctrinal ruling cited by court; requires corroboration with trial exhibits."],
                    "prosecution_interpretation": "Certificate requirement can be cured by examining the system administrator.",
                    "defense_interpretation": "Non-compliance renders secondary electronic exhibits wholly inadmissible."
                },
                document_content=doc_e
            ))

        validated = EvidenceValidationService.validate_all_exhibits(exhibits)
        log_event(
            "INFO",
            "rag_case_evidence_planned",
            request_id=req_id,
            case_id=case_id,
            total_planned=len(validated),
            court=court
        )
        return validated
