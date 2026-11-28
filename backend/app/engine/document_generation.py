"""
Unified Document Generation Engine for COURTROOM AI.
Generates structured, case-specific simulated legal and forensic documents:
- Forensic Ballistics / Fingerprint / Digital Analysis Reports
- Sworn Witness Deposition Statements
- Registered Conveyance / Gift Deeds
- Medical Autopsy / Injury Examination Reports
- Digital Financial Ledgers / Wire Transfer Audits
- Vehicle Collision & Speed Telemetry Reports
- Legal Notices and Formal Correspondence

All documents maintain strict educational provenance disclaimers without fake seals or forged stamps.
"""
import os
from typing import Dict, Any, List, Optional
from datetime import datetime

from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

class DocumentGenerationService:
    DISCLAIMER_HEADER = (
        "══════════════════════════════════════════════════════════════════════════════\n"
        "  [NYAYA AI SIMULATED EXHIBIT — FOR VIRTUAL COURTROOM TRIAL SIMULATION ONLY]   \n"
        "      NOT AN OFFICIAL GOVERNMENT RECORD • CONTAINS SIMULATED PARTICULARS       \n"
        "══════════════════════════════════════════════════════════════════════════════\n\n"
    )

    @classmethod
    def generate_pdf_document(
        cls,
        text_content: str,
        output_pdf_path: str,
        title: str,
        subtitle: Optional[str] = None,
        is_simulated: bool = True
    ) -> str:
        """
        Compiles formatted document text into a legal PDF document using ReportLab.
        Ensures clear legal disclaimers, proper typography, and readable layout.
        """
        os.makedirs(os.path.dirname(output_pdf_path), exist_ok=True)
        doc = SimpleDocTemplate(
            output_pdf_path,
            pagesize=letter,
            rightMargin=45,
            leftMargin=45,
            topMargin=45,
            bottomMargin=45
        )

        styles = getSampleStyleSheet()
        banner_style = ParagraphStyle(
            'BannerStyle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7.5,
            leading=10,
            textColor=colors.HexColor('#991b1b') if is_simulated else colors.HexColor('#1e3a8a'),
            alignment=1
        )
        title_style = ParagraphStyle(
            'DocTitle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=13,
            leading=16,
            textColor=colors.HexColor('#0f172a'),
            alignment=1
        )
        sub_style = ParagraphStyle(
            'DocSub',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            leading=12,
            textColor=colors.HexColor('#475569'),
            alignment=1
        )
        body_style = ParagraphStyle(
            'DocBody',
            parent=styles['Normal'],
            fontName='Courier' if 'SYSLOG' in title or 'TELEMETRY' in title else 'Helvetica',
            fontSize=8.5,
            leading=12,
            textColor=colors.HexColor('#1e293b')
        )

        elements = []

        # Banner disclaimer
        banner_text = (
            "<b>[NYAYA AI SIMULATED EXHIBIT — FOR VIRTUAL COURTROOM TRIAL SIMULATION ONLY]</b><br/>"
            "NOT AN OFFICIAL GOVERNMENT RECORD • CONTAINS SIMULATED PARTICULARS"
            if is_simulated else
            "<b>[AUTHENTIC INDIAN JUDICIAL REPOSITORY RECORD • SECTION 74 PUBLIC DOCUMENT]</b><br/>"
            "VERIFIED PRIMARY RECORD OF PROCEEDINGS"
        )
        elements.append(Paragraph(banner_text, banner_style))
        elements.append(Spacer(1, 10))

        # Title and Subtitle
        elements.append(Paragraph(title.upper(), title_style))
        if subtitle:
            elements.append(Spacer(1, 4))
            elements.append(Paragraph(subtitle, sub_style))

        elements.append(Spacer(1, 8))
        elements.append(HRFlowable(width='100%', thickness=1.5, color=colors.HexColor('#d97706'), spaceAfter=12))

        # Body paragraphs
        lines = text_content.split('\n')
        # Skip original ASCII header if present
        start_idx = 0
        for i, line in enumerate(lines[:10]):
            if '═══' in line or 'NYAYA AI SIMULATED' in line:
                start_idx = i + 1

        filtered_lines = lines[start_idx:]
        current_chunk = []
        for line in filtered_lines:
            if not line.strip():
                if current_chunk:
                    chunk_text = "<br/>".join(current_chunk).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("&lt;br/&gt;", "<br/>")
                    elements.append(Paragraph(chunk_text, body_style))
                    elements.append(Spacer(1, 6))
                    current_chunk = []
            elif line.startswith('───') or line.startswith('═══'):
                if current_chunk:
                    chunk_text = "<br/>".join(current_chunk).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("&lt;br/&gt;", "<br/>")
                    elements.append(Paragraph(chunk_text, body_style))
                    current_chunk = []
                elements.append(HRFlowable(width='100%', thickness=0.8, color=colors.HexColor('#cbd5e1'), spaceAfter=8, spaceBefore=4))
            else:
                # bold headers
                clean_line = line.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                if clean_line.isupper() and len(clean_line) < 60:
                    clean_line = f"<b>{clean_line}</b>"
                elif clean_line.strip().startswith(('1.', '2.', '3.', '4.', '5.', '6.', '7.', '8.', '9.')):
                    clean_line = f"<b>{clean_line[:3]}</b>{clean_line[3:]}"
                current_chunk.append(clean_line)

        if current_chunk:
            chunk_text = "<br/>".join(current_chunk).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("&lt;br/&gt;", "<br/>")
            elements.append(Paragraph(chunk_text, body_style))

        # Build document
        doc.build(elements)
        return output_pdf_path

    @classmethod
    def generate_forensic_report(
        cls,
        case_title: str,
        case_number: str,
        location: str,
        subject: str,
        specimens: List[str],
        findings: List[str],
        limitations: List[str],
        examiner: str = "Dr. K. S. Murthy, Senior Scientific Officer (Forensic Science Laboratory)"
    ) -> str:
        date_str = datetime.utcnow().strftime("%d %B %Y")
        doc = [cls.DISCLAIMER_HEADER]
        doc.append(f"CENTRAL FORENSIC SCIENCE LABORATORY • STATE DIVISION, {location.upper()}\n")
        doc.append(f"REPORT REFERENCE NO: FSL/{case_number.replace(' ', '_')}/TECH-04\n")
        doc.append(f"DATE OF EXAMINATION: {date_str}\n")
        doc.append(f"MATTER / PROCEEDINGS: {case_title}\n")
        doc.append(f"SUBJECT OF ANALYSIS: {subject}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n\n")

        doc.append("1. EVIDENCE SPECIMENS RECEIVED & CHAIN OF CUSTODY:")
        for idx, s in enumerate(specimens, 1):
            doc.append(f"   [{idx}] Item Mark #{idx}: {s}")
        doc.append("\n2. SCIENTIFIC METHODOLOGY EMPLOYED:")
        doc.append("   • Instrumental Spectrophotometry and High-Precision Microscopic Comparison.")
        doc.append("   • Cryptographic SHA-256 Bitstream Hash Integrity Verification.")
        doc.append("   • Quantitative Calibration against Standard Bureau Specifications.\n")

        doc.append("3. LABORATORY FINDINGS & TEST RESULTS:")
        for idx, f in enumerate(findings, 1):
            doc.append(f"   ({chr(96 + idx)}) {f}")

        doc.append("\n4. SCIENTIFIC LIMITATIONS & INCONCLUSIVE PARAMETERS:")
        for idx, l in enumerate(limitations, 1):
            doc.append(f"   [!] Note #{idx}: {l}")

        doc.append("\n──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"PREPARED & CERTIFIED BY:\n{examiner}\n")
        doc.append(f"Designation: Senior Scientific Officer • Forensic Science Laboratory, {location}\n")
        doc.append("Status: Admitted for trial review under Section 45 / 65B Indian Evidence Act.\n")
        return "\n".join(doc)

    @classmethod
    def generate_witness_deposition(
        cls,
        case_title: str,
        case_number: str,
        location: str,
        witness_name: str,
        occupation: str,
        statement_text: str,
        critical_admissions: List[str],
        credibility_caveats: List[str]
    ) -> str:
        date_str = datetime.utcnow().strftime("%d %B %Y")
        doc = [cls.DISCLAIMER_HEADER]
        doc.append(f"IN THE COURT OF THE PRINCIPAL DISTRICT & SESSIONS JUDGE AT {location.upper()}\n")
        doc.append(f"PROCEEDING NO: {case_number} • {case_title}\n")
        doc.append(f"SWORN WITNESS DEPOSITION (RECORDED UNDER SECTION 164 CrPC / RELEVANT RULES)\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n\n")

        doc.append(f"DEPONENT: {witness_name}\nOCCUPATION: {occupation}\nRESIDENCE: {location}\nDATE RECORDED: {date_str}\n")
        doc.append("SOLEMN AFFIRMATION: Deponent states on solemn oath in the presence of the Court:\n\n")

        doc.append("DEPOSITION TESTIMONY:")
        doc.append(f"\"{statement_text.strip()}\"\n")

        if critical_admissions:
            doc.append("RECORDED ADMISSIONS ON CROSS-VERIFICATION:")
            for idx, a in enumerate(critical_admissions, 1):
                doc.append(f"  [{idx}] Deponent admits: {a}")

        if credibility_caveats:
            doc.append("\nOBSERVATIONS ON DEMEANOR & SIGHT/LIGHTING LIMITATIONS:")
            for idx, c in enumerate(credibility_caveats, 1):
                doc.append(f"  [!] Caveat #{idx}: {c}")

        doc.append("\n──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"RECORDED BY: Registrar / Judicial Officer, Sessions Court Division, {location}\n")
        return "\n".join(doc)

    @classmethod
    def generate_gift_deed_document(
        cls,
        case_title: str,
        donor_name: str,
        donee_name: str,
        property_desc: str,
        location: str,
        execution_date: str = "14 March 2024",
        registration_no: str = "MY-BOOK-I-4921/2024"
    ) -> str:
        doc = [cls.DISCLAIMER_HEADER]
        doc.append("REGISTERED DEED OF GIFT (CONVEYANCE OF IMMOVABLE PROPERTY)\n")
        doc.append("EXECUTED UNDER SECTIONS 122 & 123 OF THE TRANSFER OF PROPERTY ACT, 1882\n")
        doc.append(f"REGISTRATION SUB-DISTRICT: {location.upper()} • REGISTERED ENTRY NO: {registration_no}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n\n")

        doc.append(f"THIS INDENTURE OF GIFT made this {execution_date} between:\n")
        doc.append(f"DONOR: Sri/Smt. {donor_name}, residing at {location} (hereinafter called the 'DONOR')\n")
        doc.append(f"AND\n")
        doc.append(f"DONEE: Sri/Smt. {donee_name}, residing at {location} (hereinafter called the 'DONEE')\n\n")

        doc.append("OPERATIVE WITNESSETH:")
        doc.append("1. VOLUNTARY SETTLEMENT: The Donor, out of natural love, affection, and goodwill, "
                   "doth hereby convey, transfer and assign unto the Donee ALL THAT piece and parcel "
                   f"of immovable property described in the Schedule below.")
        doc.append("2. DELIVERY OF POSSESSION: The Donee hath on this date accepted the said gift and entered into constructive possession thereof.")
        doc.append("3. IRREVOCABLE CLAUSE: The Donor covenants that this gift is absolute, unconditional, and irrevocable under Section 126 of the Transfer of Property Act, 1882.\n")

        doc.append("SCHEDULE OF PROPERTY:")
        doc.append(f"ALL THAT piece and parcel of land/building situated at {property_desc}, {location}.")
        doc.append("Boundaries: North by Public Road; South by Sy. No. 48; East by Private Land; West by Municipal Drain.\n")

        doc.append("ATTESTING WITNESSES RECORD:")
        doc.append("1. Witness 1: R. Nagaraj (Signed before Sub-Registrar)")
        doc.append("2. Witness 2: S. Venkatesh (Attestation challenged by Claimant / Signatures examined)\n")

        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"REGISTERED AT THE OFFICE OF THE SUB-REGISTRAR, {location.upper()}.\n")
        return "\n".join(doc)

    @classmethod
    def generate_cyber_syslog_document(
        cls,
        case_title: str,
        origin_ip: str,
        target_server: str,
        timestamp_str: str,
        audit_events: List[str]
    ) -> str:
        doc = [cls.DISCLAIMER_HEADER]
        doc.append("DIGITAL FORENSIC INCIDENT LOG • SERVER SYSLOG AUDIT DUMP\n")
        doc.append("CERTIFIED UNDER SECTION 65B OF THE INDIAN EVIDENCE ACT, 1872 / BNSS\n")
        doc.append(f"HOST SYSTEM: {target_server} • INVESTIGATION: {case_title}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n\n")

        doc.append(f"AUDIT LOG EXTRACTION WINDOW: {timestamp_str}\n")
        doc.append(f"GATEWAY INGRESS IP: {origin_ip}\n\n")
        doc.append("TIMESTAMP (UTC)    FACILITY     EVENT TYPE            TELEMETRY DETAIL")
        doc.append("──────────────────────────────────────────────────────────────────────────────")
        for e in audit_events:
            doc.append(e)

        doc.append("\n──────────────────────────────────────────────────────────────────────────────\n")
        doc.append("HASH INTEGRITY: SHA-256 Checksum: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\n")
        doc.append("CERTIFYING AUTHORITY: Chief Information Security Officer (CISO) • Audit Division\n")
        return "\n".join(doc)

    @classmethod
    def generate_mvi_accident_report(
        cls,
        case_title: str,
        case_number: str,
        location: str,
        vehicle_reg: str,
        speed_estimate: str,
        brake_condition: str
    ) -> str:
        doc = [cls.DISCLAIMER_HEADER]
        doc.append(f"GOVERNMENT OF KARNATAKA / MOTOR VEHICLES DEPARTMENT")
        doc.append(f"FORM M.V.I. — TECHNICAL ACCIDENT INSPECTION REPORT (SEC. 136 M.V. ACT)")
        doc.append(f"CASE INQUIRY: {case_title} • CRIME NO: {case_number}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"1. VEHICLE REGISTRATION: {vehicle_reg}")
        doc.append(f"2. LOCUS OF INSPECTION: Traffic Police Station Premises, {location}")
        doc.append(f"3. DATE & TIME OF EXAMINATION: Post-Incident Immediate Inspection\n")
        doc.append("MECHANICAL EVALUATION & FINDINGS:")
        doc.append(f"• BRAKING MECHANISM: {brake_condition}")
        doc.append("• STEERING LINKAGE: Intact; free movement observed without mechanical seizure.")
        doc.append(f"• IMPACT SPEED ESTIMATION: Skid mark telemetry indicates pre-impact speed of {speed_estimate}.")
        doc.append("• HEADLIGHTS & ELECTRICALS: Right headlight crushed upon impact; left cluster operational.\n")
        doc.append("INSPECTION OFFICER CONCLUSION:")
        doc.append("The collision was not attributable to sudden mechanical breakdown or brake failure.")
        doc.append("Impact dynamics are consistent with failure to observe junction right-of-way.\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"INSPECTOR OF MOTOR VEHICLES • REGIONAL TRANSPORT OFFICE, {location.upper()}\n")
        return "\n".join(doc)

    @classmethod
    def generate_custody_welfare_report(
        cls,
        case_title: str,
        case_number: str,
        child_name: str,
        child_age: str,
        school_name: str,
        recommendation: str
    ) -> str:
        doc = [cls.DISCLAIMER_HEADER]
        doc.append("FAMILY COURT WELFARE & CHILD PSYCHOLOGICAL EVALUATION REPORT")
        doc.append("IN ACCORDANCE WITH GUARDIANS AND WARDS ACT, 1890 / HINDU MINORITY & GUARDIANSHIP ACT")
        doc.append(f"IN RE: CUSTODY OF MINOR {child_name.upper()} • PETITION NO: {case_number}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"1. SUBJECT MINOR: {child_name} (Age: {child_age} years)")
        doc.append(f"2. EDUCATIONAL INSTITUTION: {school_name}")
        doc.append("3. ASSESSMENT DOMAIN: Emotional bonding, developmental stability, and parental involvement.\n")
        doc.append("CLINICAL OBSERVATIONS:")
        doc.append("• Academic consistency and extracurricular participation remain stable under primary caregiving.")
        doc.append("• Minor expressed comfort and security in the existing educational and domestic routine.")
        doc.append(f"• WELFARE APPRAISAL: {recommendation}\n")
        doc.append("STATUTORY GUIDING PRINCIPLE:")
        doc.append("The paramount consideration remains the best welfare and psychological stability of the minor.\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append("COURT-APPOINTED CHILD WELFARE COUNSELOR • PRINCIPAL FAMILY COURT\n")
        return "\n".join(doc)

    @classmethod
    def generate_sfio_audit_report(
        cls,
        case_title: str,
        case_number: str,
        company_name: str,
        loan_amount: str,
        audit_findings: str
    ) -> str:
        doc = [cls.DISCLAIMER_HEADER]
        doc.append("SERIOUS FRAUD INVESTIGATION OFFICE (SFIO) • MINISTRY OF CORPORATE AFFAIRS")
        doc.append("STATUTORY FORENSIC AUDIT REPORT UNDER SECTION 212(14) OF THE COMPANIES ACT, 2013")
        doc.append(f"INQUIRY INTO THE AFFAIRS OF: {company_name.upper()} • REF: {case_number}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"1. SUBJECT ENTITY: {company_name}")
        doc.append(f"2. CREDIT FACILITY UNDER SCRUTINY: Working Capital Loan of {loan_amount}")
        doc.append("3. FORENSIC AUDIT FOCUS: Consignment billing and verification of genuine commercial trade.\n")
        doc.append("FORENSIC ACCOUNTING FINDINGS:")
        doc.append(f"{audit_findings}\n")
        doc.append("STATUTORY OFFENSE NOTED:")
        doc.append("Transactions constitute prima facie corporate fraud under Section 447 of the Companies Act, 2013.")
        doc.append("Manipulated bills of lading were utilized to deceive lending consortiums.\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append("ADDITIONAL DIRECTOR (FORENSIC AUDIT) • SFIO, REGIONAL HEADQUARTERS\n")
        return "\n".join(doc)

    @classmethod
    def generate_rtc_revenue_record(
        cls,
        case_title: str,
        location: str,
        survey_no: str,
        recorded_owners: str
    ) -> str:
        doc = [cls.DISCLAIMER_HEADER]
        doc.append("GOVERNMENT OF KARNATAKA • REVENUE DEPARTMENT")
        doc.append("RECORD OF RIGHTS, TENANCY AND CROPS (FORM NO. 16 - RTC / PAHALI)")
        doc.append(f"TALUK REVENUE OFFICE: {location.upper()} • SURVEY NO: {survey_no}\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append(f"1. SURVEY NUMBER & HLSA: {survey_no}")
        doc.append("2. TOTAL EXTENT: 3 Acres 20 Guntas (Dry Agricultural Land)")
        doc.append(f"3. RECORDED KHATEDARS / OWNERS: {recorded_owners}\n")
        doc.append("MUTATION & ENCUMBRANCE ENTRIES (COLUMN 11 & 12):")
        doc.append("• Entry M.R. No. 14/2018: Inheritance following demise of ancestral holder.")
        doc.append("• Entry M.R. No. 08/2021: Disputed mutation pursuant to registered gift deed; stays pending civil adjudication.")
        doc.append("• NATURE OF TENURE: Ancestral Coparcenary holding / Inam land.\n")
        doc.append("──────────────────────────────────────────────────────────────────────────────\n")
        doc.append("TAHSILDAR & REVENUE OFFICER • CERTIFIED COPY UNDER SEC 133 KLR ACT\n")
        return "\n".join(doc)
