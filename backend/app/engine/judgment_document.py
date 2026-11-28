import os
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime

logger = logging.getLogger(__name__)

class JudgmentDocumentGenerator:
    """
    Generates formal written Indian Court Judgment Decrees and downloadable reports (PDF and Markdown)
    for Stage 3 Judicial Adjudication.
    """

    @classmethod
    def generate_pdf_judgment(
        cls,
        case_title: str,
        case_number: str,
        standard_of_proof: str,
        winning_side: str,
        ruling_summary: str,
        explanation: str,
        issues: List[str],
        evaluated_evidence: List[Dict[str, Any]],
        statutes: List[str],
        uncertainties: List[str],
        session_id: str,
        output_dir: Optional[str] = None
    ) -> str:
        """
        Renders a formal legal judgment decree PDF using ReportLab.
        Returns the absolute filepath of the generated PDF.
        """
        if not output_dir:
            from ..api.custom_cases import UPLOAD_DIR
            output_dir = os.path.join(str(UPLOAD_DIR), "judgments")

        os.makedirs(output_dir, exist_ok=True)
        filename = f"judgment_{session_id}.pdf"
        filepath = os.path.join(output_dir, filename)

        try:
            from reportlab.lib.pagesizes import letter
            from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
            from reportlab.lib import colors

            doc = SimpleDocTemplate(
                filepath,
                pagesize=letter,
                rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40
            )
            styles = getSampleStyleSheet()

            # Custom legal typography
            header_style = ParagraphStyle(
                'CourtHeader',
                parent=styles['Heading1'],
                fontSize=14,
                leading=18,
                alignment=1, # Center
                fontName='Helvetica-Bold',
                textColor=colors.HexColor("#1A202C")
            )
            subtitle_style = ParagraphStyle(
                'CourtSubHeader',
                parent=styles['Normal'],
                fontSize=9,
                leading=12,
                alignment=1,
                fontName='Helvetica-Oblique',
                textColor=colors.HexColor("#4A5568")
            )
            section_title = ParagraphStyle(
                'SectionTitle',
                parent=styles['Heading2'],
                fontSize=11,
                leading=14,
                fontName='Helvetica-Bold',
                textColor=colors.HexColor("#2B6CB0"),
                spaceBefore=8,
                spaceAfter=4
            )
            body_style = ParagraphStyle(
                'BodyLegal',
                parent=styles['Normal'],
                fontSize=9,
                leading=13,
                fontName='Helvetica',
                textColor=colors.HexColor("#2D3748")
            )
            decree_style = ParagraphStyle(
                'DecreeBold',
                parent=styles['Normal'],
                fontSize=10,
                leading=14,
                fontName='Helvetica-Bold',
                textColor=colors.HexColor("#742A2A")
            )

            elements = []

            # 1. Judicial Header & National Seal
            elements.append(Paragraph("IN THE HIGH COURT OF JUDICATURE", header_style))
            elements.append(Paragraph("ORIGINAL JURISDICTION / ADJUDICATION DIVISION", subtitle_style))
            elements.append(Paragraph(f"CASE NO: {case_number}", subtitle_style))
            elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#2B6CB0"), spaceAfter=10))

            # 2. Case Details
            elements.append(Paragraph(f"<b>IN THE MATTER OF:</b> {case_title.upper()}", body_style))
            std_label = "Beyond Reasonable Doubt (Criminal Standard)" if standard_of_proof == "beyond_reasonable_doubt" else "Preponderance of Probabilities (Civil Standard)"
            elements.append(Paragraph(f"<b>STANDARD OF PROOF APPLIED:</b> {std_label}", body_style))
            elements.append(Paragraph(f"<b>DATE OF PRONOUNCEMENT:</b> {datetime.utcnow().strftime('%d %B %Y')}", body_style))
            elements.append(Spacer(1, 8))

            # 3. Adjudicated Issues
            elements.append(Paragraph("I. ISSUES ADJUDICATED", section_title))
            for idx, issue in enumerate(issues, start=1):
                elements.append(Paragraph(f"<b>Issue {idx}:</b> {issue}", body_style))
            elements.append(Spacer(1, 6))

            # 4. Evidentiary Record Considered
            elements.append(Paragraph("II. EVIDENCE EVALUATED & JUDICIAL WEIGHT", section_title))
            table_data = [["Exhibit", "Label", "Admissibility", "Judicial Weight", "Key Established Fact"]]
            for ev in evaluated_evidence[:5]:
                table_data.append([
                    ev.get("exhibit_id", ""),
                    Paragraph(ev.get("label", "")[:28], body_style),
                    ev.get("admissibility", "Admitted"),
                    f"{ev.get('judicial_weight', 70)}/100",
                    Paragraph(ev.get("key_fact", "")[:50] + "...", body_style)
                ])

            ev_table = Table(table_data, colWidths=[60, 140, 80, 75, 175])
            ev_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EDF2F7")),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor("#2D3748")),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 8),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E0")),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ]))
            elements.append(ev_table)
            elements.append(Spacer(1, 8))

            # 5. Statutory Principles Applied
            if statutes:
                elements.append(Paragraph("III. STATUTORY PRINCIPLES & GOVERNING PRECEDENT", section_title))
                for stat in statutes:
                    elements.append(Paragraph(f"• {stat}", body_style))
                elements.append(Spacer(1, 6))

            # 6. Judicial Findings & Final Decree
            elements.append(Paragraph("IV. JUDICIAL FINDINGS & FINAL DECREE", section_title))
            elements.append(Paragraph(f"<b>RULING:</b> {ruling_summary}", decree_style))
            elements.append(Spacer(1, 4))
            elements.append(Paragraph(f"<b>REASONING:</b> {explanation}", body_style))
            elements.append(Spacer(1, 6))

            # 7. Remaining Uncertainties
            if uncertainties:
                elements.append(Paragraph("V. EVIDENTIARY LIMITATIONS & NOTED UNCERTAINTIES", section_title))
                for unc in uncertainties:
                    elements.append(Paragraph(f"• {unc}", body_style))
                elements.append(Spacer(1, 8))

            # 8. Signature & Judicial Seal
            elements.append(HRFlowable(width="100%", thickness=0.8, color=colors.HexColor("#A0AEC0"), spaceAfter=8))
            elements.append(Paragraph("PRONOUNCED IN OPEN COURT • BY ORDER OF THE BENCH", subtitle_style))
            elements.append(Paragraph("Registrar General / Official Judicial Authenticator", subtitle_style))

            doc.build(elements)
            logger.info(f"Successfully generated judgment PDF decree at {filepath}")
            return filepath

        except Exception as exc:
            logger.error(f"Error rendering PDF judgment with ReportLab: {exc}")
            # Fallback to plain text file if ReportLab errors
            txt_path = filepath.replace(".pdf", ".txt")
            with open(txt_path, "w", encoding="utf-8") as f:
                f.write(f"COURT JUDGMENT DECREE: {case_title}\nCase No: {case_number}\nRuling: {ruling_summary}\n\n{explanation}\n")
            return txt_path

    @classmethod
    def generate_markdown_judgment(
        cls,
        case_title: str,
        case_number: str,
        standard_of_proof: str,
        winning_side: str,
        ruling_summary: str,
        explanation: str,
        issues: List[str],
        evaluated_evidence: List[Dict[str, Any]],
        statutes: List[str],
        uncertainties: List[str]
    ) -> str:
        """
        Renders a structured Markdown formatted legal judgment decree.
        """
        std_label = "Beyond Reasonable Doubt (Criminal Standard)" if standard_of_proof == "beyond_reasonable_doubt" else "Preponderance of Probabilities (Civil Standard)"
        lines = [
            f"# IN THE HIGH COURT OF JUDICATURE",
            f"### ORIGINAL JURISDICTION • CASE NO. {case_number}",
            f"**In the matter of:** {case_title}",
            f"**Standard of Proof Applied:** {std_label}",
            f"**Date:** {datetime.utcnow().strftime('%d %B %Y')}",
            "",
            "---",
            "",
            "## I. ISSUES ADJUDICATED",
        ]
        for idx, issue in enumerate(issues, start=1):
            lines.append(f"{idx}. {issue}")

        lines.extend([
            "",
            "## II. EVIDENCE CONSIDERED & ADMISSION WEIGHT",
            "| Exhibit | Description | Admissibility | Judicial Weight | Key Established Fact |",
            "| :--- | :--- | :--- | :---: | :--- |"
        ])
        for ev in evaluated_evidence:
            lines.append(f"| {ev.get('exhibit_id', '')} | {ev.get('label', '')} | {ev.get('admissibility', 'Admitted')} | {ev.get('judicial_weight', 70)}/100 | {ev.get('key_fact', '')} |")

        lines.extend([
            "",
            "## III. STATUTORY PRINCIPLES APPLIED",
        ])
        for stat in statutes:
            lines.append(f"- {stat}")

        lines.extend([
            "",
            "## IV. JUDICIAL FINDINGS & DECREE",
            f"### {ruling_summary}",
            f"{explanation}",
            "",
            "## V. EVIDENTIARY LIMITATIONS & NOTED UNCERTAINTIES"
        ])
        for unc in uncertainties:
            lines.append(f"- {unc}")

        lines.extend([
            "",
            "---",
            "*Pronounced in Open Virtual Court by Presiding Judicial AI.*"
        ])
        return "\n".join(lines)
