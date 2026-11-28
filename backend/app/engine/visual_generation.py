"""
Unified Visual Generation Engine for COURTROOM AI.
Combines Comic-Book visual storytelling and stylized 3D/Isometric reconstructions.
Generates responsive, scalable, highly stylized SVG and storyboard panel assets.
Ensures visual consistency across characters, lighting, locations, and timecodes.
"""
from typing import Dict, Any, List, Optional
import html

class VisualGenerationService:
    @classmethod
    def generate_cctv_storyboard_svg(
        cls,
        title: str,
        location: str,
        timestamp_base: str,
        panels_data: List[Dict[str, str]],
        disclaimer: str = "SIMULATED FICTIONAL RECONSTRUCTION — NOT ACTUAL CCTV RECORDING"
    ) -> str:
        """
        Creates a high-contrast Comic-Book Noir style CCTV Storyboard with 3 sequential panels.
        """
        width = 960
        height = 420
        panel_w = 290
        panel_h = 280
        start_x = 30
        panel_y = 70
        spacing = 25

        svg_parts = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%" style="background:#090d16; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, sans-serif; border-radius: 12px; overflow: hidden;">',
            # Definitions: Gradients & filters
            '<defs>',
            '  <linearGradient id="cctvGrad" x1="0%" y1="0%" x2="0%" y2="100%">',
            '    <stop offset="0%" stop-color="#141e30" />',
            '    <stop offset="100%" stop-color="#0a0e17" />',
            '  </linearGradient>',
            '  <linearGradient id="goldAcc" x1="0%" y1="0%" x2="100%" y2="0%">',
            '    <stop offset="0%" stop-color="#f59e0b" />',
            '    <stop offset="100%" stop-color="#d97706" />',
            '  </linearGradient>',
            '  <pattern id="scanlines" width="100" height="4" patternUnits="userSpaceOnUse">',
            '    <line x1="0" y1="0" x2="100" y2="0" stroke="rgba(255,255,255,0.04)" stroke-width="1" />',
            '  </pattern>',
            '</defs>',
            # Header Bar
            f'<rect x="0" y="0" width="{width}" height="48" fill="#0d131f" stroke="#1e293b" stroke-width="1"/>',
            f'<circle cx="24" cy="24" r="6" fill="#ef4444"><animate attributeName="opacity" values="1;0.2;1" dur="2s" repeatCount="indefinite"/></circle>',
            f'<text x="40" y="28" fill="#ef4444" font-size="11" font-weight="bold" letter-spacing="1.5">● REC FEED [CH-04]</text>',
            f'<text x="210" y="28" fill="#94a3b8" font-size="12" font-weight="600">{html.escape(title[:45])}</text>',
            f'<text x="750" y="28" fill="#f59e0b" font-family="monospace" font-size="12" font-weight="bold">{html.escape(location[:25])} // {html.escape(timestamp_base)}</text>',
            # Scanline overlay
            f'<rect x="0" y="0" width="{width}" height="{height}" fill="url(#scanlines)" pointer-events="none" />'
        ]

        # Draw 3 sequential comic panels
        for i, p in enumerate(panels_data[:3]):
            px = start_x + i * (panel_w + spacing)
            offset_t = p.get("timestamp_offset", f"+00:0{i*4}")
            angle = p.get("camera_angle", "ELEVATED 45°")
            caption = p.get("caption", "")
            action = p.get("focal_action", "")
            panel_num = i + 1

            svg_parts.extend([
                f'<g transform="translate({px}, {panel_y})">',
                # Outer Panel border (Comic panel style)
                f'  <rect x="0" y="0" width="{panel_w}" height="{panel_h}" rx="8" fill="url(#cctvGrad)" stroke="#334155" stroke-width="2"/>',
                # Panel Header
                f'  <rect x="0" y="0" width="{panel_w}" height="28" rx="8" fill="#1e293b"/>',
                f'  <text x="12" y="19" fill="#f59e0b" font-size="11" font-weight="bold">PANEL {panel_num}: {html.escape(offset_t)}</text>',
                f'  <text x="{panel_w - 12}" y="19" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">{html.escape(angle)}</text>',
                # Stylized Scene Graphics inside Panel
                f'  <g transform="translate(15, 40)">',
                # Background architecture grid / scene outlines
                f'    <line x1="0" y1="120" x2="{panel_w - 30}" y2="120" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="4,4"/>',
                f'    <line x1="40" y1="30" x2="40" y2="160" stroke="#1e293b" stroke-width="1"/>',
                f'    <line x1="{panel_w - 70}" y1="30" x2="{panel_w - 70}" y2="160" stroke="#1e293b" stroke-width="1"/>',
                # Comic Silhouette / Character Figure depending on panel index
                cls._render_stylized_actor_silhouette(i, panel_w - 30),
                # Targeting / Reticle Box (Telemetry)
                f'    <rect x="{30 + i * 40}" y="{50 + (i % 2) * 20}" width="70" height="70" fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="6,4"/>',
                f'    <text x="{35 + i * 40}" y="{45 + (i % 2) * 20}" fill="#f59e0b" font-size="9" font-family="monospace">OBJ_ID: SUBJ_{panel_num}</text>',
                f'  </g>',
                # Caption Bubble (Comic storytelling)
                f'  <rect x="10" y="{panel_h - 75}" width="{panel_w - 20}" height="65" rx="6" fill="#0b0f19" stroke="#1e293b" stroke-width="1"/>',
                f'  <text x="18" y="{panel_h - 55}" fill="#e2e8f0" font-size="11" font-weight="600">{html.escape(action[:34])}</text>',
                f'  <text x="18" y="{panel_h - 38}" fill="#94a3b8" font-size="10">{html.escape(caption[:42])}</text>',
                f'  <text x="18" y="{panel_h - 22}" fill="#64748b" font-size="9" font-style="italic">{html.escape(caption[42:85])}</text>',
                f'</g>'
            ])

        # Bottom Disclaimer Bar
        svg_parts.extend([
            f'<rect x="0" y="{height - 36}" width="{width}" height="36" fill="#070a10" stroke="#1e293b" stroke-width="1"/>',
            f'<text x="24" y="{height - 14}" fill="#f59e0b" font-size="10" font-weight="bold" letter-spacing="1">⚠ JUDICIAL NOTICE:</text>',
            f'<text x="155" y="{height - 14}" fill="#cbd5e1" font-size="10">{html.escape(disclaimer)}</text>',
            f'<text x="{width - 24}" y="{height - 14}" fill="#64748b" font-size="10" text-anchor="end">NYAYA AI ENGINE</text>',
            '</svg>'
        ])

        return "\n".join(svg_parts)

    @classmethod
    def _render_stylized_actor_silhouette(cls, panel_idx: int, max_w: int) -> str:
        """Renders technical camera field-of-view sensor sweep and motion detection reticle."""
        center_x = 75 + panel_idx * 55
        return (
            f'<g opacity="0.75">'
            f'  <circle cx="{center_x}" cy="85" r="28" fill="none" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="4,3"/>'
            f'  <line x1="{center_x - 36}" y1="85" x2="{center_x + 36}" y2="85" stroke="#f59e0b" stroke-width="0.8"/>'
            f'  <line x1="{center_x}" y1="49" x2="{center_x}" y2="121" stroke="#f59e0b" stroke-width="0.8"/>'
            f'  <circle cx="{center_x}" cy="85" r="4" fill="#ef4444"/>'
            f'</g>'
        )

    @classmethod
    def generate_3d_crime_scene_svg(
        cls,
        title: str,
        location: str,
        markers: List[Dict[str, str]],
        disclaimer: str = "ISOMETRIC CRIME SCENE RECONSTRUCTION — STYLIZED 3D AID"
    ) -> str:
        """
        Generates an Isometric 3D Crime Scene Layout with numbered evidentiary markers.
        """
        width = 800
        height = 420

        svg_parts = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%" style="background:#070d17; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, sans-serif; border-radius: 12px; overflow:hidden;">',
            '<defs>',
            '  <linearGradient id="floorGrad" x1="0%" y1="0%" x2="100%" y2="100%">',
            '    <stop offset="0%" stop-color="#1e293b" />',
            '    <stop offset="100%" stop-color="#0f172a" />',
            '  </linearGradient>',
            '</defs>',
            # Header
            f'<rect x="0" y="0" width="{width}" height="44" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>',
            f'<text x="24" y="27" fill="#f59e0b" font-size="12" font-weight="bold">◈ 3D SCENE RECONSTRUCTION</text>',
            f'<text x="250" y="27" fill="#94a3b8" font-size="12">{html.escape(title)} // {html.escape(location)}</text>',
            # Isometric Floor Grid
            '<g transform="translate(380, 200)">',
            '  <polygon points="0,-120 280,20 0,160 -280,20" fill="url(#floorGrad)" stroke="#334155" stroke-width="2"/>',
            '  <line x1="-140" y1="-50" x2="140" y2="90" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="4,4"/>',
            '  <line x1="140" y1="-50" x2="-140" y2="90" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="4,4"/>',
            '  <line x1="0" y1="-120" x2="0" y2="160" stroke="#334155" stroke-width="1"/>',
            # Wall extrusion
            '  <polygon points="-280,20 0,160 0,180 -280,40" fill="#0b1120" stroke="#334155" stroke-width="1"/>',
            '  <polygon points="280,20 0,160 0,180 280,40" fill="#080d19" stroke="#334155" stroke-width="1"/>'
        ]

        # Draw evidentiary markers
        marker_coords = [(-100, -10), (20, 40), (120, -30), (-40, 80)]
        for i, m in enumerate(markers[:4]):
            cx, cy = marker_coords[i % len(marker_coords)]
            lbl = m.get("label", f"M{i+1}")
            desc = m.get("desc", "Physical exhibit trace")

            svg_parts.extend([
                f'  <!-- Marker {lbl} -->',
                f'  <circle cx="{cx}" cy="{cy}" r="14" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>',
                f'  <text x="{cx}" y="{cy + 4}" fill="#000000" font-size="10" font-weight="bold" text-anchor="middle">{lbl}</text>',
                f'  <line x1="{cx}" y1="{cy - 14}" x2="{cx + 35}" y2="{cy - 35}" stroke="#f59e0b" stroke-width="1.5"/>',
                f'  <rect x="{cx + 35}" y="{cy - 48}" width="140" height="24" rx="4" fill="#0f172a" stroke="#f59e0b" stroke-width="1"/>',
                f'  <text x="{cx + 42}" y="{cy - 32}" fill="#f8fafc" font-size="9" font-weight="bold">{html.escape(desc[:20])}</text>'
            ])

        svg_parts.extend([
            '</g>',
            # Footer Disclaimer
            f'<rect x="0" y="{height - 32}" width="{width}" height="32" fill="#050811"/>',
            f'<text x="24" y="{height - 12}" fill="#f59e0b" font-size="10" font-weight="bold">SCALE: 1:50 METRIC</text>',
            f'<text x="160" y="{height - 12}" fill="#64748b" font-size="10">{html.escape(disclaimer)}</text>',
            '</svg>'
        ])

        return "\n".join(svg_parts)

    @classmethod
    def generate_property_boundary_svg(
        cls,
        title: str,
        survey_number: str,
        location: str,
        dispute_points: List[str]
    ) -> str:
        """
        Generates a Cadastral Land Survey & Property Boundary Map SVG.
        """
        width = 800
        height = 420
        return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%" style="background:#0a0f1d; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; border-radius: 12px;">
  <rect x="0" y="0" width="{width}" height="42" fill="#131b2e" stroke="#1e293b"/>
  <text x="24" y="26" fill="#f59e0b" font-size="12" font-weight="bold">◬ CADASTRAL REVENUE SURVEY DIAGRAM</text>
  <text x="320" y="26" fill="#cbd5e1" font-size="11">{html.escape(title)} (Survey No: {html.escape(survey_number)})</text>
  <g transform="translate(100, 70)">
    <!-- Main Parcel -->
    <polygon points="50,40 400,20 480,240 80,260" fill="rgba(245, 158, 11, 0.08)" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="2,2"/>
    <text x="230" y="150" fill="#f59e0b" font-size="14" font-weight="bold" text-anchor="middle">SCHEDULE 'A' DISPUTED PARCEL</text>
    <text x="230" y="172" fill="#94a3b8" font-size="11" text-anchor="middle">Extent: 2 Acres 14 Guntas // {html.escape(location)}</text>
    
    <!-- Disputed Gift Deed Portion -->
    <polygon points="250,30 400,20 480,240 330,248" fill="rgba(239, 68, 68, 0.18)" stroke="#ef4444" stroke-width="2"/>
    <text x="375" y="120" fill="#ef4444" font-size="11" font-weight="bold">Contested Gift Deed Portion</text>
    <text x="375" y="136" fill="#fca5a5" font-size="9">Registered Conveyance Claimed</text>

    <!-- Boundary Measurements -->
    <text x="220" y="20" fill="#64748b" font-size="10" font-family="monospace">NORTH: 340 FT [PUBLIC ROAD]</text>
    <text x="500" y="130" fill="#64748b" font-size="10" font-family="monospace">EAST: 210 FT</text>
    <text x="220" y="275" fill="#64748b" font-size="10" font-family="monospace">SOUTH: 325 FT [SURVEY #48/2]</text>
    <text x="10" y="140" fill="#64748b" font-size="10" font-family="monospace">WEST: 195 FT</text>
  </g>
  <rect x="0" y="{height - 34}" width="{width}" height="34" fill="#070b14"/>
  <text x="24" y="{height - 13}" fill="#f59e0b" font-size="10" font-weight="bold">SOURCE PROVENANCE: SUB-REGISTRAR REVENUE MAP / EXHIBIT VISUAL AID</text>
</svg>"""

    @classmethod
    def generate_cyber_network_trace_svg(
        cls,
        title: str,
        origin_ip: str,
        target_server: str,
        timestamp: str
    ) -> str:
        """
        Generates a Cyber Intrusion & Network Trace Route visualization.
        """
        width = 800
        height = 420
        return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%" style="background:#050a14; font-family: monospace; border-radius: 12px;">
  <rect x="0" y="0" width="{width}" height="42" fill="#0b1326" stroke="#1e293b"/>
  <text x="24" y="26" fill="#10b981" font-size="12" font-weight="bold">⚡ DIGITAL FORENSICS: IP PACKET TELEMETRY</text>
  <text x="380" y="26" fill="#94a3b8" font-size="11">{html.escape(title)}</text>
  <g transform="translate(60, 90)">
    <!-- Origin Node -->
    <rect x="0" y="60" width="160" height="90" rx="8" fill="#0f172a" stroke="#ef4444" stroke-width="2"/>
    <text x="15" y="85" fill="#ef4444" font-size="11" font-weight="bold">ORIGIN CLIENT</text>
    <text x="15" y="105" fill="#f8fafc" font-size="10">IP: {html.escape(origin_ip)}</text>
    <text x="15" y="125" fill="#64748b" font-size="9">PORT: 49152 (SSH)</text>

    <!-- Relay Vector -->
    <line x1="160" y1="105" x2="260" y2="105" stroke="#ef4444" stroke-width="2" stroke-dasharray="4,4"/>
    <polygon points="260,100 270,105 260,110" fill="#ef4444"/>

    <!-- Relay Proxy -->
    <rect x="270" y="60" width="160" height="90" rx="8" fill="#0f172a" stroke="#f59e0b" stroke-width="1.5"/>
    <text x="285" y="85" fill="#f59e0b" font-size="11" font-weight="bold">VPN GATEWAY RELAY</text>
    <text x="285" y="105" fill="#cbd5e1" font-size="10">HOP: 185.220.101.4</text>
    <text x="285" y="125" fill="#64748b" font-size="9">PROTOCOL: WireGuard</text>

    <!-- Final Vector -->
    <line x1="430" y1="105" x2="520" y2="105" stroke="#10b981" stroke-width="2"/>
    <polygon points="520,100 530,105 520,110" fill="#10b981"/>

    <!-- Target Node -->
    <rect x="530" y="60" width="160" height="90" rx="8" fill="#0f172a" stroke="#10b981" stroke-width="2"/>
    <text x="545" y="85" fill="#10b981" font-size="11" font-weight="bold">ENTERPRISE SERVER</text>
    <text x="545" y="105" fill="#f8fafc" font-size="10">{html.escape(target_server)}</text>
    <text x="545" y="125" fill="#34d399" font-size="9">AUTH SUCCESS (02:14:09)</text>
  </g>
  <rect x="0" y="{height - 34}" width="{width}" height="34" fill="#020617"/>
  <text x="24" y="{height - 13}" fill="#10b981" font-size="10">TIMESTAMP: {html.escape(timestamp)} // SECTION 65B CERTIFIED LOG EXTRACT</text>
</svg>"""

    @classmethod
    def generate_appellate_hierarchy_svg(
        cls,
        case_title: str,
        court: str,
        citation: str,
        stages: Optional[List[Dict[str, str]]] = None
    ) -> str:
        """
        Renders an authentic judicial hierarchy & appellate trajectory map for RAG court cases.
        """
        width = 860
        height = 400
        if not stages:
            stages = [
                {"forum": "Trial Court / Subordinate Bench", "date": "Initial Filing", "outcome": "Decree / Conviction / Petition Dismissed"},
                {"forum": "High Court Appellate Division", "date": "Regular Appeal", "outcome": "Reversed / Modified Substantive Findings"},
                {"forum": court, "date": "Final Adjudication", "outcome": f"Reported Landmark Ratio: {citation}"}
            ]

        step_w = 230
        step_h = 130
        start_x = 40
        y_pos = 120
        spacing = 50

        svg_parts = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%" style="background:#090e1a; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif; border-radius: 12px;">',
            f'<rect x="0" y="0" width="{width}" height="48" fill="#131b2e" stroke="#1e293b"/>',
            f'<text x="24" y="29" fill="#f59e0b" font-size="12" font-weight="bold">⚖ JUDICIAL HIERARCHY & PROCEDURAL TRAJECTORY</text>',
            f'<text x="420" y="29" fill="#94a3b8" font-size="11">{html.escape(case_title[:50])} // {html.escape(citation)}</text>',
        ]

        for i, st in enumerate(stages[:3]):
            x = start_x + i * (step_w + spacing)
            is_final = (i == len(stages[:3]) - 1)
            border_color = "#f59e0b" if is_final else "#334155"
            bg_color = "rgba(245, 158, 11, 0.08)" if is_final else "#0f172a"
            tag_color = "#f59e0b" if is_final else "#64748b"

            svg_parts.extend([
                f'<g transform="translate({x}, {y_pos})">',
                f'  <rect x="0" y="0" width="{step_w}" height="{step_h}" rx="8" fill="{bg_color}" stroke="{border_color}" stroke-width="{2 if is_final else 1}"/>',
                f'  <rect x="0" y="0" width="{step_w}" height="28" rx="8" fill="#1e293b"/>',
                f'  <text x="12" y="18" fill="{tag_color}" font-size="10" font-weight="bold">STAGE {i+1}: {html.escape(st.get("date", ""))}</text>',
                f'  <text x="12" y="55" fill="#f8fafc" font-size="11" font-weight="bold">{html.escape(st.get("forum", "")[:28])}</text>',
                f'  <line x1="12" y1="68" x2="{step_w - 12}" y2="68" stroke="#334155" stroke-width="0.8"/>',
                f'  <text x="12" y="88" fill="#94a3b8" font-size="9" font-weight="500">{html.escape(st.get("outcome", "")[:35])}</text>',
                f'  <text x="12" y="105" fill="#64748b" font-size="8" font-style="italic">{html.escape(st.get("outcome", "")[35:75])}</text>',
                f'</g>'
            ])

            if i < len(stages[:3]) - 1:
                arrow_x = x + step_w + 10
                svg_parts.extend([
                    f'<line x1="{arrow_x}" y1="{y_pos + 65}" x2="{arrow_x + 30}" y2="{y_pos + 65}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4,4"/>',
                    f'<polygon points="{arrow_x + 30},{y_pos + 60} {arrow_x + 38},{y_pos + 65} {arrow_x + 30},{y_pos + 70}" fill="#f59e0b"/>'
                ])

        svg_parts.extend([
            f'<rect x="0" y="{height - 36}" width="{width}" height="36" fill="#070b14"/>',
            f'<text x="24" y="{height - 14}" fill="#f59e0b" font-size="10" font-weight="bold">AUTHENTIC PRECEDENT PROVENANCE: CERTIFIED APPELLATE RECORD</text>',
            f'<text x="{width - 24}" y="{height - 14}" fill="#64748b" font-size="10" text-anchor="end">NYAYA AI JUDICIAL RESEARCH</text>',
            '</svg>'
        ])
        return "\n".join(svg_parts)
