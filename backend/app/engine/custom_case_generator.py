import os
import re
import time
import json
import uuid
import logging
from typing import Dict, Any, List, Optional
from ..models.case import (
    CaseScenario, EvidenceItem, WitnessStatement, TimelineEvent, 
    EvidenceType, LawyerSide, TimestampNote, DifficultyLevel
)
from ..models.custom_case import (
    CustomCaseInterpretation, SceneAnimationSpec, SceneKeyMoment, 
    SceneActor, CustomEvidenceCreateRequest, ResearchDossier, LegalSourceCitation
)
from ..config import settings
from ..logger import log_event, sanitize_val
from .legal_research import LegalResearchEngine, VectorSearchIndex

logger = logging.getLogger(__name__)

class CustomCaseGeneratorService:
    """
    RAG-driven generator for dynamic, scenario-specific courtroom cases.
    Conducts live legal research, processes and indexes authoritative sources with FAISS,
    and produces concise, scenario-tailored case files, exhibits, and hidden ground truth.
    """

    _CASE_RESEARCH_CACHE: Dict[str, Dict[str, Any]] = {}

    @classmethod
    async def interpret_description(
        cls, 
        description: str, 
        preferred_side: str = "defense",
        jurisdiction: str = "Indian Penal Code / Criminal Law",
        request_id: Optional[str] = None
    ) -> CustomCaseInterpretation:
        """
        Stage 1: Prompt Analysis, Live Web Research, Vector Indexing, and Concise Structured Interpretation.
        """
        req_id = request_id or f"req_{uuid.uuid4().hex[:8]}"
        case_id = f"custom_case_{uuid.uuid4().hex[:8]}"
        t_start = time.time()

        log_event(
            "INFO", 
            "request_received", 
            request_id=req_id, 
            case_id=case_id, 
            prompt_len=len(description), 
            prompt_sample=description[:80]
        )

        # 1. Prompt Analysis
        analysis = LegalResearchEngine.analyze_prompt(
            prompt=description, 
            preferred_side=preferred_side, 
            jurisdiction=jurisdiction,
            request_id=req_id
        )
        
        # 2. Retrieval Query Generation
        queries = LegalResearchEngine.generate_retrieval_queries(
            analysis=analysis,
            request_id=req_id
        )

        # 3. Live Web Retrieval (Gemini Grounding + Live Web Search)
        retrieval_result = await LegalResearchEngine.execute_live_retrieval(
            analysis=analysis, 
            queries=queries,
            request_id=req_id
        )
        citations: List[LegalSourceCitation] = retrieval_result["citations"]

        # 4. Document Processing & Chunking
        chunks = LegalResearchEngine.process_and_chunk_documents(
            citations=citations,
            request_id=req_id
        )

        # 5. Vector Indexing with FAISS
        vector_index = LegalResearchEngine.build_vector_index(
            chunks=chunks,
            request_id=req_id
        )

        # Retrieve top relevant passages
        statute_chunks = vector_index.search("statutory elements section definition offence penalty", top_k=2)
        precedent_chunks = vector_index.search("burden of proof reasonable doubt precedent judgment", top_k=2)
        evidence_chunks = vector_index.search("admissibility electronic evidence document chain of custody", top_k=2)

        # Extract verified statutory provisions & precedents
        applicable_statutes = list(set([c["title"] for c in statute_chunks if c.get("source_type") == "primary_statute"]))
        if not applicable_statutes:
            applicable_statutes = [c.title for c in citations if c.source_type == "primary_statute"][:3]

        precedents_ref = list(set([c["title"] for c in precedent_chunks if c.get("source_type") == "judicial_precedent"]))
        if not precedents_ref:
            precedents_ref = [c.title for c in citations if c.source_type == "judicial_precedent"][:2]

        evidentiary_standards = [c["text"][:120] + "..." for c in evidence_chunks][:3]

        research_dossier = ResearchDossier(
            status=retrieval_result["status"],
            is_live=retrieval_result["is_live"],
            queries_executed=queries,
            sources=citations,
            statutes_applicable=applicable_statutes[:4],
            precedents_referenced=precedents_ref[:3],
            evidentiary_standards=evidentiary_standards,
            limitations_and_gaps=retrieval_result["limitations"],
            research_timestamp=retrieval_result["retrieval_time"]
        )

        # Cache research dossier and vector index
        cls._CASE_RESEARCH_CACHE[case_id] = {
            "analysis": analysis,
            "queries": queries,
            "citations": citations,
            "chunks": chunks,
            "vector_index": vector_index,
            "research_dossier": research_dossier
        }

        # 6. Concise Structured Case Interpretation
        interpretation = await cls._generate_concise_interpretation(
            case_id=case_id,
            description=description,
            analysis=analysis,
            citations=citations,
            research_dossier=research_dossier,
            request_id=req_id
        )

        duration_ms = max(1, int((time.time() - t_start) * 1000))
        log_event(
            "INFO", 
            "case_interpretation_completed", 
            request_id=req_id, 
            case_id=case_id, 
            duration_ms=duration_ms,
            is_live=research_dossier.is_live,
            source_count=len(citations)
        )

        return interpretation

    @classmethod
    async def _generate_concise_interpretation(
        cls,
        case_id: str,
        description: str,
        analysis: Dict[str, Any],
        citations: List[LegalSourceCitation],
        research_dossier: ResearchDossier,
        request_id: Optional[str] = None
    ) -> CustomCaseInterpretation:
        """
        Generates a concise CustomCaseInterpretation (100-150 words summary, 3-5 facts, 3-5 exhibits).
        """
        sources_summary = "\n".join([f"- {c.title} ({c.publisher}): {c.snippet[:120]}" for c in citations[:3]])
        
        prompt = f"""You are an elite legal architect and courtroom game designer.
Create a CONCISE, tightly structured fictional case outline for this scenario:
\"{description}\"

LOCATION / VENUE: {analysis['location']}
PRIMARY DOMAIN: {analysis['category']}
PREFERRED PLAYER SIDE: {analysis['preferred_side']}

RETRIEVED LEGAL RESEARCH SOURCES:
{sources_summary}

CONCISENESS RULES:
1. Summary MUST be strictly 100 to 150 words. Do not write lengthy essays.
2. Disputed facts MUST be strictly 3 to 4 bullet points.
3. Legal principles MUST cite only 2 to 3 verified provisions from the retrieved sources.
4. Suggested evidence plan MUST contain exactly 3 to 4 relevant exhibits.
5. All characters and private entities MUST be 100% fictional.

Return ONLY a valid JSON object matching this schema:
{{
  "title": "State of Karnataka vs. Accused" or "Plaintiff vs. Defendant Company",
  "case_number": "NYA-2026-...",
  "case_type": "{analysis['category']}",
  "location": "{analysis['location']}",
  "summary": "Concise summary of 100-150 words describing the core dispute, alleged wrongful act, and conflicting defense stance.",
  "prosecution_name": "Special Public Prosecutor / Plaintiff Counsel",
  "prosecution_role": "State Prosecution" or "Plaintiff Counsel",
  "prosecution_claim": "Single concise sentence stating the core allegation.",
  "defense_name": "Lead Defense Counsel",
  "defense_role": "Defense Counsel",
  "defense_claim": "Single concise sentence stating the core defense theory.",
  "disputed_facts": ["Disputed fact 1", "Disputed fact 2", "Disputed fact 3"],
  "legal_principles": [
    "Legal provision 1 citing statutory section from research",
    "Evidentiary or burden of proof standard"
  ],
  "complexity": "Intermediate",
  "suggested_evidence_plan": [
    {{"label": "Exhibit A", "type": "video" or "diagram" or "statement", "title": "Exhibit 1 Title", "role": "Role in case"}},
    {{"label": "Exhibit B", "type": "diagram" or "statement", "title": "Exhibit 2 Title", "role": "Role in case"}},
    {{"label": "Exhibit C", "type": "statement", "title": "Exhibit 3 Title", "role": "Role in case"}},
    {{"label": "Exhibit D", "type": "statement" or "diagram", "title": "Exhibit 4 Title", "role": "Role in case"}}
  ]
}}
"""
        # Try calling Gemini if API key is configured
        if settings.GEMINI_API_KEY and len(settings.GEMINI_API_KEY.strip()) > 5:
            log_event(
                "INFO", 
                "gemini_generation_started", 
                request_id=request_id, 
                case_id=case_id, 
                model=settings.GEMINI_MODEL,
                operation="concise_interpretation"
            )
            t_gen_start = time.time()
            try:
                from google import genai
                from google.genai import types
                client = genai.Client(
                    api_key=settings.GEMINI_API_KEY,
                    http_options=types.HttpOptions(timeout=15000)
                )
                response = client.models.generate_content(
                    model=settings.GEMINI_MODEL,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.3,
                        max_output_tokens=800
                    )
                )
                if response.text:
                    parsed = json.loads(response.text.strip())
                    duration_ms = int((time.time() - t_gen_start) * 1000)
                    log_event(
                        "INFO", 
                        "case_generation_completed", 
                        request_id=request_id, 
                        case_id=case_id, 
                        duration_ms=duration_ms
                    )
                    return CustomCaseInterpretation(
                        case_id=case_id,
                        title=parsed.get("title", f"Legal Dispute at {analysis['location']}"),
                        case_number=parsed.get("case_number", f"NYA-2026-{uuid.uuid4().hex[:4].upper()}"),
                        case_type=parsed.get("case_type", analysis["category"]),
                        location=parsed.get("location", analysis["location"]),
                        summary=parsed.get("summary", description[:400]),
                        prosecution_name=parsed.get("prosecution_name", "Public Prosecutor / Claimant"),
                        prosecution_role=parsed.get("prosecution_role", "Prosecution / Plaintiff"),
                        prosecution_claim=parsed.get("prosecution_claim", "Defendant committed wrongful acts contrary to statutory obligations."),
                        defense_name=parsed.get("defense_name", "Defense Counsel"),
                        defense_role=parsed.get("defense_role", "Defense Counsel"),
                        defense_claim=parsed.get("defense_claim", "Claimant fails to establish necessary legal and evidentiary elements."),
                        disputed_facts=parsed.get("disputed_facts", ["Authenticity of records", "Chain of custody", "Presence and intent"])[:4],
                        legal_principles=parsed.get("legal_principles", [f"Governed by {c.title}" for c in citations[:3]])[:3],
                        complexity=parsed.get("complexity", "Intermediate"),
                        suggested_evidence_plan=parsed.get("suggested_evidence_plan", [])[:4],
                        research_dossier=research_dossier
                    )
            except Exception as e:
                log_event(
                    "WARNING", 
                    "gemini_generation_failed", 
                    request_id=request_id, 
                    case_id=case_id, 
                    error=str(e),
                    fallback="concise_grounded_synthesis"
                )

        # Grounded concise synthesis fallback
        domain = analysis["domain"]
        loc = analysis["location"]
        is_criminal = domain in ["criminal_homicide", "cybercrime", "general_criminal"]

        # Word-bounded concise summary (~120 words)
        words = description.strip().split()
        concise_prompt_core = " ".join(words[:50])

        if domain == "cybercrime":
            title = f"State of Karnataka vs. Rahul Shenoy (Bengaluru Tech IP Breach)"
            summary = (
                f"In Bengaluru, Karnataka, lead software engineer Rahul Shenoy stands accused under Sections 43 and 66 of the Information "
                f"Technology Act of unauthorized exfiltration of proprietary autonomous robotics neural weights. The prosecution alleges credentials "
                f"linked to the defendant initiated a midnight data transfer over an external relay. The defense counters that root tokens were "
                f"widely shared across internal developer channels, that foreign intrusion probes occurred that same night, and that the accused's "
                f"home broadband logs prove zero outbound high-volume data transmission."
            )
            pros_claim = "Accused exfiltrated proprietary neural weights in violation of IT Act Section 43/66."
            def_claim = "Root developer credentials were compromised by external VPN probing; home router logs show zero outbound traffic."
            disputed_facts = [
                "Whether the accused physically operated the terminal during the 02:14 AM session",
                "Chain of custody and SHA-256 hash integrity of seized server syslog images",
                "Whether third-party foreign IP addresses penetrated the gateway firewall"
            ]
            plan = [
                {"label": "Exhibit A", "type": "video", "title": "Data Center Terminal Surveillance", "role": "Proves physical terminal was unmanned during session"},
                {"label": "Exhibit B", "type": "diagram", "title": "Firewall Syslog & Hash Audit", "role": "Demonstrates cryptographic hash mismatch in chain of custody"},
                {"label": "Exhibit C", "type": "statement", "title": "CISO Witness Deposition", "role": "Witness admits root credentials were shared on Slack"},
                {"label": "Exhibit D", "type": "statement", "title": "Residential Broadband Log", "role": "Confirms zero high-volume upload traffic from defendant residence"}
            ]
        elif domain == "property_dispute":
            title = f"Ranganath Rao vs. Sudha Deshmukh (Contested Gift Deed Partition)"
            summary = (
                f"In Mysore, Karnataka, plaintiff Ranganath Rao challenges a registered gift deed executed in favor of defendant Sudha Deshmukh "
                f"conveying prime ancestral family land. The plaintiff alleges the octogenarian donor was cognitively incapacitated and subjected "
                f"to undue influence, rendering the conveyance void under Section 122 of the Transfer of Property Act. The defense asserts the gift "
                f"was voluntary, duly registered before the Sub-Registrar under Section 17 of the Registration Act, and validly witnessed."
            )
            pros_claim = "The gift deed was obtained through undue influence and without cognitive free consent."
            def_claim = "The deed was voluntarily executed, attested by two witnesses, and registered per statutory requirements."
            disputed_facts = [
                "Cognitive testamentary capacity of the donor on the date of execution",
                "Whether attesting witnesses signed in the presence of the donor under Section 68 Evidence Act",
                "Validity of municipal mutation entries overriding ancestral coparcenary rights"
            ]
            plan = [
                {"label": "Exhibit A", "type": "video", "title": "Sub-Registrar Corridor Video", "role": "Surveillance showing donor disoriented outside chamber"},
                {"label": "Exhibit B", "type": "diagram", "title": "Registered Gift Deed Extract", "role": "Primary conveyance instrument under challenge"},
                {"label": "Exhibit C", "type": "statement", "title": "Forensic Handwriting Examination", "role": "Demonstrates tremor anomalies in donor signature"},
                {"label": "Exhibit D", "type": "statement", "title": "Attesting Witness Deposition", "role": "Witness admits signing outside the chamber at a tea stall"}
            ]
        elif domain == "matrimonial_divorce_custody":
            title = f"Pooja Sharma vs. Rajesh Sharma ({loc} Family Court Custody Dispute)"
            summary = (
                f"In {loc}, petitioner Pooja Sharma seeks dissolution of marriage and exclusive custody of the minor child. "
                f"The petitioner contends the father abandoned familial obligations and failed to provide emotional stability. "
                f"The defense demonstrates consistent compliance with maintenance orders, regular school tuition payments, active parental involvement, "
                f"and invokes the paramount welfare principle under the Guardians and Wards Act to argue for shared joint parenting."
            )
            pros_claim = "Petitioner seeks sole custody citing primary maternal caregiving and alleged emotional alienation."
            def_claim = "Respondent demonstrates continuous parental involvement and financial support, seeking joint guardianship in the paramount welfare of the minor."
            disputed_facts = [
                "Whether the respondent abandoned the child or was unilaterally denied visitation access",
                "Emotional stability and psychological bonding of the minor child with both parents",
                "Financial capability and suitability of residential schooling environments"
            ]
            plan = [
                {"label": "Exhibit A", "type": "statement", "title": "Family Court Interim Record", "role": "Proves respondent complied with child maintenance and school fees"},
                {"label": "Exhibit B", "type": "statement", "title": "Child Welfare Clinical Evaluation", "role": "Confirms strong psychological bonding with both parents"},
                {"label": "Exhibit C", "type": "diagram", "title": "School Proximity & Housing Affidavit", "role": "Demonstrates child-friendly residential accommodations"},
                {"label": "Exhibit D", "type": "statement", "title": "Communication & Video Call Logs", "role": "Disproves claims of abandonment and alienation"}
            ]
        elif domain == "corporate_fraud":
            title = f"SFIO Directorate vs. Vikas Agarwal (Port Consignment Loan Audit)"
            summary = (
                f"In Mumbai, Maharashtra, the Serious Fraud Investigation Office prosecutes company director Vikas Agarwal under Section 447 of the "
                f"Companies Act for alleged circular billing and fraudulent diversion of a Rs. 14.8 Crore bank letter of credit. Investigators claim "
                f"port consignment containers contained industrial scrap rather than declared pharmaceutical active ingredients. The defense "
                f"maintains that international shipping delays, customs demurrage, and supplier maritime defaults explain the discrepancy without criminal intent."
            )
            pros_claim = "Accused orchestrated round-tripping of funds and forged bills of lading to divert commercial credit."
            def_claim = "Transactions constituted legitimate supplier drawdowns disrupted by maritime container disputes."
            disputed_facts = [
                "Authenticity and physical provenance of shipping container seals at origin",
                "Forensic trace of loan disbursements through intermediary corporate entities",
                "Whether foreign suppliers shipped active ingredients or industrial scrap"
            ]
            plan = [
                {"label": "Exhibit A", "type": "video", "title": "Customs Inspection Bay Video", "role": "Footage showing mismatched container seals upon arrival"},
                {"label": "Exhibit B", "type": "diagram", "title": "Forensic Accounting Ledger", "role": "Tracks circular bank routing within 3 hours of drawdown"},
                {"label": "Exhibit C", "type": "statement", "title": "Clearing Agent Deposition", "role": "Testimony regarding instructions received from management"},
                {"label": "Exhibit D", "type": "statement", "title": "Overseas Supplier SWIFT Audit", "role": "Confirms invoice payment confirmations"}
            ]
        else:
            title = f"State of Karnataka vs. Anand Verma ({loc} Trial)"
            summary = (
                f"In {loc}, the State prosecutes Anand Verma for culpable offenses following a late-night incident. The prosecution relies on "
                f"circumstantial surveillance footage placing an unidentified runner near the scene. The defense demonstrates physical impossibility, "
                f"citing verified digital mobile tower records placing the defendant kilometers away and sworn alibi corroboration from an independent storekeeper."
            )
            pros_claim = "Accused acted with unlawful intent, corroborated by proximity and circumstantial timeline."
            def_claim = "Defense proves physical impossibility through an unshakeable alibi and mobile tower telemetry."
            disputed_facts = [
                "Accuracy of physical identification given poor street illumination",
                "Reliability and mathematical speed required to traverse sector tower boundaries",
                "Chain of custody of digital surveillance and timecode synchronization"
            ]
            plan = [
                {"label": "Exhibit A", "type": "video", "title": "Alleyway CCTV Surveillance", "role": "Video capturing running suspect build and gait"},
                {"label": "Exhibit B", "type": "diagram", "title": "Mobile Tower Geolocation Dump", "role": "Sector pings proving defendant was 3.2 km away"},
                {"label": "Exhibit C", "type": "statement", "title": "Night Watchman Deposition", "role": "Eyewitness admits lighting was defective"},
                {"label": "Exhibit D", "type": "statement", "title": "Storekeeper Alibi Receipt", "role": "Digital UPI receipt corroborates alibi at 23:11 IST"}
            ]

        # Concise verified legal principles from research citations
        legal_principles = [
            f"Statutory Provision: {c.title}" for c in citations[:3]
        ]
        if not legal_principles:
            legal_principles = [
                "Burden of Proof: Prosecution/Claimant must establish all statutory elements.",
                "Admissibility of Secondary Electronic Evidence: Requires strict certificate compliance.",
                "Doctrine of Circumstantial Evidence: Unbroken chain excluding reasonable hypotheses of innocence."
            ]

        return CustomCaseInterpretation(
            case_id=case_id,
            title=title,
            case_number=f"{'CRIM' if is_criminal else 'CIV'}-2026-{uuid.uuid4().hex[:4].upper()}",
            case_type=analysis["category"],
            location=loc,
            summary=summary,
            prosecution_name="Special Public Prosecutor (State)" if is_criminal else "Lead Claimant Counsel",
            prosecution_role="State Prosecution" if is_criminal else "Plaintiff Counsel",
            prosecution_claim=pros_claim,
            defense_name="Defense Advocate & Legal Counsel",
            defense_role="Lead Defense Counsel",
            defense_claim=def_claim,
            disputed_facts=disputed_facts[:4],
            legal_principles=legal_principles[:3],
            complexity="Intermediate",
            suggested_evidence_plan=plan[:4],
            research_dossier=research_dossier
        )

    @classmethod
    async def generate_complete_case(
        cls, 
        description: str, 
        interpretation: Optional[Dict[str, Any]] = None,
        preferred_side: LawyerSide = LawyerSide.DEFENSE,
        difficulty: DifficultyLevel = DifficultyLevel.INTERMEDIATE,
        request_id: Optional[str] = None
    ) -> CaseScenario:
        """
        Stage 2: Full Canonical Case Generation.
        Generates 4 scenario-specific exhibits, 2 witnesses, 5 timeline events, and backend-only ground truth.
        """
        req_id = request_id or f"req_{uuid.uuid4().hex[:8]}"
        t_start = time.time()

        interp = interpretation
        if not interp:
            interp_obj = await cls.interpret_description(description, preferred_side.value, request_id=req_id)
            interp = interp_obj.model_dump()

        case_id = interp.get("case_id", f"custom_case_{uuid.uuid4().hex[:8]}")
        loc = interp.get("location", "Karnataka, India")
        case_type = interp.get("case_type", "Legal Dispute")

        log_event("INFO", "case_generation_started", request_id=req_id, case_id=case_id, domain=case_type)

        cached = cls._CASE_RESEARCH_CACHE.get(case_id, {})
        citations = cached.get("citations", [])
        research_dossier = cached.get("research_dossier")
        dossier_dict = research_dossier.model_dump() if hasattr(research_dossier, "model_dump") else (interp.get("research_dossier") or None)

        domain = "general_criminal"
        c_lower = (case_type + " " + description).lower()
        if any(w in c_lower for w in ["divorce", "custody", "matrimonial", "marriage", "wife", "husband", "child", "minor", "visitation", "maintenance", "alimony"]):
            domain = "matrimonial_divorce_custody"
        elif any(w in c_lower for w in ["cyber", "code", "hack", "server", "ip theft", "data", "unauthorized access"]):
            domain = "cybercrime"
        elif any(w in c_lower for w in ["gift deed", "will", "property", "land", "partition", "khata", "rtc"]):
            domain = "property_dispute"
        elif any(w in c_lower for w in ["fraud", "company", "director", "bank", "ledger", "audit", "laundering"]):
            domain = "corporate_fraud"
        elif any(w in c_lower for w in ["murder", "kill", "homicide", "blood", "assault"]):
            domain = "criminal_homicide"

        # Dynamically build scenario materials
        evidence, witnesses, timeline, hidden_truth = cls._build_scenario_materials(
            domain=domain,
            loc=loc,
            interp=interp,
            description=description,
            citations=citations
        )

        # Cross-document consistency validation
        cls._validate_and_normalize_consistency(evidence, witnesses, timeline, request_id=req_id, case_id=case_id)

        # Unified dynamic evidence planning (balanced visual & documentary exhibits)
        from .evidence_planner import UniversalEvidencePlanner
        planned_evidence = UniversalEvidencePlanner.plan_custom_case_evidence(
            case_id=case_id,
            case_title=interp.get("title", f"The {loc} Legal Dispute"),
            domain=domain,
            location=loc,
            summary=interp.get("summary", description),
            disputed_facts=interp.get("disputed_facts", []),
            difficulty=difficulty,
            request_id=req_id
        )
        if planned_evidence:
            evidence = planned_evidence

        duration_ms = max(1, int((time.time() - t_start) * 1000))
        log_event(
            "INFO", 
            "case_generation_completed", 
            request_id=req_id, 
            case_id=case_id, 
            duration_ms=duration_ms,
            exhibit_count=len(evidence),
            witness_count=len(witnesses)
        )

        return CaseScenario(
            id=case_id,
            case_number=interp.get("case_number", f"NYA-2026-{uuid.uuid4().hex[:4].upper()}"),
            title=interp.get("title", f"The {loc} Legal Dispute"),
            subtitle=f"Fictional {case_type} Simulation in {loc}",
            summary=interp.get("summary", description),
            incident_type=case_type,
            weather="Monsoon Rain, Overcast, Wet Pavement" if "rain" in description.lower() else "Clear Skies, Normal Lighting",
            location=loc,
            plaintiff_name=interp.get("prosecution_name", "Public Prosecutor (State)"),
            plaintiff_role=interp.get("prosecution_role", "State Prosecution"),
            plaintiff_claim=interp.get("prosecution_claim", "Accused committed the offense with unlawful intent."),
            defense_name=interp.get("defense_name", "Lead Defense Counsel"),
            defense_role=interp.get("defense_role", "Defense Counsel"),
            defense_claim=interp.get("defense_claim", "Claimant's case lacks statutory proof and relies on contradictory assumptions."),
            legal_principles=interp.get("legal_principles", [
                "Burden of Proof lies strictly on the prosecution/claimant.",
                "Electronic records must comply with mandatory certification standards.",
                "Circumstantial chain of events must exclude every reasonable doubt."
            ])[:4],
            evidence=evidence,
            witnesses=witnesses[:2],
            timeline=timeline[:5],
            thumbnail_color="#e11d48" if domain in ["criminal_homicide", "cybercrime"] else "#0284c7" if domain == "property_dispute" else "#d97706",
            hidden_ground_truth=hidden_truth,
            research_dossier=dossier_dict,
            is_custom=True,
            case_origin="custom"
        )

    @classmethod
    def _build_scenario_materials(
        cls,
        domain: str,
        loc: str,
        interp: Dict[str, Any],
        description: str,
        citations: List[Any]
    ):
        """
        Constructs scenario-tailored exhibits (4), witnesses (2), timeline (5), and secret ground truth.
        """
        if domain == "cybercrime":
            scene_a = SceneAnimationSpec(
                scene_type="cctv_alley",
                camera_label=f"SERVER ROOM SURVEILLANCE — {loc.upper()}",
                timestamp_display="02:14:00 IST",
                weather_lighting="indoor_fluorescent",
                partial_reconstruction=True,
                disclaimer="Simulated Fictional Server Room Surveillance Feed",
                key_moments=[
                    SceneKeyMoment(seconds=2.0, time_str="02:14:02", event="Server console terminal activates via SSH tunnel", is_key_moment=False),
                    SceneKeyMoment(seconds=4.5, time_str="02:14:05", event="System alert: Sudo privilege escalation executed remotely", is_key_moment=True),
                    SceneKeyMoment(seconds=7.0, time_str="02:14:07", event="File transfer daemon initiated; originating IP points to external VPN gateway", is_key_moment=True, is_contradiction=True),
                    SceneKeyMoment(seconds=9.0, time_str="02:14:09", event="Audit service terminated abruptly; missing cryptographic session signature", is_key_moment=True)
                ],
                actors=[
                    SceneActor(name="Remote Session Actor", role="Intruder Session", color="#ef4444", path="stationary"),
                    SceneActor(name="Night Duty Engineer", role="Security Admin", color="#3b82f6", path="walks_in")
                ]
            )

            evidence = [
                EvidenceItem(
                    id="EXHIBIT_A",
                    title="Server Room Camera & Terminal Monitor Feed",
                    exhibit_label="Exhibit A — Data Center Surveillance Log",
                    evidence_type=EvidenceType.VIDEO,
                    category="cctv_video",
                    description=f"Automated CCTV feed monitoring the server room rack console during the alleged unauthorized data exfiltration in {loc}.",
                    critical_fact="Surveillance shows the physical server console was unmanned at 02:14; the access was initiated via an external VPN relay not assigned to the accused.",
                    supports_side=LawyerSide.DEFENSE,
                    scene_spec=scene_a.model_dump(),
                    provenance="Secured from primary data center security vault",
                    reliability_notes="Continuous recording; clock synchronized to NTP atomic time",
                    questions_for_cross_exam=["Can you confirm whether any individual was seated at the physical terminal during this connection?"],
                    related_exhibit_ids=["EXHIBIT_B"]
                ),
                EvidenceItem(
                    id="EXHIBIT_B",
                    title="Firewall Syslog & SHA-256 Hash Verification Report",
                    exhibit_label="Exhibit B — Digital Forensic Chain of Custody",
                    evidence_type=EvidenceType.DIAGRAM,
                    category="forensic_reports",
                    description="Forensic image analysis of the server intrusion logs and file transfer protocols.",
                    critical_fact="The digital forensics report lacks a Section 65B IT Act certificate and reveals SHA-256 hash mismatch between the seized drive and audit log.",
                    supports_side=LawyerSide.DEFENSE,
                    scene_spec={
                        "scene_type": "forensic_report",
                        "camera_label": "CYBER FORENSIC TELEMETRY",
                        "timestamp_display": "02:10 - 02:25",
                        "disclaimer": "Simulated Forensic Telecommunications & Hash Telemetry",
                        "key_moments": [
                            {"seconds": 2.0, "time_str": "02:14", "event": "SHA-256 Checksum: c4ca4238a0b923820dcc509a6f75849b", "is_key_moment": True},
                            {"seconds": 6.0, "time_str": "02:18", "event": "Hash verification mismatch with secondary copy", "is_key_moment": True}
                        ]
                    },
                    provenance="Cyber Forensic Investigation Laboratory",
                    reliability_notes="Hash integrity compromised during unsealed transport"
                ),
                EvidenceItem(
                    id="EXHIBIT_C",
                    title="Deposition of Chief Information Security Officer",
                    exhibit_label="Exhibit C — CISO Witness Deposition",
                    evidence_type=EvidenceType.STATEMENT,
                    category="witness_testimony",
                    description="Sworn statement from the company's security administrator regarding credential access rules and suspected data breach.",
                    critical_fact="Under cross-examination, the CISO admitted that root credentials were shared among four senior developers on an unencrypted Slack channel.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec={
                        "scene_type": "document_scan",
                        "camera_label": "WITNESS STATEMENT #CYB-01",
                        "timestamp_display": "RECORDED: DAY AFTER BREACH",
                        "disclaimer": "Simulated Judicial Deposition Transcript"
                    }
                ),
                EvidenceItem(
                    id="EXHIBIT_D",
                    title="Defendant Residential ISP & Geolocation Router Log",
                    exhibit_label="Exhibit D — Home Broadband Connection Record",
                    evidence_type=EvidenceType.STATEMENT,
                    category="documents",
                    description="Certified router connection logs from the defendant's home ISP showing network activity during the intrusion window.",
                    critical_fact="Defendant's home router shows zero outbound packet transmission exceeding 50 KB between 01:30 and 03:00 IST, contradicting claims of 40 GB data download.",
                    supports_side=LawyerSide.DEFENSE,
                    scene_spec={
                        "scene_type": "document_scan",
                        "camera_label": "ISP BROADBAND ROUTER LOG",
                        "timestamp_display": "01:30 - 03:00 IST",
                        "disclaimer": "Fictional ISP Digital Record"
                    }
                )
            ]

            witnesses = [
                WitnessStatement(
                    id="WITNESS_01",
                    witness_name="Vikramaditya Sen",
                    occupation="Chief Information Security Officer",
                    testimony="We detected an unauthorized SCP transfer of the core autonomous repository at 02:14 AM. The token used was traced to the accused's developer key.",
                    credibility_notes="Admitted that developer keys were stored on shared unencrypted repositories and not rotated after project reassignments.",
                    supports_side=LawyerSide.PLAINTIFF
                ),
                WitnessStatement(
                    id="WITNESS_02",
                    witness_name="Pooja Kulkarni",
                    occupation="Senior Infrastructure DevOps Engineer",
                    testimony="I reviewed the gateway firewall pings. The connection originated from a compromised Tor exit node, not the accused's domestic IP address. We observed similar probing attacks on three prior nights.",
                    credibility_notes="Independent technical witness with direct root access to NTP server logs.",
                    supports_side=LawyerSide.DEFENSE
                )
            ]

            timeline = [
                TimelineEvent(time="01:45:00", event="Automated port scan detected on port 22 (SSH) from external IP range."),
                TimelineEvent(time="02:14:02", event="SSH session authenticated using shared developer API token.", disputed_by="Prosecution attributes this to the accused."),
                TimelineEvent(time="02:14:07", event="File transfer initialized over encrypted tunnel to foreign relay."),
                TimelineEvent(time="02:18:30", event="Accused's personal workstation remains inactive in offline sleep mode.", disputed_by=None),
                TimelineEvent(time="02:30:00", event="Security alarm alerts incident response team.")
            ]

            hidden_truth = {
                "truth_verdict": "defense_innocent",
                "primary_at_fault": "Foreign Competitor Cyber Attack via Leaked API Token",
                "fault_split_plaintiff_pct": 30,
                "fault_split_defense_pct": 70,
                "key_contradiction": "The prosecution claims the accused downloaded 40 GB of proprietary neural models, but the accused's certified broadband log shows total upstream traffic of less than 2 MB during that entire night.",
                "reasoning": "The prosecution failed to establish the accused was the physical operator behind the shared API token. Hash discrepancies and absence of local data transfer corroborate reasonable doubt under IT Act jurisprudence."
            }

        elif domain == "property_dispute":
            scene_a = SceneAnimationSpec(
                scene_type="cctv_alley",
                camera_label=f"SUB-REGISTRAR OFFICE CORRIDOR — {loc.upper()}",
                timestamp_display="11:45:00 IST",
                weather_lighting="daylight",
                partial_reconstruction=True,
                disclaimer="Simulated Sub-Registrar Office Surveillance Feed",
                key_moments=[
                    SceneKeyMoment(seconds=2.0, time_str="11:45:02", event="Elderly donor escorted into registrar chamber by two beneficiaries", is_key_moment=False),
                    SceneKeyMoment(seconds=4.5, time_str="11:45:05", event="Donor appears physically unsteady and disoriented", is_key_moment=True),
                    SceneKeyMoment(seconds=7.0, time_str="11:45:07", event="Advocate presents pre-typed deed for thumb impression; no reading observed", is_key_moment=True, is_contradiction=True),
                    SceneKeyMoment(seconds=9.0, time_str="11:45:09", event="Party departs quickly before registrar official completes oral verification", is_key_moment=True)
                ],
                actors=[
                    SceneActor(name="Elderly Donor", role="Donor / Testator", color="#f59e0b", path="walks_in"),
                    SceneActor(name="Primary Beneficiary", role="Defendant", color="#ef4444", path="walks_in")
                ]
            )

            evidence = [
                EvidenceItem(
                    id="EXHIBIT_A",
                    title="Sub-Registrar Office CCTV Corridor Feed",
                    exhibit_label="Exhibit A — Registration Office Surveillance",
                    evidence_type=EvidenceType.VIDEO,
                    category="cctv_video",
                    description=f"Fixed surveillance video capturing the entry and departure of the donor and attesting witnesses at the Sub-Registrar office in {loc}.",
                    critical_fact="Surveillance footage reveals the donor was visibly incapacitated and the deed was stamped without oral reading of clauses required by registration manuals.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec=scene_a.model_dump(),
                    provenance="Certified copy from District Registrar Office",
                    reliability_notes="Footage certified with timecode stamp",
                    questions_for_cross_exam=["Did the Sub-Registrar personally interrogate the donor in camera?"]
                ),
                EvidenceItem(
                    id="EXHIBIT_B",
                    title="Registered Gift Deed (Sub-Registrar Folio No. 412/2026)",
                    exhibit_label="Exhibit B — Contested Instrument of Gift",
                    evidence_type=EvidenceType.DIAGRAM,
                    category="documents",
                    description="Original certified extract of the registered deed purporting to convey ancestral property.",
                    critical_fact="The instrument omits compulsory recital of acceptance by the donee during the donor's lifetime as mandated by Section 122 of Transfer of Property Act.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec={
                        "scene_type": "document_scan",
                        "camera_label": "DEED REGISTER SCAN",
                        "timestamp_display": "REGISTRATION #412/2026",
                        "disclaimer": "Simulated Conveyance Instrument Extract"
                    },
                    provenance="Sub-Registrar Records Department"
                ),
                EvidenceItem(
                    id="EXHIBIT_C",
                    title="Forensic Handwriting & Signature Examination Report",
                    exhibit_label="Exhibit C — Handwriting Expert Opinion",
                    evidence_type=EvidenceType.STATEMENT,
                    category="forensic_reports",
                    description="Scientific comparative analysis of the donor's admitted standard signatures versus questioned signatures on the gift deed.",
                    critical_fact="Expert analysis establishes significant tremors, pen lifts, and stroke hesitation inconsistent with the donor's admitted standard signatures.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec={
                        "scene_type": "forensic_report",
                        "camera_label": "FORENSIC DOCUMENT ANALYSIS",
                        "timestamp_display": "ANALYSIS COMPLETED",
                        "disclaimer": "Simulated Handwriting Telemetry"
                    }
                ),
                EvidenceItem(
                    id="EXHIBIT_D",
                    title="Sworn Deposition of Independent Attesting Witness",
                    exhibit_label="Exhibit D — Attesting Witness Deposition",
                    evidence_type=EvidenceType.STATEMENT,
                    category="witness_testimony",
                    description="Formal court testimony of the second attesting witness listed on the registered deed.",
                    critical_fact="Witness admitted under oath that he signed the document at a tea stall outside the office and never saw the donor sign in his presence, violating Section 68 Evidence Act.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec={
                        "scene_type": "document_scan",
                        "camera_label": "DEPOSITION #PROP-02",
                        "timestamp_display": "CIVIL TRIAL DAY 3",
                        "disclaimer": "Simulated Judicial Deposition Transcript"
                    }
                )
            ]

            witnesses = [
                WitnessStatement(
                    id="WITNESS_01",
                    witness_name="Dr. Harish Nayak",
                    occupation="Consulting Neurologist & Physician",
                    testimony="The donor was suffering from advanced cognitive impairment and dementia during the month of August. He lacked testamentary capacity to execute complex property conveyances.",
                    credibility_notes="Independent medical specialist with admitted hospital clinical records.",
                    supports_side=LawyerSide.PLAINTIFF
                ),
                WitnessStatement(
                    id="WITNESS_02",
                    witness_name="Manjunath Patil",
                    occupation="Licensed Document Writer / Scribe",
                    testimony="The donor came to my office with his nephew. He instructed me to draft the gift deed out of love and affection. He seemed fully aware of what he was doing.",
                    credibility_notes="Received financial drafting fee directly from the beneficiary defendant.",
                    supports_side=LawyerSide.DEFENSE
                )
            ]

            timeline = [
                TimelineEvent(time="10:30:00", event="Donor brought to Sub-Registrar precinct by beneficiary defendant."),
                TimelineEvent(time="11:15:00", event="Draft gift deed printed by licensed scribe without prior legal notice to other heirs."),
                TimelineEvent(time="11:45:05", event="Deed registered before Sub-Registrar.", disputed_by="Plaintiff disputes voluntary execution and free consent."),
                TimelineEvent(time="12:10:00", event="Attesting witness signs document outside the registrar chamber.", disputed_by="Defendant claims witness was present throughout."),
                TimelineEvent(time="15:00:00", event="Mutation application submitted immediately to Revenue Taluk office.")
            ]

            hidden_truth = {
                "truth_verdict": "plaintiff_wins",
                "primary_at_fault": "Beneficiary Nephew (Coercion and Undue Influence)",
                "fault_split_plaintiff_pct": 10,
                "fault_split_defense_pct": 90,
                "key_contradiction": "The attesting witness claimed under oath that he signed inside the registrar room, but the CCTV clearly records him sitting at an outside tea stall when the deed was entered into the register.",
                "reasoning": "Under Section 123 of Transfer of Property Act and Section 68 of Evidence Act, a gift deed must be attested by at least two witnesses in the presence of the donor. Failure to observe statutory attestation coupled with lack of cognitive consent nullifies the deed."
            }

        elif domain == "matrimonial_divorce_custody":
            evidence = [
                EvidenceItem(
                    id="EXHIBIT_A",
                    title="Certified Family Court Custody Petition & Interim Orders",
                    exhibit_label="Exhibit A — Family Court Record",
                    evidence_type=EvidenceType.STATEMENT,
                    category="documents",
                    description=f"Certified copy of original matrimonial petition and interim orders passed in Family Court, {loc}.",
                    critical_fact="Records establish that respondent has complied with all interim child maintenance deposits and school tuition fees without default.",
                    supports_side=LawyerSide.DEFENSE,
                    provenance="Family Court Registry"
                ),
                EvidenceItem(
                    id="EXHIBIT_B",
                    title="Child Welfare & Psychological Stability Assessment",
                    exhibit_label="Exhibit B — Welfare Assessment Report",
                    evidence_type=EvidenceType.STATEMENT,
                    category="forensic_reports",
                    description="Independent clinical evaluation of minor child's educational progress and psychological bonding with both parents.",
                    critical_fact="Evaluation report confirms child expresses equal emotional attachment to both parents and recommends shared parenting under Guardians and Wards Act.",
                    supports_side=LawyerSide.DEFENSE,
                    provenance="District Child Welfare & Protection Committee"
                ),
                EvidenceItem(
                    id="EXHIBIT_C",
                    title="Affidavit of Financial Assets and Living Accommodations",
                    exhibit_label="Exhibit C — Living Conditions & Assets Affidavit",
                    evidence_type=EvidenceType.DIAGRAM,
                    category="documents",
                    description="Sworn disclosure of residential accommodations, proximity to schools, and financial resources.",
                    critical_fact="Demonstrates respondent resides in a dedicated child-friendly home near the minor's primary school.",
                    supports_side=LawyerSide.DEFENSE,
                    provenance="Notarized Financial Disclosure"
                ),
                EvidenceItem(
                    id="EXHIBIT_D",
                    title="Preserved Parental Communication & Video Call Logs",
                    exhibit_label="Exhibit D — Electronic Communication Logs",
                    evidence_type=EvidenceType.DIAGRAM,
                    category="documents",
                    description="Certified digital messaging and video call records documenting weekly parental interactions.",
                    critical_fact="Logs disprove claims of parental alienation and demonstrate active, affectionate involvement with the child.",
                    supports_side=LawyerSide.DEFENSE,
                    provenance="Telecommunications and Messaging Archive"
                )
            ]

            witnesses = [
                WitnessStatement(
                    id="WITNESS_01",
                    witness_name="Dr. Radhika Sen",
                    occupation="Senior Child Psychologist & Counselor",
                    testimony="The minor child requires continuous emotional support from both parents. Depriving the child of paternal interaction would result in parental alienation syndrome.",
                    credibility_notes="Court-appointed independent child psychologist.",
                    supports_side=LawyerSide.DEFENSE
                ),
                WitnessStatement(
                    id="WITNESS_02",
                    witness_name="Pooja Sharma",
                    occupation="Petitioner / Mother",
                    testimony="As the primary caregiver since birth, I have handled every aspect of our child's daily routine, healthcare, and schooling. Moving custody would cause severe emotional trauma.",
                    credibility_notes="Petitioner asserting sole custodial rights.",
                    supports_side=LawyerSide.PLAINTIFF
                )
            ]

            timeline = [
                TimelineEvent(time="Year 1", event="Marriage solemnized under Hindu Marriage Act."),
                TimelineEvent(time="Year 3", event="Birth of minor child; parties reside in matrimonial home."),
                TimelineEvent(time="Year 5", event="Marital discord escalates; parties begin living separately."),
                TimelineEvent(time="Year 6 Month 2", event="Petitioner files petition for divorce and sole custody.", disputed_by="Respondent seeks shared joint guardianship."),
                TimelineEvent(time="Year 6 Month 6", event="Interim maintenance and bi-weekly visitation order issued by Family Court.")
            ]

            hidden_truth = {
                "truth_verdict": "defense_wins",
                "primary_at_fault": "Petitioner's Unilateral Denial of Visitation",
                "fault_split_plaintiff_pct": 20,
                "fault_split_defense_pct": 80,
                "key_contradiction": "The petitioner claimed the respondent completely abandoned the child, but school attendance records and WhatsApp logs prove the father attended parent-teacher meetings and paid all tuition fees.",
                "reasoning": "Under Sections 7 and 17 of Guardians and Wards Act and Supreme Court precedent in Gaurav Nagpal (2009) 1 SCC 42, welfare of the child is paramount and warrants shared parenting."
            }
        elif domain == "corporate_fraud":
            scene_a = SceneAnimationSpec(
                scene_type="cctv_alley",
                camera_label=f"PORT CUSTOMS BONDED WAREHOUSE — {loc.upper()}",
                timestamp_display="17:30:00 IST",
                weather_lighting="dim_neon",
                partial_reconstruction=True,
                disclaimer="Simulated Port Customs Clearance Surveillance Feed",
                key_moments=[
                    SceneKeyMoment(seconds=2.0, time_str="17:30:02", event="Container truck arrives at customs inspection bay", is_key_moment=False),
                    SceneKeyMoment(seconds=4.5, time_str="17:30:05", event="Customs officer inspects shipping seal; seal numbers differ from bill of lading", is_key_moment=True, is_contradiction=True),
                    SceneKeyMoment(seconds=7.0, time_str="17:30:07", event="Truck driver presents electronic customs gate pass signed with forged stamp", is_key_moment=True),
                    SceneKeyMoment(seconds=9.0, time_str="17:30:09", event="Consignment held; cargo contains industrial scrap instead of active pharmaceutical ingredients", is_key_moment=True)
                ],
                actors=[
                    SceneActor(name="Customs Inspector", role="Customs Official", color="#3b82f6", path="walks_in"),
                    SceneActor(name="Clearing Agent", role="Suspect Agent", color="#ef4444", path="walks_in")
                ]
            )

            evidence = [
                EvidenceItem(
                    id="EXHIBIT_A",
                    title="Port Customs Gate Surveillance Video",
                    exhibit_label="Exhibit A — Customs Inspection CCTV Feed",
                    evidence_type=EvidenceType.VIDEO,
                    category="cctv_video",
                    description=f"Surveillance recording at the Port container examination terminal in {loc}.",
                    critical_fact="Video records the clearing agent swapping shipping bills with a secondary folder before presenting paperwork to the inspector.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec=scene_a.model_dump(),
                    provenance="Port Authority Security Directorate",
                    reliability_notes="Time-synchronized video feed"
                ),
                EvidenceItem(
                    id="EXHIBIT_B",
                    title="Forensic Audit Ledger & Bank Wire Transfer Trail",
                    exhibit_label="Exhibit B — Forensic Accounting Audit",
                    evidence_type=EvidenceType.DIAGRAM,
                    category="forensic_reports",
                    description="Chartered Accountant forensic audit tracking circular bank routing through three shell entities.",
                    critical_fact="Letter of Credit disbursements totaling Rs. 14.8 Crores were routed to private accounts within 3 hours of loan drawdown.",
                    supports_side=LawyerSide.PLAINTIFF,
                    scene_spec={
                        "scene_type": "forensic_report",
                        "camera_label": "FINANCIAL FORENSIC TELEMETRY",
                        "timestamp_display": "TRANSACTION WINDOW",
                        "disclaimer": "Simulated Banking Forensic Ledger"
                    }
                ),
                EvidenceItem(
                    id="EXHIBIT_C",
                    title="Sworn Statement of Port Clearing & Forwarding Agent",
                    exhibit_label="Exhibit C — Clearing Agent Deposition",
                    evidence_type=EvidenceType.STATEMENT,
                    category="witness_testimony",
                    description="Judicial statement recorded under Section 164 CrPC detailing instructions received from company management.",
                    critical_fact="Agent testified that the director explicitly instructed him to bypass container weight checks using an expired customs seal.",
                    supports_side=LawyerSide.PLAINTIFF
                ),
                EvidenceItem(
                    id="EXHIBIT_D",
                    title="Commercial Purchase Orders & Supplier Counter-Letters",
                    exhibit_label="Exhibit D — Overseas Supplier Correspondence",
                    evidence_type=EvidenceType.STATEMENT,
                    category="documents",
                    description="Official email correspondence and certified SWIFT confirmations from the foreign manufacturer.",
                    critical_fact="Foreign manufacturer confirms they never received payment or shipped the active pharmaceutical ingredients listed in the letter of credit.",
                    supports_side=LawyerSide.PLAINTIFF
                )
            ]

            witnesses = [
                WitnessStatement(
                    id="WITNESS_01",
                    witness_name="Sunil Bhargava",
                    occupation="Senior Forensic Auditor (CA)",
                    testimony="Our audit revealed classic round-tripping of funds. The supplier companies listed on the invoices share identical registered addresses with the defendant's personal holding trust.",
                    credibility_notes="Statutory auditor appointed by consortium of lending banks.",
                    supports_side=LawyerSide.PLAINTIFF
                ),
                WitnessStatement(
                    id="WITNESS_02",
                    witness_name="Ashok Singhania",
                    occupation="Chief Financial Officer",
                    testimony="All disbursements were approved by the board under emergency supply contracts. The delays were entirely due to international shipping container crises and not fraudulent intent.",
                    credibility_notes="Co-defendant named in preliminary charge sheet.",
                    supports_side=LawyerSide.DEFENSE
                )
            ]

            timeline = [
                TimelineEvent(time="Day 1 10:00", event="Letter of Credit opened for Rs 14.8 Crores with nationalized bank consortium."),
                TimelineEvent(time="Day 3 14:30", event="Disbursement processed against electronic Bill of Lading."),
                TimelineEvent(time="Day 3 17:15", event="Funds transferred to third-party offshore account within 3 hours."),
                TimelineEvent(time="Day 7 17:30", event="Container intercepted at port customs with mismatched container seal.", disputed_by="Defense claims seal was damaged during maritime transit."),
                TimelineEvent(time="Day 8 11:00", event="SFIO and Bank Enforcement Directorate initiate forensic inquiry.")
            ]

            hidden_truth = {
                "truth_verdict": "plaintiff_wins",
                "primary_at_fault": "Executive Board / Defendant Promoter",
                "fault_split_plaintiff_pct": 15,
                "fault_split_defense_pct": 85,
                "key_contradiction": "Defense claimed container contents were swapped by pirates or rogue shippers at sea, but port weighing records at origin prove the container weighed 4 tons less than declared before it ever left port.",
                "reasoning": "Under Section 447 of the Companies Act, corporate fraud requires deceptive misrepresentation causing wrongful gain. The financial paper trail unequivocally proves fictitious billing."
            }

        else:
            scene_a = SceneAnimationSpec(
                scene_type="cctv_alley",
                camera_label=f"CAM-03: CRIME SCENE PASSAGE — {loc.upper()}",
                timestamp_display="23:14:00 IST",
                weather_lighting="night_rain",
                partial_reconstruction=True,
                disclaimer="Simulated Fictional Digital CCTV Reconstruction",
                key_moments=[
                    SceneKeyMoment(seconds=2.0, time_str="23:14:02", event="Motion sensor activates; dim alley light flickers", is_key_moment=False),
                    SceneKeyMoment(seconds=4.5, time_str="23:14:05", event="Dark-hooded figure enters camera angle from East; height approx 5'10\"", is_key_moment=True),
                    SceneKeyMoment(seconds=7.0, time_str="23:14:07", event="Figure pauses under awning; drops metallic object; face obscured by shadow", is_key_moment=True, is_contradiction=True),
                    SceneKeyMoment(seconds=9.0, time_str="23:14:09", event="Figure runs towards South exit; runner's gait shows athletic sprint without limp", is_key_moment=True)
                ],
                actors=[
                    SceneActor(name="Unidentified Figure", role="Suspect", color="#f59e0b", path="flees"),
                    SceneActor(name="Passerby (Witness)", role="Witness", color="#3b82f6", path="stationary")
                ]
            )

            evidence = [
                EvidenceItem(
                    id="EXHIBIT_A",
                    title=f"Security CCTV (Camera 03 - {loc})",
                    exhibit_label="Exhibit A — Alleyway Surveillance Feed",
                    evidence_type=EvidenceType.VIDEO,
                    category="cctv_video",
                    description=f"Fixed closed-circuit camera footage captured outside the incident premises in {loc}. Records movement between 23:14:00 and 23:14:10.",
                    critical_fact="CCTV reveals the fleeing figure possessed a rapid athletic gait and left gate at 23:14:09, while defendant suffers from a documented permanent leg impairment.",
                    supports_side=LawyerSide.DEFENSE,
                    scene_spec=scene_a.model_dump(),
                    provenance=f"Sub-Station Police Archive ({loc})",
                    reliability_notes="Frame rate verified; Section 65B certificate attached"
                ),
                EvidenceItem(
                    id="EXHIBIT_B",
                    title="Cellular Tower Triangulation & Telemetry Log",
                    exhibit_label="Exhibit B — Telecom Tower Telemetry",
                    evidence_type=EvidenceType.DIAGRAM,
                    category="forensic_reports",
                    description="Technical CDR log provided by local telecom operator tracking mobile device sector pings during the incident window.",
                    critical_fact="Mobile device was pinging a sector tower 3.2 km away only 3 minutes prior to the incident, making presence at the crime scene mathematically impossible.",
                    supports_side=LawyerSide.DEFENSE,
                    scene_spec={
                        "scene_type": "forensic_report",
                        "camera_label": "DIGITAL FORENSIC TELEMETRY",
                        "timestamp_display": "23:10 - 23:18",
                        "disclaimer": "Simulated Forensic Telecommunications Data"
                    }
                ),
                EvidenceItem(
                    id="EXHIBIT_C",
                    title="Sworn Deposition of Primary Eyewitness",
                    exhibit_label="Exhibit C — Eyewitness Deposition",
                    evidence_type=EvidenceType.STATEMENT,
                    category="witness_testimony",
                    description="Formal statement recorded under oath from the primary prosecution witness present nearby during the alleged incident.",
                    critical_fact="Witness initially claimed he identified defendant by face, but under cross-examination admitted street lighting was defective and he only saw a silhouette.",
                    supports_side=LawyerSide.PLAINTIFF
                ),
                EvidenceItem(
                    id="EXHIBIT_D",
                    title="Alibi Corroboration & Electronic Payment Receipt",
                    exhibit_label="Exhibit D — Store Transaction Receipt & Alibi",
                    evidence_type=EvidenceType.STATEMENT,
                    category="documents",
                    description="Time-stamped retail transaction receipt and sworn corroboration from an independent tea vendor near the railway station.",
                    critical_fact="Store receipt registers an in-person electronic UPI payment at 23:11:42 IST, corroborated by the shopkeeper's witness statement.",
                    supports_side=LawyerSide.DEFENSE
                )
            ]

            witnesses = [
                WitnessStatement(
                    id="WITNESS_01",
                    witness_name="Gopal Rao",
                    occupation="Night Watchman / Security Guard",
                    testimony="I heard raised voices near the alleyway around 11:15 PM. When I shone my torch, a person in dark clothing dashed past. I thought it looked like the accused, but it was raining heavily.",
                    credibility_notes="Eyewitness statement contains contradictions regarding light levels and exact distance.",
                    supports_side=LawyerSide.PLAINTIFF
                ),
                WitnessStatement(
                    id="WITNESS_02",
                    witness_name="Suresh Kumar",
                    occupation="Tea Stall Proprietor (Railway Circle)",
                    testimony="The defendant was standing at my stall having tea and settled his bill via UPI at 11:11 PM. He stayed there conversing until nearly 11:20 PM. He could not possibly have been at the market alleyway.",
                    credibility_notes="Independent third-party witness with digital electronic payment receipt corroboration.",
                    supports_side=LawyerSide.DEFENSE
                )
            ]

            timeline = [
                TimelineEvent(time="23:05:00", event="Defendant arrives at Suresh Kumar's tea stall near the railway circle."),
                TimelineEvent(time="23:11:42", event="Electronic payment recorded on tea stall cash register.", disputed_by=None),
                TimelineEvent(time="23:14:05", event="Unknown hooded individual observed on Exhibit A CCTV entering passage.", disputed_by="Prosecution argues this was the defendant."),
                TimelineEvent(time="23:14:09", event="Hooded individual sprints away towards South exit.", disputed_by=None),
                TimelineEvent(time="23:18:00", event="Police patrol summoned to incident location.")
            ]

            hidden_truth = {
                "truth_verdict": "defense_innocent",
                "primary_at_fault": "Unknown Third-Party Perpetrator",
                "fault_split_plaintiff_pct": 20,
                "fault_split_defense_pct": 80,
                "key_contradiction": "The prosecution's timeline assumes the defendant traversed 3.2 kilometers in under 2 minutes during heavy rain, which is physically impossible. The CCTV shows an athletic running gait, while defendant has a permanent ankle impairment.",
                "reasoning": "The evidence heavily substantiates the alibi. The CCTV figure's physical characteristics contradict the defendant's physical capability, and telecom tower handoffs corroborate the tea stall merchant's deposition."
            }

        return evidence, witnesses, timeline, hidden_truth

    @classmethod
    def _validate_and_normalize_consistency(
        cls, 
        evidence: List[EvidenceItem], 
        witnesses: List[WitnessStatement], 
        timeline: List[TimelineEvent],
        request_id: Optional[str] = None,
        case_id: Optional[str] = None
    ):
        """
        Stage 8: Cross-Document Consistency Validation.
        """
        exhibit_ids = set(e.id for e in evidence)
        for e in evidence:
            if e.related_exhibit_ids:
                e.related_exhibit_ids = [rid for rid in e.related_exhibit_ids if rid in exhibit_ids]

        try:
            timeline.sort(key=lambda t: t.time)
        except Exception:
            pass

        log_event(
            "INFO", 
            "consistency_validation", 
            request_id=request_id, 
            case_id=case_id, 
            exhibit_count=len(evidence),
            witness_count=len(witnesses),
            timeline_events=len(timeline)
        )

    @classmethod
    def regenerate_exhibit(
        cls, 
        case: CaseScenario, 
        exhibit_id: str, 
        instruction: Optional[str] = None,
        request_id: Optional[str] = None
    ) -> EvidenceItem:
        """
        Regenerates an individual exhibit grounded in the case's research dossier.
        """
        req_id = request_id or f"req_{uuid.uuid4().hex[:8]}"
        log_event(
            "INFO", 
            "exhibit_regeneration_started", 
            request_id=req_id, 
            case_id=case.id, 
            exhibit_id=exhibit_id,
            instruction=instruction[:60] if instruction else "standard_enhancement"
        )

        existing = next((e for e in case.evidence if e.id == exhibit_id), None)
        inst_text = instruction or "Enhance forensic clarity and evidentiary weight"

        new_title = f"{existing.title if existing else 'Exhibit'} (Revised)"
        new_critical_fact = f"Grounded Finding: {existing.critical_fact if existing else 'Verified evidence'} [Instruction applied: {inst_text[:60]}]"

        item = EvidenceItem(
            id=exhibit_id,
            title=new_title,
            exhibit_label=existing.exhibit_label if existing else f"Exhibit {exhibit_id}",
            evidence_type=existing.evidence_type if existing else EvidenceType.VIDEO,
            category=existing.category if existing else "cctv_video",
            description=f"{existing.description if existing else 'Case Exhibit'} — Updated with instruction: {inst_text}",
            source_url=existing.source_url if existing else None,
            poster_url=existing.poster_url if existing else None,
            timestamps=existing.timestamps if existing else [
                TimestampNote(time_str="00:03", seconds=3.0, description="Key action registered.", is_key_moment=True)
            ],
            supports_side=existing.supports_side if existing else LawyerSide.DEFENSE,
            critical_fact=new_critical_fact,
            scene_spec=existing.scene_spec if existing else None,
            provenance="Re-examined under judicial verification protocols",
            provenance_type=getattr(existing, "provenance_type", "ai_visual_reconstruction") if existing else "ai_visual_reconstruction",
            approval_status=getattr(existing, "approval_status", "approved") if existing else "approved",
            balanced_analysis=getattr(existing, "balanced_analysis", None) if existing else None,
            visual_asset_data=getattr(existing, "visual_asset_data", None) if existing else None,
            document_content=getattr(existing, "document_content", None) if existing else None,
            version=(getattr(existing, "version", 1) if existing else 1) + 1,
            reliability_notes="Updated per advocate instructions"
        )

        log_event(
            "INFO", 
            "exhibit_regeneration_completed", 
            request_id=req_id, 
            case_id=case.id, 
            exhibit_id=exhibit_id
        )
        return item
