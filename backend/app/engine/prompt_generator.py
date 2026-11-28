"""
Dynamic AI Visual Prompt Generator for COURTROOM AI.
Extracts case type, location, parties, timeline, disputed facts, and environmental details,
and generates multi-frame connected visual prompts for each animated exhibit.
Integrates with Gemini when available, with reliable case-grounded synthesis fallback.
"""

import json
import logging
import re
import time
import uuid
from typing import Any, Dict, List, Optional

from ..config import settings
from ..logger import log_event
from ..models.case import CaseScenario, EvidenceItem, LawyerSide

logger = logging.getLogger("courtroom.prompt_generator")


class DynamicVisualPromptGenerator:
    @classmethod
    def generate_exhibit_prompt_plan(
        cls,
        case: CaseScenario,
        exhibit: EvidenceItem,
        frame_count: int = 3,
        request_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Generates connected multi-frame prompts for an animated evidence exhibit,
        strictly derived from the canonical case facts.
        """
        req_id = request_id or f"pgen_{uuid.uuid4().hex[:6]}"
        dom = (case.incident_type or "").lower()
        title = case.title or "Legal Dispute"
        loc = case.location or "Urban Jurisdiction"
        weather = case.weather or "Clear atmospheric conditions"
        summary = case.summary or ""
        crit_fact = exhibit.critical_fact or exhibit.description or ""
        disputed = case.disputed_facts[0] if getattr(case, "disputed_facts", None) and case.disputed_facts else crit_fact

        # Canonical Predefined Cases Handler: guarantees exact facts, characters, and events
        predefined_plan = cls._build_predefined_case_frames(case, exhibit)
        if predefined_plan:
            return predefined_plan

        # Determine visual reconstruction type based on legal domain
        if any(w in dom for w in ["murder", "homicide", "kill", "assault", "crime"]):
            visual_type = "Animated Crime Scene Reconstruction"
            domain_key = "murder"
        elif any(w in dom for w in ["property", "partition", "gift", "land", "boundary", "encroachment"]):
            visual_type = "Animated Land Survey & Boundary Reconstruction"
            domain_key = "property"
        elif any(w in dom for w in ["cyber", "server", "hack", "data", "it_act", "telemetry"]):
            visual_type = "Animated Digital Intrusion & Systems Telemetry"
            domain_key = "cyber"
        elif any(w in dom for w in ["accident", "collision", "vehicle", "crash", "mact"]):
            visual_type = "Animated Collision Sequence & Vector Reconstruction"
            domain_key = "accident"
        elif any(w in dom for w in ["custody", "child", "guardianship", "welfare"]):
            visual_type = "Animated Living Environment & Welfare Appraisal"
            domain_key = "custody"
        elif any(w in dom for w in ["fraud", "corporate", "consignment", "customs", "bank"]):
            visual_type = "Animated Consignment Logistics & Cargo Verification"
            domain_key = "fraud"
        else:
            visual_type = "Animated Locus In Quo Reconstruction"
            domain_key = "general"

        sequence_id = f"SEQ_{case.id[:10]}_{exhibit.id.lower()}_{uuid.uuid4().hex[:4]}"

        # Attempt Gemini prompt generation if configured
        gemini_plan = None
        if settings.GEMINI_API_KEY and len(settings.GEMINI_API_KEY.strip()) > 5:
            gemini_plan = cls._generate_with_gemini(
                case=case,
                exhibit=exhibit,
                visual_type=visual_type,
                frame_count=frame_count,
                request_id=req_id
            )

        if gemini_plan and len(gemini_plan.get("frames", [])) >= frame_count:
            gemini_plan["sequence_id"] = sequence_id
            gemini_plan["visual_type"] = visual_type
            return gemini_plan

        # Reliable Case-Grounded Synthesis (produces authentic, distinct prompts per domain & location)
        frames = cls._synthesize_domain_frames(
            domain_key=domain_key,
            loc=loc,
            weather=weather,
            title=title,
            crit_fact=crit_fact,
            disputed=disputed,
            summary=summary,
            frame_count=frame_count
        )

        return {
            "case_id": case.id,
            "exhibit_id": exhibit.id,
            "visual_type": visual_type,
            "sequence_id": sequence_id,
            "frames": frames,
        }

    @classmethod
    def generate_refined_exhibit_prompt_plan(
        cls,
        case: CaseScenario,
        exhibit: EvidenceItem,
        instruction: str,
        previous_plan: Optional[Dict[str, Any]] = None,
        stock_refs: Optional[List[Dict[str, Any]]] = None,
        request_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Synthesizes a refined multi-frame prompt plan by combining:
        1. Canonical case facts, characters, and timeline
        2. Existing exhibit context & previous prompt plan
        3. User's refinement instructions (e.g. lighting, distance, camera angle)
        4. Stock reference scene context
        """
        req_id = request_id or f"pgen_ref_{uuid.uuid4().hex[:6]}"
        visual_type = (previous_plan.get("visual_type") if previous_plan else None) or "Refined Animated Reconstruction"

        # Attempt Gemini synthesis first
        gemini_plan = None
        if settings.GEMINI_API_KEY and len(settings.GEMINI_API_KEY.strip()) > 5:
            gemini_plan = cls._generate_refinement_with_gemini(
                case=case,
                exhibit=exhibit,
                instruction=instruction,
                previous_plan=previous_plan,
                stock_refs=stock_refs,
                visual_type=visual_type,
                request_id=req_id,
            )

        if gemini_plan and len(gemini_plan.get("frames", [])) >= 3:
            return {
                "case_id": case.id,
                "exhibit_id": exhibit.id,
                "visual_type": visual_type,
                "sequence_id": f"SEQ_REFINED_{case.id[:8]}_{exhibit.id.lower()}_{uuid.uuid4().hex[:4]}",
                "refinement_instruction": instruction,
                "frames": gemini_plan["frames"],
            }

        # Case-grounded synthesis fallback incorporating user instructions
        refined_frames = cls._synthesize_refined_frames(
            case=case,
            exhibit=exhibit,
            instruction=instruction,
            previous_plan=previous_plan,
            stock_refs=stock_refs,
        )

        return {
            "case_id": case.id,
            "exhibit_id": exhibit.id,
            "visual_type": visual_type,
            "sequence_id": f"SEQ_REFINED_{case.id[:8]}_{exhibit.id.lower()}_{uuid.uuid4().hex[:4]}",
            "refinement_instruction": instruction,
            "frames": refined_frames,
        }

    @classmethod
    def _generate_refinement_with_gemini(
        cls,
        case: CaseScenario,
        exhibit: EvidenceItem,
        instruction: str,
        previous_plan: Optional[Dict[str, Any]],
        stock_refs: Optional[List[Dict[str, Any]]],
        visual_type: str,
        request_id: str,
    ) -> Optional[Dict[str, Any]]:
        """Invokes Gemini API to generate refined, multi-frame image prompts reflecting user instructions."""
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(
                api_key=settings.GEMINI_API_KEY,
                http_options=types.HttpOptions(timeout=10000)
            )

            prev_f_desc = ""
            if previous_plan and "frames" in previous_plan:
                for f in previous_plan["frames"]:
                    prev_f_desc += f"\n- Frame {f.get('frame_number', 1)}: {f.get('prompt', '')}"
            else:
                canonical = cls._build_predefined_case_frames(case, exhibit)
                if canonical and "frames" in canonical:
                    for f in canonical["frames"]:
                        prev_f_desc += f"\n- Frame {f.get('frame_number', 1)}: {f.get('prompt', '')}"

            ref_desc = ""
            if stock_refs:
                for r in stock_refs:
                    ref_desc += f"\n- Reference Image: {r.get('filename')} (Scene: {r.get('scene_type')})"

            prompt = f"""
You are an expert forensic legal visualizer and generative AI prompt engineer for Indian judicial proceedings.
A lawyer has requested a visual REFINEMENT of an existing 3-frame animated evidence exhibit.

CASE DETAILS:
- Title: {case.title}
- Domain: {case.incident_type}
- Location: {case.location}
- Weather / Atmosphere: {case.weather}
- Exhibit: {exhibit.id} — {exhibit.title}
- Critical Fact: {exhibit.critical_fact}

PREVIOUS FRAME PROMPTS:{prev_f_desc or "Standard establishing reconstruction sequence."}

STOCK IMAGE CONDITIONING REFERENCE:{ref_desc or "Authentic scene reference matching location."}

USER REFINEMENT INSTRUCTIONS:
"{instruction}"

CRITICAL RULES:
1. You MUST apply the user's requested visual changes (e.g. lighting adjustments, CCTV camera clarity, distance between subjects, angle, focal focus) across all 3 frames.
2. Maintain strict factual consistency with the underlying case facts and legal principles.
3. Every frame prompt MUST describe a photorealistic, authentic scene suitable for Stable Diffusion / LCM.
4. Style: Authentic forensic documentary photography, CCTV recording, or dashcam telemetry. NO cartoon or plastic figures.
5. Return JSON ONLY with format:
{{
  "visual_type": "{visual_type}",
  "frames": [
    {{
      "frame_number": 1,
      "scene_description": "Short explanation of how this frame incorporates user refinement",
      "prompt": "Detailed positive prompt for Stable Diffusion (incorporating refinement, camera angle, lighting, 8k raw photo)",
      "negative_prompt": "blurry, low quality, cartoon, anime, 3d render, plastic, fake, saturated, stick figures, watermark"
    }},
    {{
      "frame_number": 2,
      "scene_description": "Short explanation of frame 2 refinement",
      "prompt": "Detailed positive prompt for frame 2",
      "negative_prompt": "blurry, low quality, cartoon, anime, 3d render, plastic, fake, saturated, stick figures, watermark"
    }},
    {{
      "frame_number": 3,
      "scene_description": "Short explanation of frame 3 refinement",
      "prompt": "Detailed positive prompt for frame 3",
      "negative_prompt": "blurry, low quality, cartoon, anime, 3d render, plastic, fake, saturated, stick figures, watermark"
    }}
  ]
}}
"""
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.3,
                    max_output_tokens=1200
                )
            )
            if resp.text:
                data = json.loads(resp.text.strip())
                if "frames" in data and isinstance(data["frames"], list) and len(data["frames"]) >= 3:
                    return data
        except Exception as e:
            logger.warning("Gemini refinement prompt generation notice: %s. Using grounded domain synthesis.", e)
            return None

    @classmethod
    def _synthesize_refined_frames(
        cls,
        case: CaseScenario,
        exhibit: EvidenceItem,
        instruction: str,
        previous_plan: Optional[Dict[str, Any]],
        stock_refs: Optional[List[Dict[str, Any]]],
    ) -> List[Dict[str, Any]]:
        """Grounded synthesis fallback that integrates user instructions directly into positive/negative prompts."""
        base_plan = previous_plan or cls._build_predefined_case_frames(case, exhibit)
        base_frames = (base_plan.get("frames") if base_plan else None) or []
        common_neg = "blurry, low quality, distorted, cartoon, anime, 3d render, plastic, fake, stick figures, oversaturated"

        # Extract refinement modifiers from instruction
        instr_clean = instruction.strip()
        modifiers: List[str] = []
        instr_lower = instr_clean.lower()

        if any(w in instr_lower for w in ["dark", "dim", "shadow", "night", "darker"]):
            modifiers.append("dim dramatic low-key lighting, deep shadows, atmospheric ambient falloff")
        if any(w in instr_lower for w in ["bright", "sun", "daylight", "clear"]):
            modifiers.append("bright direct daylight, crisp illumination, high visibility")
        if any(w in instr_lower for w in ["cctv", "camera", "lens", "surveillance", "angle"]):
            modifiers.append("authentic high-mount security camera casing clearly visible in frame edge, wide-angle surveillance optical distortion")
        if any(w in instr_lower for w in ["distance", "far", "gap", "space", "further"]):
            modifiers.append("increased physical separation distance between focal subjects, wide spatial depth of field")
        if any(w in instr_lower for w in ["close", "zoom", "tight"]):
            modifiers.append("telephoto forensic crop, tight focal isolation on critical evidentiary detail")

        refinement_clause = f"Refined perspective: {instr_clean}. " + (", ".join(modifiers) if modifiers else "enhanced forensic clarity")

        if base_frames and len(base_frames) >= 3:
            refined_frames = []
            for f in base_frames:
                f_num = f.get("frame_number", 1)
                orig_prompt = f.get("prompt", "")
                orig_desc = f.get("scene_description", "")
                # Clean any previous refinement text so instructions do not endlessly concatenate
                if ", Refined perspective:" in orig_prompt:
                    orig_prompt = orig_prompt.split(", Refined perspective:")[0]
                if " (Refined:" in orig_desc:
                    orig_desc = orig_desc.split(" (Refined:")[0]

                # Inject user refinement clause into the positive prompt
                new_prompt = f"{orig_prompt}, {refinement_clause}, sharp focus, documentary realism, 4k"
                new_desc = f"{orig_desc} (Refined: {instr_clean})"
                refined_frames.append({
                    "frame_number": f_num,
                    "scene_description": new_desc,
                    "prompt": new_prompt,
                    "negative_prompt": f.get("negative_prompt", common_neg),
                })
            return refined_frames

        # Fallback if no base frames exist
        loc = case.location or "Court Jurisdiction"
        return [
            {
                "frame_number": 1,
                "scene_description": f"Establishing view of {loc} incorporating user refinement: {instr_clean}",
                "prompt": f"Forensic surveillance establishing view of {loc}, {refinement_clause}, documentary photography, 4k",
                "negative_prompt": common_neg,
            },
            {
                "frame_number": 2,
                "scene_description": f"Mid-range tracking movement incorporating user refinement: {instr_clean}",
                "prompt": f"Surveillance camera tracking view in {loc}, {refinement_clause}, realistic documentary photography",
                "negative_prompt": common_neg,
            },
            {
                "frame_number": 3,
                "scene_description": f"Critical evidentiary detail in {loc} incorporating user refinement: {instr_clean}",
                "prompt": f"Close forensic investigation view in {loc}, {refinement_clause}, sharp detail, authentic evidence photo",
                "negative_prompt": common_neg,
            }
        ]

    @classmethod
    def _generate_with_gemini(
        cls,
        case: CaseScenario,
        exhibit: EvidenceItem,
        visual_type: str,
        frame_count: int,
        request_id: str
    ) -> Optional[Dict[str, Any]]:
        """Invokes Gemini API to generate contextual, multi-frame image prompts."""
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(
                api_key=settings.GEMINI_API_KEY,
                http_options=types.HttpOptions(timeout=10000)
            )

            prompt = f"""
You are an expert forensic legal visualizer and generative AI prompt engineer for Indian judicial proceedings.
Generate {frame_count} sequential, highly consistent image-generation prompts for a local Stable Diffusion / LCM model.

CASE DETAILS:
- Title: {case.title}
- Domain / Offense: {case.incident_type}
- Location: {case.location}
- Weather / Atmosphere: {case.weather}
- Case Summary: {case.summary}
- Exhibit: {exhibit.id} — {exhibit.title}
- Critical Fact: {exhibit.critical_fact}
- Visual Type: {visual_type}

RULES:
1. Every frame prompt MUST describe a photorealistic, authentic scene strictly matching the case location, facts, and weather.
2. Frame 1: Wide establishing scene of the locus / environment.
3. Frame 2: Mid-range tracking / focal movement or spatial alignment.
4. Frame 3: Key evidentiary focal point / critical forensic detail.
5. Maintain strict visual consistency across all frames (same environment, lighting, objects).
6. Do NOT generate cartoon or blue stick figures. Style must be photorealistic documentary photography.
7. Return JSON ONLY with format:
{{
  "visual_type": "{visual_type}",
  "frames": [
    {{
      "frame_number": 1,
      "scene_description": "Short explanation of intended visual scene",
      "prompt": "Detailed positive prompt for Stable Diffusion (subject, environment, camera angle, lighting, 8k raw photo)",
      "negative_prompt": "blurry, low quality, cartoon, anime, 3d render, plastic, fake, saturated, stick figures, watermark"
    }}
  ]
}}
"""
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.3,
                    max_output_tokens=1000
                )
            )
            if resp.text:
                data = json.loads(resp.text.strip())
                if "frames" in data and isinstance(data["frames"], list):
                    return data
        except Exception as e:
            logger.warning("Gemini visual prompt generation notice: %s. Using grounded domain synthesis.", e)
            return None

    @classmethod
    def _synthesize_domain_frames(
        cls,
        domain_key: str,
        loc: str,
        weather: str,
        title: str,
        crit_fact: str,
        disputed: str,
        summary: str,
        frame_count: int = 3
    ) -> List[Dict[str, Any]]:
        """Grounded synthesis generating rich, case-specific prompts matching exact case facts."""
        common_neg = "blurry, low quality, distorted, cartoon, anime, 3d render, plastic, fake, oversaturated, stick figures, text watermark"

        if domain_key == "murder":
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"Wide establishing surveillance view of the incident perimeter in {loc} under {weather}.",
                    "prompt": (
                        f"Forensic high-angle surveillance camera footage of street alleyway in {loc}, "
                        f"{weather}, dim street lighting casting long shadows on wet asphalt pavement, "
                        f"quiet commercial market exterior at night, authentic documentary realism, sharp focus, 8k raw photo"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Mid-range tracking perspective along the pedestrian egress corridor.",
                    "prompt": (
                        f"Street-level forensic investigation perspective along narrow alleyway in {loc}, "
                        f"dim overhead incandescent lamps, weathered brick walls, wet road reflections, {weather}, "
                        f"pedestrian transit corridor, realistic crime scene photography, 35mm film grain, cinematic lighting"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Close forensic locus inspection with numbered yellow police markers.",
                    "prompt": (
                        f"Detailed forensic crime scene photograph in {loc}, yellow numbered police evidence markers on asphalt, "
                        f"recovered implement locus illuminated by forensic torchlight, chalk outline markings, "
                        f"authentic police investigation photography, documentary evidence, sharp macro focus"
                    ),
                    "negative_prompt": common_neg
                }
            ]

        elif domain_key == "property":
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"Aerial drone topographical survey of contested land parcel in {loc}.",
                    "prompt": (
                        f"High-resolution aerial drone survey photograph of agricultural land and residential plot in {loc}, "
                        f"clearly defined cadastral boundaries, hedgerows, public road access corridor along northern edge, "
                        f"natural daylight, crisp survey details, topographical drone photography, 8k photorealistic"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Mid-level boundary inspection showing contested partition fence and survey stones.",
                    "prompt": (
                        f"Surveyor perspective of contested property boundary line in {loc}, concrete survey stones with yellow markings, "
                        f"barbed wire boundary fence adjacent to agricultural irrigation canal, clear morning sunlight, "
                        f"official land revenue site inspection photograph, sharp focus, high detail"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Ground alignment perspective comparing registered deed boundary with road frontage.",
                    "prompt": (
                        f"Ground-level site inspection photograph of residential parcel entrance in {loc}, "
                        f"survey measurement pegs planted along public road corridor, village revenue survey chain visible on grass, "
                        f"authentic civil dispute land inspection, realistic daylight photography, professional clarity"
                    ),
                    "negative_prompt": common_neg
                }
            ]

        elif domain_key == "cyber":
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"High-tech server room console in police cyber forensics facility in {loc}.",
                    "prompt": (
                        f"Digital forensics laboratory in police cyber cell in {loc}, multiple glowing widescreen monitors displaying "
                        f"terminal command shells, IP routing telemetry, dark room with glowing server racks in background, "
                        f"authentic cyber crime investigation facility, realistic documentary photography, 8k"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Close-up perspective of database intrusion logs and reverse proxy hop traces.",
                    "prompt": (
                        f"Close-up photograph of high-resolution computer screen showing network intrusion trace route, "
                        f"VPN gateway IP hops, SSH authentication timestamps, hex code data streams, clean technical display, "
                        f"authentic electronic evidence photography, sharp monitor pixels, high contrast"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Cryptographic hash verification workstation with digital storage drive in forensic seal.",
                    "prompt": (
                        f"Forensic workstation desk in cyber laboratory, seized metallic hard drive placed in anti-static evidence bag, "
                        f"barcode evidence tag, terminal monitor in background showing SHA-256 hash checksum match, "
                        f"clean clinical laboratory lighting, authentic digital chain of custody photography"
                    ),
                    "negative_prompt": common_neg
                }
            ]

        elif domain_key == "accident":
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"Elevated traffic camera perspective of intersection in {loc} approaching collision.",
                    "prompt": (
                        f"Elevated traffic surveillance camera perspective of busy four-way road junction in {loc}, "
                        f"{weather}, street lights illuminating asphalt, pedestrian crossing markings, traffic signal visible, "
                        f"authentic municipal CCTV photography, documentary realism, 8k"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Point of collision quadrant with skid marks and tire friction telemetry.",
                    "prompt": (
                        f"Forensic road accident locus in {loc}, dark tire skid marks measuring across junction quadrant, "
                        f"traffic police orange cones marking stopping distance, damp asphalt reflections, {weather}, "
                        f"authentic accident reconstruction photograph, sharp details"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Post-impact locus showing vehicle resting positions and impact deformation.",
                    "prompt": (
                        f"Ground-level accident investigation photograph in {loc}, damaged vehicle bumper with plastic debris field on road, "
                        f"yellow police tape cordon in background, flashing emergency vehicle lights in distance, "
                        f"realistic news documentary photography, high dynamic range"
                    ),
                    "negative_prompt": common_neg
                }
            ]

        elif domain_key == "custody":
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"Naturally lit child study and bedroom in residential home in {loc}.",
                    "prompt": (
                        f"Naturally lit child study room and bedroom in residential apartment in {loc}, "
                        f"wooden study desk with textbooks, neat bookshelf, warm morning sunlight through window, "
                        f"clean domestic interior photography, architectural digest realism, peaceful atmosphere"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Dedicated educational work area and daily study schedule.",
                    "prompt": (
                        f"Close-up interior photograph of child study desk in {loc}, organized school notebooks, art supplies, "
                        f"school timetable pinned on cork board, soft warm lamp light, domestic welfare assessment photography"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Domestic recreational and living space showing conducive home environment.",
                    "prompt": (
                        f"Living room and recreational area in comfortable family home in {loc}, indoor plants, family bookshelf, "
                        f"well-maintained living space, bright natural lighting, professional residential interior photograph"
                    ),
                    "negative_prompt": common_neg
                }
            ]

        elif domain_key == "fraud":
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"Commercial container terminal and customs logistics yard in {loc}.",
                    "prompt": (
                        f"Commercial cargo shipping container yard and customs freight terminal in {loc}, "
                        f"tall stacks of colorful industrial shipping containers, gantry crane in background, "
                        f"overcast daylight, authentic industrial logistics photography, 8k resolution"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Container inspection bay showing weighbridge gate and customs examination.",
                    "prompt": (
                        f"Customs container inspection bay at commercial port in {loc}, open container doors revealing interior, "
                        f"official weighbridge sensor gate, customs officer clipboard on inspection table, "
                        f"documentary industrial investigation photography, realistic lighting"
                    ),
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Commercial customs warehouse verifying cargo manifest against bills of lading.",
                    "prompt": (
                        f"High-detail photograph of port logistics office desk in {loc}, stamped shipping bills of lading, "
                        f"customs inspection stamps, industrial shipping manifest printouts, realistic trade documentary photo"
                    ),
                    "negative_prompt": common_neg
                }
            ]

        else:
            return [
                {
                    "frame_number": 1,
                    "scene_description": f"Establishing view of legal dispute locus in {loc}.",
                    "prompt": f"Forensic investigation photograph of incident location in {loc}, {weather}, authentic documentary photography, 8k",
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 2,
                    "scene_description": "Mid-range inspection of disputed scene.",
                    "prompt": f"Detailed forensic examination of disputed area in {loc}, evidence markers, authentic police photo",
                    "negative_prompt": common_neg
                },
                {
                    "frame_number": 3,
                    "scene_description": "Close focal point of disputed evidence.",
                    "prompt": f"Macro evidence inspection photograph in {loc}, sharp focus, technical forensic documentation",
                    "negative_prompt": common_neg
                }
            ]

    @classmethod
    def _build_predefined_case_frames(cls, case: CaseScenario, exhibit: EvidenceItem) -> Optional[Dict[str, Any]]:
        """Canonical multi-frame plans strictly grounded in predefined case facts."""
        cid = getattr(case, "id", "")
        eid = getattr(exhibit, "id", "")
        common_neg = "blurry, low quality, distorted, cartoon, anime, 3d render, plastic, fake, stick figures, oversaturated"

        if cid == "case_trophy" and eid == "EXHIBIT_A":
            visual_type = "Animated School Corridor & Disciplinary Reconstruction"
            frames = [
                {
                    "frame_number": 1,
                    "scene_description": "Wide surveillance view of Oakridge School corridor outside Science Lab 3 showing trophy display cabinet with 1st place gold trophy.",
                    "prompt": (
                        "Forensic overhead surveillance camera footage of Oakridge School hallway corridor outside Science Lab 3, "
                        "polished floor, wooden and glass trophy display cabinet against wall with shiny golden 1st place award inside, "
                        "classroom door, clear afternoon lighting, authentic security camera view, sharp focus, documentary realism"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 2,
                    "scene_description": "Caretaker Mr. Henderson with master keys safely carrying the gold trophy wrapped in cloth toward Principal Vance's office at 3:10 PM.",
                    "prompt": (
                        "School hallway security camera perspective at 3:10 PM, adult male school caretaker in maintenance uniform using master key "
                        "at display cabinet, safely carrying golden science trophy wrapped in protective cloth toward administrative office, "
                        "wide corridor, documentary photography, authentic CCTV"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 3,
                    "scene_description": "Samira Patel exiting Lab 3 at 3:18 PM holding only her blue science spiral notebook with both hands, empty-handed otherwise.",
                    "prompt": (
                        "High-angle school corridor surveillance camera at 3:18 PM, female student Samira Patel exiting Science Lab 3 "
                        "holding only a thin blue spiral notebook with both hands, no backpack, no trophy, empty hands visible, "
                        "corridor lockers in background, authentic forensic CCTV recording, sharp focus"
                    ),
                    "negative_prompt": common_neg,
                }
            ]
            return {
                "case_id": cid,
                "exhibit_id": eid,
                "visual_type": visual_type,
                "sequence_id": f"SEQ_trophy_{eid.lower()}",
                "frames": frames,
            }

        elif cid == "case_bicycle" and eid == "EXHIBIT_C":
            visual_type = "Animated Bicycle Path & Mechanical Event Reconstruction"
            frames = [
                {
                    "frame_number": 1,
                    "scene_description": "Establishing view of Greenwood Community Park recreational asphalt bike path on a clear sunny weekend.",
                    "prompt": (
                        "Surveillance camera view of Greenwood Community Park bike path on a bright sunny weekend, "
                        "smooth paved asphalt path with painted center divider line, manicured green lawn and shade trees on both sides, "
                        "authentic park surveillance footage, documentary realism, 4k"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 2,
                    "scene_description": "Rohan Verma pedaling gently along the designated park bike lane at roughly 6 mph.",
                    "prompt": (
                        "Park security camera capture of student Rohan Verma wearing helmet pedaling mountain bicycle gently at slow recreational speed 6 mph "
                        "along flat Greenwood park asphalt path, calm controlled riding posture, clear daylight, realistic documentary photography"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 3,
                    "scene_description": "Mechanical chain slip from loose rear gear derailleur; Rohan safely bringing both feet to the ground without crashing.",
                    "prompt": (
                        "Close forensic tracking view along park path as bicycle rear derailleur chain slips off gear cog, "
                        "youth cyclist coming to an immediate controlled upright stop with both feet firmly on pavement, undamaged upright bicycle frame, "
                        "realistic forensic evidence photograph, sharp detail"
                    ),
                    "negative_prompt": common_neg,
                }
            ]
            return {
                "case_id": cid,
                "exhibit_id": eid,
                "visual_type": visual_type,
                "sequence_id": f"SEQ_bicycle_{eid.lower()}",
                "frames": frames,
            }

        elif cid == "case_01" and eid == "EXHIBIT_A":
            visual_type = "Animated Intersection Collision & Vector Reconstruction"
            frames = [
                {
                    "frame_number": 1,
                    "scene_description": "Traffic authority camera view of 4th Avenue & Pine Street intersection under heavy rain downpour.",
                    "prompt": (
                        "Forensic high-angle traffic surveillance camera view of 4th Avenue and Pine Street intersection, "
                        "heavy rain, wet glossy asphalt with puddles, overhead traffic signal glowing, realistic city CCTV documentary photography, sharp focus"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 2,
                    "scene_description": "Westbound signal turns amber; blue SUV approaching stop line on slick wet asphalt at 28 mph.",
                    "prompt": (
                        "Traffic intersection surveillance perspective at 14:34:12, westbound traffic light turns amber, "
                        "dark blue SUV approaching stop line at 28 mph on rain-soaked asphalt, wet road glare and headlight beams, authentic police investigation camera view"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 3,
                    "scene_description": "White sedan enters intersection box before light turns green; contact occurs in northwest quadrant.",
                    "prompt": (
                        "Forensic camera capture of point of impact in northwest quadrant of intersection, "
                        "white sedan and blue SUV side-to-front contact at low speed, water spray, amber signal transitioning, rain droplets on camera housing, realistic traffic collision evidence photography"
                    ),
                    "negative_prompt": common_neg,
                }
            ]
            return {
                "case_id": cid,
                "exhibit_id": eid,
                "visual_type": visual_type,
                "sequence_id": f"SEQ_rainy_inter_{eid.lower()}",
                "frames": frames,
            }

        elif cid == "case_02" and eid == "EXHIBIT_A":
            visual_type = "Animated Highway Merge & Velocity Reconstruction"
            frames = [
                {
                    "frame_number": 1,
                    "scene_description": "CalTrans overhead gantry surveillance of Highway 101 Northbound at Milepost 24.3 in late afternoon sun.",
                    "prompt": (
                        "Overhead highway gantry surveillance footage of Highway 101 Northbound at Milepost 24.3, "
                        "multi-lane freeway with asphalt lanes, late afternoon warm sunlight casting long shadows, moving commuter traffic, authentic highway department CCTV, 4k"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 2,
                    "scene_description": "Silver hatchback in Lane 3 activating left turn indicator to merge into Lane 2 with 65-foot cushion.",
                    "prompt": (
                        "Highway gantry tracking view at 16:45:10, silver hatchback in Lane 3 with left turn signal blinking, "
                        "65-foot open gap in Lane 2 ahead of black electric sedan, vehicles travelling at highway speed, documentary highway camera"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 3,
                    "scene_description": "Black sedan accelerates from 58 to 71 mph closing the gap; side contact occurs across dotted divider.",
                    "prompt": (
                        "Overhead forensic highway sequence at 16:45:17, black electric sedan closing gap rapidly against merging silver hatchback, "
                        "side-by-side contact along dotted lane divider line, tire smoke puff, realistic incident investigation camera"
                    ),
                    "negative_prompt": common_neg,
                }
            ]
            return {
                "case_id": cid,
                "exhibit_id": eid,
                "visual_type": visual_type,
                "sequence_id": f"SEQ_highway_{eid.lower()}",
                "frames": frames,
            }

        elif cid == "case_03" and eid == "EXHIBIT_A":
            visual_type = "Animated Parking Facility & Right-of-Way Reconstruction"
            frames = [
                {
                    "frame_number": 1,
                    "scene_description": "GreenGrocer Supermarket exterior CCTV covering main feeder aisle 4 and marked stalls.",
                    "prompt": (
                        "Supermarket roof awning security CCTV wide view covering Main Feeder Aisle 4 and parking stalls, "
                        "grocery store storefront in background, painted stall lines, overcast midday lighting, authentic commercial CCTV footage"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 2,
                    "scene_description": "Gray station wagon 80% reversed out of Stall 42, coming to a dead stop for a stray rolling grocery cart.",
                    "prompt": (
                        "Commercial parking lot security camera at 11:15:06, gray station wagon backed 80 percent into driving aisle and brought to a complete stop, "
                        "loose metal shopping cart drifting past rear quarter panel, stationary brake lights illuminated, realistic evidence photography"
                    ),
                    "negative_prompt": common_neg,
                },
                {
                    "frame_number": 3,
                    "scene_description": "Red compact sedan entering aisle 4 at 23 mph around blind corner; colliding with stationary bumper.",
                    "prompt": (
                        "Supermarket CCTV footage at 11:15:09, red compact sedan turning corner into aisle 4 at excessive speed, "
                        "glancing off corner of stationary gray wagon bumper, driver cabin visible, clear impact locus, authentic surveillance recording"
                    ),
                    "negative_prompt": common_neg,
                }
            ]
            return {
                "case_id": cid,
                "exhibit_id": eid,
                "visual_type": visual_type,
                "sequence_id": f"SEQ_parking_{eid.lower()}",
                "frames": frames,
            }

        return None
