"""
Unified Evidence Media Engine for COURTROOM AI.
Coordinates real AI image generation (ComfyUI / Apple Silicon MPS),
playable H.264 sequence animations (FFmpeg), and legal PDF documents (ReportLab).

Guarantees:
- Strictly sequential inference queue to maintain memory safety on 8GB Apple M1 Mac.
- Zero API cost local execution.
- Disk caching per case and exhibit.
- Clear forensic and educational simulated disclaimers.
- Preserves authentic judgments and court citations for RAG cases.
"""

import asyncio
from datetime import datetime
import hashlib
import logging
import os
import random
import shutil
import threading
import time
import uuid
from typing import Any, Dict, List, Optional

from ..models.case import CaseScenario, EvidenceItem, EvidenceType, DifficultyLevel
from .comfy_client import comfy_client
from .ffmpeg_animator import ffmpeg_animator
from .document_generation import DocumentGenerationService
from .prompt_logger import PromptLogService
from .prompt_generator import DynamicVisualPromptGenerator
from .stock_image_service import stock_image_service

logger = logging.getLogger("courtroom.evidence_media_engine")

UPLOADS_BASE = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "uploads", "evidence")
)
os.makedirs(UPLOADS_BASE, exist_ok=True)


class EvidenceMediaEngine:
    def __init__(self):
        self._lock = threading.Lock()
        self._queue: List[str] = []
        self._status_tracker: Dict[str, Dict[str, Any]] = {}
        self._regen_status_tracker: Dict[str, Dict[str, Any]] = {}

    def get_case_upload_dir(self, case_id: str) -> str:
        safe_id = "".join(c for c in case_id if c.isalnum() or c in ("_", "-"))
        path = os.path.join(UPLOADS_BASE, safe_id)
        os.makedirs(path, exist_ok=True)
        return path

    def get_status(self, case_id: str) -> Dict[str, Any]:
        return self._status_tracker.get(
            case_id,
            {
                "case_id": case_id,
                "status": "ready",
                "progress": 100,
                "completed_items": 0,
                "total_items": 0,
                "current_item": None,
                "errors": [],
            },
        )

    def get_regeneration_status(self, case_id: str, exhibit_id: str) -> Dict[str, Any]:
        key = f"{case_id}_{exhibit_id}"
        with self._lock:
            return self._regen_status_tracker.get(
                key,
                {
                    "case_id": case_id,
                    "exhibit_id": exhibit_id,
                    "status": "ready",
                    "stage": "idle",
                    "stage_index": 0,
                    "total_stages": 6,
                    "stage_label": "Ready",
                    "progress_pct": 0,
                    "current_frame": 0,
                    "total_frames": 3,
                    "error": None,
                    "generation_id": None,
                },
            )

    def _set_regen_status(
        self,
        case_id: str,
        exhibit_id: str,
        stage: str,
        stage_index: int,
        stage_label: str,
        progress_pct: int,
        generation_id: Optional[str] = None,
        current_frame: int = 0,
        status: str = "processing",
        error: Optional[str] = None,
        video_url: Optional[str] = None,
        poster_url: Optional[str] = None,
    ):
        key = f"{case_id}_{exhibit_id}"
        with self._lock:
            self._regen_status_tracker[key] = {
                "case_id": case_id,
                "exhibit_id": exhibit_id,
                "generation_id": generation_id,
                "stage": stage,
                "stage_index": stage_index,
                "total_stages": 6,
                "stage_label": stage_label,
                "progress_pct": progress_pct,
                "current_frame": current_frame,
                "total_frames": 3,
                "status": status,
                "error": error,
                "video_url": video_url,
                "poster_url": poster_url,
            }

    def generate_case_media_sync(self, case: CaseScenario, force_regen: bool = False) -> CaseScenario:
        """
        Processes media generation sequentially for all exhibits of a case.
        Blocks the calling thread (used in background workers or test runners).
        Strict architectural rule: Animated and 3D media generation is strictly reserved
        for predefined cases. RAG and custom cases strictly use structured paper evidence.
        """
        from ..models.case import get_case_origin
        origin = get_case_origin(case)
        if origin in ("rag", "custom"):
            logger.info("Bypassing animated/ComfyUI/FFmpeg media generation for %s case %s (Paper evidence only).", origin, case.id)
            with self._lock:
                self._status_tracker[case.id] = {
                    "case_id": case.id,
                    "status": "ready",
                    "progress": 100,
                    "completed_items": len(case.evidence),
                    "total_items": len(case.evidence),
                    "current_item": None,
                    "errors": [],
                }
            return case

        case_id = case.id
        case_dir = self.get_case_upload_dir(case_id)
        total_items = len(case.evidence)

        with self._lock:
            self._status_tracker[case_id] = {
                "case_id": case_id,
                "status": "generating",
                "progress": 0,
                "completed_items": 0,
                "total_items": total_items,
                "current_item": None,
                "errors": [],
            }

            try:
                for idx, item in enumerate(case.evidence):
                    self._status_tracker[case_id]["current_item"] = item.id
                    self._status_tracker[case_id]["progress"] = int((idx / max(total_items, 1)) * 100)

                    item_prefix = f"{item.id.lower()}"
                    visual_data = item.visual_asset_data or {}

                    # 1. PROCESS DOCUMENT & DIAGRAM EXHIBITS -> REPORTLAB PDF
                    if item.document_content or item.evidence_type in (EvidenceType.AI_DOCUMENT, EvidenceType.STATEMENT, EvidenceType.DIAGRAM):
                        pdf_filename = f"{item_prefix}_document.pdf"
                        pdf_path = os.path.join(case_dir, pdf_filename)
                        is_simulated = getattr(item, "provenance_type", "") != "authentic_court_record"

                        if not os.path.exists(pdf_path) or force_regen:
                            try:
                                doc_text = item.document_content or item.description
                                DocumentGenerationService.generate_pdf_document(
                                    text_content=doc_text,
                                    output_pdf_path=pdf_path,
                                    title=item.title,
                                    subtitle=item.exhibit_label,
                                    is_simulated=is_simulated,
                                )
                                logger.info("Generated PDF for %s: %s", item.id, pdf_path)
                            except Exception as e:
                                logger.error("PDF generation failed for %s: %s", item.id, e)
                                self._status_tracker[case_id]["errors"].append(f"PDF {item.id}: {str(e)}")

                        if os.path.exists(pdf_path):
                            pdf_url = f"/uploads/evidence/{os.path.basename(case_dir)}/{pdf_filename}"
                            item.pdf_url = pdf_url
                            visual_data["pdf_url"] = pdf_url

                    # 2. PROCESS VISUAL VIDEO EXHIBITS -> DYNAMIC PROMPT.MD -> COMFYUI MULTI-FRAME -> FFMPEG MP4
                    is_visual = (
                        item.evidence_type == EvidenceType.VIDEO
                        or getattr(item, "is_animated", False)
                        or item.category in ("cctv_storyboard", "cctv_video", "scene_reconstruction", "accident_scene")
                    )

                    if is_visual:
                        exhibit_folder = item.id
                        exhibit_dir = os.path.join(case_dir, exhibit_folder)
                        os.makedirs(exhibit_dir, exist_ok=True)

                        # Step A: Discover & select stock references for this case & exhibit
                        stock_refs = stock_image_service.select_stock_references(case, item, required_count=1)

                        # Check if prompts are already logged in prompt.md, else dynamically generate & record
                        prompt_plan = PromptLogService.get_recorded_prompts(case_id, item.id)
                        if not prompt_plan or force_regen:
                            plan = DynamicVisualPromptGenerator.generate_exhibit_prompt_plan(case, item, frame_count=3)
                            PromptLogService.record_exhibit_prompts(
                                case_id=case_id,
                                case_type=case.incident_type or "Legal Dispute",
                                location=case.location or "Court Jurisdiction",
                                exhibit_id=item.id,
                                visual_type=plan.get("visual_type", "Animated Visual Reconstruction"),
                                sequence_id=plan.get("sequence_id", f"SEQ_{case_id[:8]}_{item.id}"),
                                frames=plan.get("frames", []),
                                model_name=comfy_client.ckpt_name,
                                status="Processing",
                                stock_references=stock_refs,
                            )
                            # Read back the exact recorded prompt from prompt.md (prompt.md is the single source of truth!)
                            prompt_plan = PromptLogService.get_recorded_prompts(case_id, item.id)

                        frames = prompt_plan.get("frames", []) if prompt_plan else []
                        seq_id = prompt_plan.get("sequence_id", f"SEQ_{case_id[:8]}_{item.id}") if prompt_plan else f"SEQ_{case_id[:8]}_{item.id}"
                        visual_type = prompt_plan.get("visual_type", "Animated Reconstruction") if prompt_plan else "Animated Reconstruction"

                        comfy_prompt_ids: List[str] = []
                        generated_frame_paths: List[str] = []
                        ref_image_path = stock_refs[0]["image_path"] if stock_refs else None

                        # Step B: Generate each frame image using the exact prompt from prompt.md
                        for frame_info in frames:
                            f_num = frame_info.get("frame_number", 1)
                            pos_prompt = frame_info.get("prompt", "")
                            neg_prompt = frame_info.get("negative_prompt", "blurry, low quality, distorted, cartoon, fake")
                            frame_filename = f"frame_{f_num:03d}.png"
                            frame_target_path = os.path.join(exhibit_dir, frame_filename)

                            if not os.path.exists(frame_target_path) or force_regen:
                                frame_ref = generated_frame_paths[-1] if (f_num > 1 and generated_frame_paths) else ref_image_path
                                logger.info(
                                    "Generating ComfyUI image for Case %s Exhibit %s Frame %d (Ref: %s): %s",
                                    case_id, item.id, f_num, os.path.basename(frame_ref) if frame_ref else "None", pos_prompt[:60]
                                )
                                gen_res = comfy_client.generate_image_with_reference(
                                    prompt_text=pos_prompt,
                                    negative_prompt=neg_prompt,
                                    ref_image_path=frame_ref,
                                    denoise=0.65,
                                    width=512,
                                    height=512,
                                    steps=5,
                                    cfg=1.8,
                                    prefix=f"{case_id[:6]}_{item.id}_{f_num}",
                                    target_file_path=frame_target_path,
                                    max_poll_seconds=120,
                                )
                                if gen_res.get("success"):
                                    if gen_res.get("prompt_id"):
                                        comfy_prompt_ids.append(gen_res["prompt_id"])
                                    if os.path.exists(frame_target_path):
                                        generated_frame_paths.append(frame_target_path)
                                else:
                                    err = gen_res.get("error", "ComfyUI frame generation failed")
                                    logger.warning("ComfyUI error for frame %d: %s", f_num, err)
                                    self._status_tracker[case_id]["errors"].append(f"Image {item.id} Frame {f_num}: {err}")
                            else:
                                generated_frame_paths.append(frame_target_path)

                        # Step C: Compile frames into playable H.264 animation.mp4 via FFmpeg
                        mp4_filename = "animation.mp4"
                        mp4_path = os.path.join(exhibit_dir, mp4_filename)

                        timecode = "00:00:00 IST"
                        if item.timestamps and len(item.timestamps) > 0:
                            timecode = f"{item.timestamps[0].time_str} IST"

                        if generated_frame_paths and (not os.path.exists(mp4_path) or force_regen):
                            logger.info("Compiling %d frames to MP4 animation for %s", len(generated_frame_paths), item.id)
                            anim_res = ffmpeg_animator.compile_multi_frame_animation(
                                image_paths=generated_frame_paths,
                                output_filename=mp4_path,
                                duration_per_frame=3.0,
                                fps=24,
                                timecode=timecode,
                                label=f"{item.id} [AI-GENERATED RECONSTRUCTION]",
                            )
                            if not anim_res.get("success"):
                                err = anim_res.get("error", "FFmpeg compilation failure")
                                self._status_tracker[case_id]["errors"].append(f"Animation {item.id}: {err}")

                        # Step D: Update Generation Metadata in prompt.md
                        relative_output_files = [
                            f"{item.id}/frame_{i:03d}.png" for i in range(1, len(generated_frame_paths) + 1)
                        ]
                        if os.path.exists(mp4_path):
                            relative_output_files.append(f"{item.id}/animation.mp4")

                        gen_status = "Completed" if (os.path.exists(mp4_path) and os.path.getsize(mp4_path) > 0) else "Failed"
                        PromptLogService.update_generation_metadata(
                            case_id=case_id,
                            exhibit_id=item.id,
                            prompt_ids=comfy_prompt_ids,
                            output_files=relative_output_files,
                            status=gen_status,
                            model_name=comfy_client.ckpt_name,
                        )

                        # Step E: Link URLs on EvidenceItem
                        if os.path.exists(mp4_path) and os.path.getsize(mp4_path) > 0:
                            mp4_rel_url = f"/uploads/evidence/{os.path.basename(case_dir)}/{item.id}/animation.mp4"
                            item.source_url = mp4_rel_url
                            visual_data["video_url"] = mp4_rel_url
                            item.is_animated = True
                            item.evidence_type = EvidenceType.VIDEO

                            # Legacy path copy for backward compatibility with existing tests
                            legacy_mp4 = os.path.join(case_dir, f"{item_prefix}_sequence.mp4")
                            if not os.path.exists(legacy_mp4) or force_regen:
                                shutil.copy2(mp4_path, legacy_mp4)

                        if generated_frame_paths and os.path.exists(generated_frame_paths[0]):
                            poster_rel_url = f"/uploads/evidence/{os.path.basename(case_dir)}/{item.id}/frame_001.png"
                            item.poster_url = poster_rel_url
                            visual_data["image_url"] = poster_rel_url

                            # Legacy path copy
                            legacy_png = os.path.join(case_dir, f"{item_prefix}_frame.png")
                            if not os.path.exists(legacy_png) or force_regen:
                                shutil.copy2(generated_frame_paths[0], legacy_png)

                        # Clean out SVG placeholder on visual animated exhibits
                        visual_data.pop("svg_data", None)
                        visual_data["stock_references"] = stock_refs
                        visual_data["limitations"] = "AI-generated visual reconstruction based on witness statements and recorded telemetry. Not original CCTV footage."
                        visual_data["what_it_illustrates"] = item.critical_fact or item.description
                        item.prompt_id = seq_id
                        item.media_status = "completed" if (os.path.exists(mp4_path) and os.path.getsize(mp4_path) > 0) else "failed"

                    item.visual_asset_data = visual_data
                    self._status_tracker[case_id]["completed_items"] = idx + 1

                from ..data.cases import CASES_DATABASE
                CASES_DATABASE[case.id] = case

                self._status_tracker[case_id]["status"] = "completed"
                self._status_tracker[case_id]["progress"] = 100
                self._status_tracker[case_id]["current_item"] = None
                logger.info("Successfully completed media generation for case: %s", case_id)

            except Exception as e:
                logger.error("Exception in media generation for case %s: %s", case_id, e)
                self._status_tracker[case_id]["status"] = "error"
                self._status_tracker[case_id]["errors"].append(str(e))

        return case

    def generate_case_media_async(self, case: CaseScenario, callback=None) -> None:
        """Launches sequential generation in a dedicated background thread."""
        def run():
            updated_case = self.generate_case_media_sync(case)
            if callback:
                callback(updated_case)

        thread = threading.Thread(target=run, daemon=True, name=f"media_gen_{case.id[:8]}")
        thread.start()

    def regenerate_predefined_exhibit_sync(
        self,
        case: CaseScenario,
        exhibit_id: str,
        instruction: str = "",
        deterministic: bool = False,
        request_id: Optional[str] = None,
    ) -> CaseScenario:
        """
        Executes a genuine, complete AI re-generation for an individual predefined exhibit.
        1. Analyzes user refinement instructions.
        2. Synthesizes a new multi-frame visual plan incorporating the refinement.
        3. Re-evaluates stock image references matching the requested scene adjustments.
        4. Writes the new prompt to prompt.md (immutable historical append).
        5. Forces a NEW ComfyUI job with a fresh seed per frame into a versioned folder.
        6. Compiles a new H.264 MP4 with FFmpeg stamped with the refined generation ID.
        7. Verifies output and safely updates active exhibit media references without touching history.
        """
        from ..models.case import get_case_origin
        origin = get_case_origin(case)
        if origin != "predefined":
            raise ValueError(f"Animated re-generation is strictly reserved for predefined cases. Got {origin} case {case.id}")

        target = next((e for e in case.evidence if e.id == exhibit_id), None)
        if not target:
            raise ValueError(f"Exhibit {exhibit_id} not found in case {case.id}")

        generation_id = f"gen_{uuid.uuid4().hex[:8]}"
        req_id = request_id or f"regen_{generation_id}"
        case_dir = self.get_case_upload_dir(case.id)
        exhibit_dir = os.path.join(case_dir, exhibit_id)
        version_dir = os.path.join(exhibit_dir, generation_id)
        os.makedirs(version_dir, exist_ok=True)

        logger.info(
            "Starting genuine exhibit re-generation for Case %s Exhibit %s (Gen: %s) with instruction: '%s'",
            case.id, exhibit_id, generation_id, instruction[:60]
        )

        try:
            # STAGE 1: Analyzing refinement instructions
            self._set_regen_status(
                case.id, exhibit_id, "analyzing_instructions", 1, "Analyzing refinement instructions", 15, generation_id
            )
            instr_clean = instruction.strip() or "Standard judicial forensic refinement with enhanced clarity and shadow detail."
            time.sleep(0.3)

            # STAGE 2: Preparing new visual prompt
            self._set_regen_status(
                case.id, exhibit_id, "preparing_prompt", 2, "Preparing new visual prompt", 30, generation_id
            )
            prev_recorded = PromptLogService.get_recorded_prompts(case.id, exhibit_id)
            prompt_plan = DynamicVisualPromptGenerator.generate_refined_exhibit_prompt_plan(
                case=case,
                exhibit=target,
                instruction=instr_clean,
                previous_plan=prev_recorded,
                request_id=req_id,
            )

            # STAGE 3: Selecting stock-image references
            self._set_regen_status(
                case.id, exhibit_id, "selecting_stock_references", 3, "Selecting stock-image references", 45, generation_id
            )
            stock_refs = stock_image_service.select_stock_references(
                case=case,
                exhibit=target,
                required_count=1,
                instruction=instr_clean,
            )

            # Record in prompt.md (immutable ledger) and read back
            PromptLogService.record_refined_exhibit_prompts(
                case_id=case.id,
                case_type=case.incident_type or "Legal Dispute",
                location=case.location or "Court Jurisdiction",
                exhibit_id=exhibit_id,
                generation_id=generation_id,
                instruction=instr_clean,
                visual_type=prompt_plan.get("visual_type", "Refined Animated Reconstruction"),
                sequence_id=prompt_plan.get("sequence_id", f"SEQ_REFINED_{case.id[:8]}_{exhibit_id}"),
                frames=prompt_plan.get("frames", []),
                model_name=comfy_client.ckpt_name,
                status="Processing",
                stock_references=stock_refs,
            )
            authoritative_prompts = PromptLogService.get_recorded_prompts(case.id, exhibit_id, generation_id=generation_id)
            frames = (authoritative_prompts.get("frames") if authoritative_prompts else None) or prompt_plan.get("frames", [])

            # STAGE 4: Generating AI frames via ComfyUI
            self._set_regen_status(
                case.id, exhibit_id, "generating_frames", 4, "Generating AI frames", 55, generation_id, current_frame=0
            )

            prompt_ids: List[str] = []
            frame_paths: List[str] = []
            ref_image_path = stock_refs[0]["image_path"] if stock_refs else None

            for frame_info in frames:
                fn = frame_info.get("frame_number", 1)
                pos_prompt = frame_info.get("prompt", "")
                neg_prompt = frame_info.get("negative_prompt", "blurry, low quality, distorted, cartoon, fake")
                frame_target_path = os.path.join(version_dir, f"frame_{fn:03d}.png")

                self._set_regen_status(
                    case.id, exhibit_id, "generating_frames", 4,
                    f"Generating AI frame {fn} of {len(frames)}",
                    55 + int((fn / max(len(frames), 1)) * 25),
                    generation_id, current_frame=fn
                )

                # Seed calculation: deterministic or fresh random
                if deterministic:
                    seed = int(hashlib.md5(f"{generation_id}_{fn}".encode()).hexdigest()[:8], 16) % 10000000
                else:
                    seed = random.randint(100000, 99999999)

                # Frame conditioning: Frame 1 uses stock reference, subsequent frames condition on previous frame
                frame_ref = frame_paths[-1] if (fn > 1 and frame_paths) else ref_image_path

                logger.info(
                    "ComfyUI generating refined Frame %d for %s (Gen: %s, Seed: %d, Ref: %s): %s",
                    fn, exhibit_id, generation_id, seed, os.path.basename(frame_ref) if frame_ref else "None", pos_prompt[:60]
                )

                gen_res = None
                if frame_ref and os.path.exists(frame_ref):
                    try:
                        gen_res = comfy_client.generate_image_with_reference(
                            prompt_text=pos_prompt,
                            negative_prompt=neg_prompt,
                            reference_image_path=frame_ref,
                            target_file_path=frame_target_path,
                            denoise=0.65,
                            seed=seed,
                            prefix=f"regen_{case.id[:6]}_{exhibit_id.lower()}_{fn}",
                        )
                    except Exception as e:
                        logger.warning("Reference img2img failed for frame %d, falling back to txt2img: %s", fn, e)

                if not gen_res or not gen_res.get("success"):
                    gen_res = comfy_client.generate_image(
                        prompt_text=pos_prompt,
                        negative_prompt=neg_prompt,
                        width=512,
                        height=512,
                        steps=5,
                        cfg=1.8,
                        seed=seed,
                        prefix=f"regen_{case.id[:6]}_{exhibit_id.lower()}_{fn}",
                        target_file_path=frame_target_path,
                    )

                if not gen_res.get("success") or not os.path.exists(frame_target_path) or os.path.getsize(frame_target_path) == 0:
                    raise RuntimeError(f"ComfyUI failed to generate valid image for frame {fn}")

                if gen_res.get("prompt_id"):
                    prompt_ids.append(gen_res["prompt_id"])
                frame_paths.append(frame_target_path)

            # STAGE 5: Creating animated video via FFmpeg
            self._set_regen_status(
                case.id, exhibit_id, "creating_video", 5, "Creating animated video", 88, generation_id
            )

            mp4_path = os.path.join(version_dir, "animation.mp4")
            timecode = target.timestamps[0].time_str if target.timestamps else "00:00:00"
            label = f"AI-GENERATED VISUAL RECONSTRUCTION [REFINED: {generation_id[-6:].upper()}]"

            anim_res = ffmpeg_animator.compile_multi_frame_animation(
                image_paths=frame_paths,
                output_filename=mp4_path,
                duration_per_frame=3.0,
                fps=24,
                timecode=f"{timecode} IST",
                label=label,
            )

            if not os.path.exists(mp4_path) or os.path.getsize(mp4_path) < 10000:
                raise RuntimeError(f"FFmpeg failed to produce valid MP4 video at {mp4_path}")

            # Also update the canonical root exhibit directory with latest artifacts
            try:
                shutil.copy2(mp4_path, os.path.join(exhibit_dir, "animation.mp4"))
                if frame_paths and os.path.exists(frame_paths[0]):
                    shutil.copy2(frame_paths[0], os.path.join(exhibit_dir, "frame_001.png"))
            except Exception as e_copy:
                logger.warning("Could not sync latest video to root exhibit directory: %s", e_copy)

            # STAGE 6: Verifying and updating exhibit
            self._set_regen_status(
                case.id, exhibit_id, "verifying_updating", 6, "Verifying and updating exhibit", 98, generation_id
            )

            rel_mp4 = f"/uploads/evidence/{case.id}/{exhibit_id}/{generation_id}/animation.mp4"
            rel_poster = f"/uploads/evidence/{case.id}/{exhibit_id}/{generation_id}/frame_001.png"

            if not target.visual_asset_data:
                target.visual_asset_data = {}

            # Archive previous generation to history
            history = target.visual_asset_data.get("generation_history", [])
            if target.source_url:
                history.append({
                    "generation_id": target.visual_asset_data.get("current_generation_id", "initial"),
                    "video_url": target.source_url,
                    "poster_url": target.poster_url,
                    "timestamp": datetime.now().isoformat(),
                    "instruction": target.visual_asset_data.get("last_refinement", "initial"),
                })
            target.visual_asset_data["generation_history"] = history

            # Make new generation active
            target.source_url = rel_mp4
            target.poster_url = rel_poster
            target.is_animated = True
            target.evidence_type = EvidenceType.VIDEO
            target.media_status = "completed"
            target.version = (target.version or 1) + 1
            target.visual_asset_data["video_url"] = rel_mp4
            target.visual_asset_data["image_url"] = rel_poster
            target.visual_asset_data["current_generation_id"] = generation_id
            target.visual_asset_data["last_refinement"] = instr_clean
            base_crit_fact = target.critical_fact.split(" (Refined:")[0] if target.critical_fact else ""
            target.critical_fact = f"{base_crit_fact} (Refined: {instr_clean[:50]})"

            # Sync active courtroom sessions in-memory
            try:
                from ..api.sessions import SESSIONS
                for sess in SESSIONS.values():
                    if sess.case_id == case.id and exhibit_id in sess.evidence_registry:
                        reg_item = sess.evidence_registry[exhibit_id]
                        reg_item["source_url"] = rel_mp4
                        reg_item["poster_url"] = rel_poster
                        reg_item["is_animated"] = True
                        reg_item["version"] = target.version
                        if not reg_item.get("visual_asset_data"):
                            reg_item["visual_asset_data"] = {}
                        reg_item["visual_asset_data"]["video_url"] = rel_mp4
                        reg_item["visual_asset_data"]["image_url"] = rel_poster
                        reg_item["visual_asset_data"]["current_generation_id"] = generation_id
                        reg_item["visual_asset_data"]["last_refinement"] = instr_clean
            except Exception as e_sess:
                logger.warning("Could not sync active session evidence registry: %s", e_sess)

            # Persist to database & invalidate cache
            from ..data.cases import CASES_DATABASE
            CASES_DATABASE[case.id] = case
            try:
                from ..api.cases import invalidate_cases_cache
                invalidate_cases_cache()
            except Exception as e_inv:
                logger.warning("Could not invalidate cases cache: %s", e_inv)

            # Update prompt.md status
            rel_outputs = [f"{exhibit_id}/{generation_id}/frame_{i:03d}.png" for i in range(1, len(frame_paths) + 1)]
            rel_outputs.append(f"{exhibit_id}/{generation_id}/animation.mp4")
            PromptLogService.update_generation_metadata(
                case_id=case.id,
                exhibit_id=exhibit_id,
                prompt_ids=prompt_ids,
                output_files=rel_outputs,
                status="Completed",
                model_name=comfy_client.ckpt_name,
                generation_id=generation_id,
            )

            # Mark completed in tracker
            self._set_regen_status(
                case.id, exhibit_id, "completed", 6, "Exhibit successfully regenerated", 100,
                generation_id=generation_id, status="completed", video_url=rel_mp4, poster_url=rel_poster
            )

            logger.info(
                "Exhibit re-generation successfully completed for Case %s Exhibit %s: %s",
                case.id, exhibit_id, rel_mp4
            )
            return case

        except Exception as e:
            logger.error("Exhibit re-generation failed for %s %s: %s", case.id, exhibit_id, e)
            self._set_regen_status(
                case.id, exhibit_id, "failed", 0, "Regeneration failed", 0,
                generation_id=generation_id, status="failed", error=str(e)
            )
            PromptLogService.update_generation_metadata(
                case_id=case.id,
                exhibit_id=exhibit_id,
                prompt_ids=[],
                output_files=[],
                status=f"Failed: {str(e)}",
                model_name=comfy_client.ckpt_name,
                generation_id=generation_id,
            )
            # Re-raise so caller knows it failed without corrupting previous exhibit state
            raise e

    def _build_forensic_prompt(self, case: CaseScenario, item: EvidenceItem) -> str:
        """Constructs an authentic photorealistic prompt conditioned on case facts."""
        loc = case.location or "urban street"
        weather = case.weather or "overcast"
        incident = case.incident_type or "investigation"
        cat = (item.category or "").lower()
        title = item.title or ""

        if "welfare" in cat or "custody" in incident.lower() or "environment" in cat or "living" in title.lower():
            return (
                f"Warm naturally lit children study room and bedroom in {loc} residential home, "
                f"bookshelf with school textbooks, organized study desk with lamp, clean wooden floor, "
                f"soft morning window light, high resolution interior photography, authentic, detailed"
            )
        elif "consignment" in cat or "port" in cat or "fraud" in incident.lower() or "cargo" in title.lower():
            return (
                f"Commercial freight shipping container terminal and customs logistics yard in {loc}, "
                f"stacked industrial cargo containers, port terminal crane, realistic overcast lighting, "
                f"documentary photography, 8k resolution, authentic industrial scene"
            )
        elif "cctv" in cat or item.evidence_type == EvidenceType.VIDEO:
            return (
                f"Forensic high-angle surveillance CCTV footage of {loc}, {weather} night, "
                f"street lamps, subtle grain, real security camera angle, pedestrian corridor, "
                f"photorealistic 4k, documentary style, authentic investigation exhibit"
            )
        elif "accident" in incident.lower() or "collision" in cat:
            return (
                f"Forensic road accident investigation scene in {loc}, vehicle collision debris, "
                f"traffic junction, skid marks on asphalt, police cones, {weather} lighting, "
                f"photorealistic, news documentary photography, high detail"
            )
        elif "property" in incident.lower() or "boundary" in cat or "cadastral" in cat:
            return (
                f"Aerial survey topographical view of agricultural land and residential plot in {loc}, "
                f"clearly marked boundary lines, public road access corridor, drone photography, "
                f"photorealistic, high dynamic range, crisp details"
            )
        elif "cyber" in incident.lower() or "network" in cat or "terminal" in cat:
            return (
                f"Forensic cyber investigation terminal screen in police cyber cell, digital forensics hardware, "
                f"dark room, server rack lights glowing in background, authentic technical evidence photography"
            )
        elif "weapon" in cat or "physical" in cat:
            return (
                f"Official forensic evidence locker, recovered metal object placed on evidence measurement scale, "
                f"forensic tag, clean laboratory lighting, macro photography, high detail, sharp focus"
            )
        else:
            return (
                f"Forensic investigation photograph of incident location in {loc}, {weather} conditions, "
                f"evidence marker numbers on ground, authentic crime scene investigation, documentary photo, 4k"
            )


evidence_media_engine = EvidenceMediaEngine()
