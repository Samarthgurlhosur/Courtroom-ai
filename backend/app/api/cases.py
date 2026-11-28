from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import os
import time
import logging
from ..data.cases import get_all_cases, get_case_by_id, CASES_DATABASE
from ..models.case import CaseScenario, EvidenceType
from ..engine.evidence_media_engine import evidence_media_engine, UPLOADS_BASE

logger = logging.getLogger("courtroom.api.cases")

router = APIRouter(prefix="/cases", tags=["cases"])

class PredefinedExhibitRegeneratePayload(BaseModel):
    instruction: str = ""
    sync: bool = False
    deterministic: bool = False

# In-memory cache for cases list to guarantee sub-millisecond responses
_CASES_CACHE: Optional[List[dict]] = None
_CASES_CACHE_TIME: float = 0.0
_CACHE_TTL_SEC: float = 300.0  # 5 minutes


def invalidate_cases_cache():
    global _CASES_CACHE
    _CASES_CACHE = None


def _sync_disk_media_for_case(case: CaseScenario) -> CaseScenario:
    """Verifies if generated animations exist on disk and binds them to exhibits."""
    case_dir = os.path.join(UPLOADS_BASE, case.id)
    if not os.path.exists(case_dir):
        return case

    for exhibit in case.evidence:
        # If exhibit already has a valid source_url pointing to an existing file, keep it
        if exhibit.source_url:
            actual_fs_path = os.path.join(UPLOADS_BASE, exhibit.source_url.lstrip("/uploads/evidence/"))
            if os.path.exists(actual_fs_path) and os.path.getsize(actual_fs_path) > 0:
                continue

        exhibit_dir = os.path.join(case_dir, exhibit.id)
        if not os.path.exists(exhibit_dir):
            continue

        # Check for latest generation directory
        gen_dirs = sorted(
            [d for d in os.listdir(exhibit_dir) if d.startswith("gen_") and os.path.isdir(os.path.join(exhibit_dir, d))],
            key=lambda d: os.path.getmtime(os.path.join(exhibit_dir, d)),
            reverse=True,
        )

        found_mp4 = None
        found_frame = None
        rel_prefix = f"/uploads/evidence/{case.id}/{exhibit.id}"

        for gd in gen_dirs:
            p_mp4 = os.path.join(exhibit_dir, gd, "animation.mp4")
            p_frame = os.path.join(exhibit_dir, gd, "frame_001.png")
            if os.path.exists(p_mp4) and os.path.getsize(p_mp4) > 0:
                found_mp4 = f"{rel_prefix}/{gd}/animation.mp4"
                found_frame = f"{rel_prefix}/{gd}/frame_001.png" if os.path.exists(p_frame) else None
                break

        if not found_mp4:
            mp4_path = os.path.join(exhibit_dir, "animation.mp4")
            frame_path = os.path.join(exhibit_dir, "frame_001.png")
            if os.path.exists(mp4_path) and os.path.getsize(mp4_path) > 0:
                found_mp4 = f"{rel_prefix}/animation.mp4"
                found_frame = f"{rel_prefix}/frame_001.png" if os.path.exists(frame_path) else None

        if found_mp4:
            exhibit.source_url = found_mp4
            exhibit.is_animated = True
            exhibit.evidence_type = EvidenceType.VIDEO
            if not exhibit.visual_asset_data:
                exhibit.visual_asset_data = {}
            exhibit.visual_asset_data["video_url"] = found_mp4
            exhibit.media_status = "completed"

        if found_frame:
            exhibit.poster_url = found_frame
            if not exhibit.visual_asset_data:
                exhibit.visual_asset_data = {}
            exhibit.visual_asset_data["image_url"] = found_frame

    return case


@router.get("", response_model=List[dict])
async def list_cases():
    global _CASES_CACHE, _CASES_CACHE_TIME
    now = time.time()
    if _CASES_CACHE is not None and (now - _CASES_CACHE_TIME) < _CACHE_TTL_SEC:
        return _CASES_CACHE

    cases = [c for c in get_all_cases() if not getattr(c, "is_custom", False)]
    result = []
    for c in cases:
        c = _sync_disk_media_for_case(c)
        data = c.model_dump()
        data.pop("hidden_ground_truth", None)
        result.append(data)

    _CASES_CACHE = result
    _CASES_CACHE_TIME = now
    return result


@router.get("/{case_id}", response_model=dict)
async def get_case(case_id: str):
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    case = _sync_disk_media_for_case(case)
    data = case.model_dump()
    data.pop("hidden_ground_truth", None)
    return data


@router.get("/{case_id}/media-status", response_model=Dict[str, Any])
def get_case_media_status(case_id: str):
    """Returns the background media generation progress for all exhibits in this case."""
    return evidence_media_engine.get_status(case_id)


@router.post("/{case_id}/generate-media", response_model=Dict[str, Any])
def generate_predefined_case_media(case_id: str, force_regen: bool = False):
    """Generates AI animated visual reconstructions for this predefined case using stock image references."""
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    from ..models.case import get_case_origin
    origin = get_case_origin(case)
    if origin != "predefined":
        return {
            "status": "ready",
            "case_id": case_id,
            "message": f"{origin} cases use clean paper-based text exhibits; animated media is bypassed.",
        }

    # Generate media synchronously (or in queue) for predefined case
    updated_case = evidence_media_engine.generate_case_media_sync(case, force_regen=force_regen)
    CASES_DATABASE[case_id] = updated_case
    invalidate_cases_cache()

    data = updated_case.model_dump()
    data.pop("hidden_ground_truth", None)
    return {
        "status": "completed",
        "case_id": case_id,
        "message": "AI visual reconstruction generated successfully.",
        "case": data,
    }


@router.get("/{case_id}/exhibits/{exhibit_id}/regeneration-status", response_model=Dict[str, Any])
def get_exhibit_regeneration_status(case_id: str, exhibit_id: str):
    """Returns live 6-stage regeneration status for an individual predefined exhibit."""
    return evidence_media_engine.get_regeneration_status(case_id, exhibit_id)


@router.post("/{case_id}/exhibits/{exhibit_id}/regenerate", response_model=Dict[str, Any])
def regenerate_predefined_exhibit(
    case_id: str,
    exhibit_id: str,
    payload: PredefinedExhibitRegeneratePayload,
    background_tasks: BackgroundTasks,
):
    """
    Triggers a genuine AI re-generation for an individual predefined exhibit.
    Incorporates user refinement guidance, synthesizes a new prompt, forces new ComfyUI frames,
    and produces a new versioned MP4 without overwriting previous versions.
    """
    case = get_case_by_id(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    from ..models.case import get_case_origin
    origin = get_case_origin(case)
    if origin != "predefined":
        raise HTTPException(status_code=400, detail=f"Visual regeneration only supported for predefined cases (got {origin})")

    target = next((e for e in case.evidence if e.id == exhibit_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Exhibit {exhibit_id} not found in case {case_id}")

    if payload.sync:
        updated_case = evidence_media_engine.regenerate_predefined_exhibit_sync(
            case=case,
            exhibit_id=exhibit_id,
            instruction=payload.instruction,
            deterministic=payload.deterministic,
        )
        data = updated_case.model_dump()
        data.pop("hidden_ground_truth", None)
        status_info = evidence_media_engine.get_regeneration_status(case_id, exhibit_id)
        return {
            "status": "completed",
            "generation_id": status_info.get("generation_id"),
            "case": data,
            "status_info": status_info,
        }

    # Run in background with live stage progress
    def run_regen():
        try:
            evidence_media_engine.regenerate_predefined_exhibit_sync(
                case=case,
                exhibit_id=exhibit_id,
                instruction=payload.instruction,
                deterministic=payload.deterministic,
            )
        except Exception as e:
            logger.error("Background regeneration failed for %s %s: %s", case_id, exhibit_id, e)

    background_tasks.add_task(run_regen)
    return {
        "status": "started",
        "case_id": case_id,
        "exhibit_id": exhibit_id,
        "message": "AI exhibit re-generation started in background.",
    }
