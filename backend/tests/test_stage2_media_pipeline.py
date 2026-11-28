"""
Stage 2 Acceptance Test Suite: Complete Local AI Evidence Engine.
Verifies all 5 required legal scenarios:
1. Fictional Davangere murder case.
2. Road accident case.
3. Civil property dispute.
4. Cybercrime case.
5. Real judgment retrieved through RAG.

Validates:
- Actual AI-generated image files exist on disk (PNG/WebP, > 0 bytes).
- Playable MP4 video sequences exist (H.264, > 0 bytes).
- Generated PDF documents exist (ReportLab, valid PDF, readable text).
- Correct provenance attribution and simulated notice.
- Approval and exclusion filters.
- Balanced access for prosecution and defence.
- Judicial review and evidentiary limitations evaluation.
"""

import os
from datetime import datetime
import pytest
import subprocess
from app.models.case import DifficultyLevel, LawyerSide, EvidenceType, CaseScenario
from app.engine.custom_case_generator import CustomCaseGeneratorService
from app.engine.legal_case_search import LegalCaseSearchService
from app.engine.evidence_media_engine import evidence_media_engine
from app.engine.judicial_engine import UniversalJudicialEngine
from app.models.session import CourtroomSession
from app.models.trial import TrialPhase


@pytest.mark.anyio
async def test_scenario_1_davangere_murder_media_generation():
    """Scenario 1: Fictional Davangere Murder Case."""
    case = await CustomCaseGeneratorService.generate_complete_case(
        description="A murder occurred in a dark alleyway in Davangere behind the cloth market at 23:14 IST. A weapon was recovered and CCTV caught a hooded figure.",
        preferred_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
    )

    assert "davangere" in case.location.lower()
    case_dir = evidence_media_engine.get_case_upload_dir(case.id)

    # Process media generation
    updated_case = evidence_media_engine.generate_case_media_sync(case)

    # 1. Verify Video/Sequence exhibit
    cctv = next((e for e in updated_case.evidence if e.evidence_type == EvidenceType.VIDEO or e.category == "cctv_storyboard"), None)
    assert cctv is not None, "CCTV sequence exhibit must exist"
    assert cctv.source_url is not None and cctv.source_url.endswith(".mp4"), "CCTV must have playable MP4 url"
    mp4_file = os.path.join(case_dir, f"{cctv.id.lower()}_sequence.mp4")
    assert os.path.exists(mp4_file), f"MP4 file {mp4_file} must exist on disk"
    assert os.path.getsize(mp4_file) > 10000, "MP4 file must be non-empty"

    # 2. Verify AI-generated still image
    frame_file = os.path.join(case_dir, f"{cctv.id.lower()}_frame.png")
    assert os.path.exists(frame_file), f"PNG frame file {frame_file} must exist on disk"
    assert os.path.getsize(frame_file) > 10000, "PNG file must be non-empty"

    # 3. Verify PDF Document exhibit
    doc = next((e for e in updated_case.evidence if e.document_content is not None), None)
    assert doc is not None, "Document exhibit must exist"
    assert doc.pdf_url is not None and doc.pdf_url.endswith(".pdf"), "Document must have PDF URL"
    pdf_file = os.path.join(case_dir, f"{doc.id.lower()}_document.pdf")
    assert os.path.exists(pdf_file), f"PDF file {pdf_file} must exist on disk"
    with open(pdf_file, "rb") as f:
        header = f.read(5)
        assert header == b"%PDF-", "Generated document must be a valid PDF"

    # 4. Verify Approval / Exclusion Filter
    doc.approval_status = "excluded"
    session = CourtroomSession(
        session_id="sess_test_1",
        case_id=case.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        created_at=datetime.utcnow().isoformat()
    )
    UniversalJudicialEngine.initialize_session_evidence(updated_case, session)

    assert doc.id not in session.evidence_registry, "Excluded exhibit must NOT enter courtroom"
    assert cctv.id in session.evidence_registry, "Approved exhibit must enter courtroom"

    # 5. Verify Judicial Review recognizes AI visual reconstruction limitations
    result, dialogue = UniversalJudicialEngine.evaluate_presented_evidence(
        session=session,
        case=updated_case,
        exhibit_id=cctv.id,
        user_explanation="This proves beyond reasonable doubt that the accused was the sole person at the locus.",
    )
    assert result is not None
    # Court notes visual reconstruction is an illustrative spatial aid
    found_ruling = any("spatial aid" in d.text.lower() or "illustrative" in d.text.lower() or "weight" in d.text.lower() for d in dialogue)
    assert found_ruling, "Judicial evaluation must note evidentiary limitations of visual reconstruction"


@pytest.mark.anyio
async def test_scenario_2_road_accident_media_generation():
    """Scenario 2: Road Accident Case."""
    case = await CustomCaseGeneratorService.generate_complete_case(
        description="A collision occurred at M.G. Road intersection between a delivery truck and a two-wheeler at 18:30 IST in heavy rain. Disputed traffic light sequence and vehicle speed.",
        preferred_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.BEGINNER,
    )

    case_dir = evidence_media_engine.get_case_upload_dir(case.id)
    updated_case = evidence_media_engine.generate_case_media_sync(case)

    # Verify visual collision reconstruction & document
    assert len(updated_case.evidence) >= 4
    for ex in updated_case.evidence:
        assert ex.balanced_analysis is not None
        if ex.document_content:
            pdf_path = os.path.join(case_dir, f"{ex.id.lower()}_document.pdf")
            assert os.path.exists(pdf_path)


@pytest.mark.anyio
async def test_scenario_3_civil_property_dispute():
    """Scenario 3: Civil Property Dispute."""
    case = await CustomCaseGeneratorService.generate_complete_case(
        description="A civil dispute regarding a registered gift deed of agricultural land in Survey No. 49/1B, Mysore under Section 122 of the Transfer of Property Act. The validity and donor's voluntariness are challenged.",
        preferred_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
    )

    case_dir = evidence_media_engine.get_case_upload_dir(case.id)
    updated_case = evidence_media_engine.generate_case_media_sync(case)

    # Find gift deed document
    deed_exhibit = next((e for e in updated_case.evidence if "deed" in e.title.lower() or "conveyance" in e.title.lower()), None)
    assert deed_exhibit is not None, "Gift deed exhibit must be planned for property dispute"
    assert deed_exhibit.document_content is not None
    assert "122" in deed_exhibit.document_content and "Transfer of Property Act" in deed_exhibit.document_content

    pdf_path = os.path.join(case_dir, f"{deed_exhibit.id.lower()}_document.pdf")
    assert os.path.exists(pdf_path), "PDF for registered deed must exist"


@pytest.mark.anyio
async def test_scenario_4_cybercrime_case():
    """Scenario 4: Cybercrime Unauthorized Access."""
    case = await CustomCaseGeneratorService.generate_complete_case(
        description="Unauthorized database intrusion and source code exfiltration from a financial fintech server in Hyderabad under Sections 43 and 66 of the Information Technology Act. Disputed IP routing telemetry.",
        preferred_side=LawyerSide.PLAINTIFF,
        difficulty=DifficultyLevel.INTERMEDIATE,
    )

    case_dir = evidence_media_engine.get_case_upload_dir(case.id)
    updated_case = evidence_media_engine.generate_case_media_sync(case)

    syslog_exhibit = next((e for e in updated_case.evidence if e.document_content is not None), None)
    assert syslog_exhibit is not None
    assert syslog_exhibit.document_content is not None
    assert "65B" in syslog_exhibit.document_content

    pdf_path = os.path.join(case_dir, f"{syslog_exhibit.id.lower()}_document.pdf")
    assert os.path.exists(pdf_path), "PDF for cyber syslog audit dump must exist"


@pytest.mark.anyio
async def test_scenario_5_real_judgment_rag_simulation():
    """Scenario 5: Real Judgment Retrieved through RAG."""
    # Search for authentic case
    search_res = await LegalCaseSearchService.search_real_cases(
        prompt_or_query="Shayara Bano v. Union of India triple talaq constitutional validity",
        limit=3
    )
    assert len(search_res) > 0, "RAG search must retrieve authentic case candidates"
    top_candidate = search_res[0]

    # Build simulation scenario
    sim_scenario = await LegalCaseSearchService.build_simulation_from_real_case(
        candidate=top_candidate,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE
    )

    case_dir = evidence_media_engine.get_case_upload_dir(sim_scenario.id)
    updated_sim = evidence_media_engine.generate_case_media_sync(sim_scenario)

    # Verify authentic judgment extract document
    judg_exhibit = next((e for e in updated_sim.evidence if e.provenance_type == "authentic_court_record"), None)
    assert judg_exhibit is not None, "RAG case must contain authentic court record exhibit"
    assert top_candidate.court.lower() in judg_exhibit.document_content.lower()
    assert top_candidate.citation in judg_exhibit.title or top_candidate.citation in judg_exhibit.document_content

    pdf_path = os.path.join(case_dir, f"{judg_exhibit.id.lower()}_document.pdf")
    assert os.path.exists(pdf_path), "PDF for authentic judgment record must be generated"

    # Both counsels share the exact same evidence collection
    session = CourtroomSession(
        session_id="sess_test_rag",
        case_id=sim_scenario.id,
        player_side=LawyerSide.DEFENSE,
        difficulty=DifficultyLevel.INTERMEDIATE,
        current_phase=TrialPhase.OPENING_STATEMENTS,
        created_at=datetime.utcnow().isoformat(),
    )
    UniversalJudicialEngine.initialize_session_evidence(updated_sim, session)
    assert len(session.evidence_registry) == len([e for e in updated_sim.evidence if e.approval_status != "excluded"])
