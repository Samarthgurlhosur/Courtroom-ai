import io
import os
import uuid
import logging
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from PIL import Image
from pydantic import BaseModel

from .auth_middleware import get_current_user
from ..database.courtroom_db import courtroom_db
from ..engine.face_reconstruction import FaceDetectionError, process_face_photograph

logger = logging.getLogger("courtroom.api.characters")

router = APIRouter(prefix="/characters", tags=["characters"])

# Private storage directory — NOT mounted as static files
PRIVATE_CHAR_DIR = (
    Path(__file__).resolve().parent.parent / "private_uploads" / "characters"
)
PRIVATE_CHAR_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg"}
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}
MAX_PHOTO_BYTES = 10 * 1024 * 1024  # 10 MB

DEFAULT_CONFIGS: Dict[str, Dict[str, Any]] = {
    "player": {
        "slot": "player",
        "outfit_color": "#15171C",
        "outfit_name": "Traditional Black",
        "hair_color": "#2A1810",
        "has_custom_face": False,
        "skin_tone": "#eac096",
        "face_geometry": None,
        "consent_given": False,
    },
    "ai": {
        "slot": "ai",
        "outfit_color": "#451119",
        "outfit_name": "Deep Burgundy",
        "hair_color": "#1A1A1A",
        "has_custom_face": False,
        "skin_tone": "#eac096",
        "face_geometry": None,
        "consent_given": False,
    },
}


class OutfitUpdatePayload(BaseModel):
    outfit_color: str
    outfit_name: str
    hair_color: Optional[str] = None


def _validate_slot(slot: str) -> str:
    s = slot.strip().lower()
    if s not in ("player", "ai"):
        raise HTTPException(status_code=400, detail="Slot must be 'player' or 'ai'")
    return s


def _safe_unlink(file_path: Optional[str]) -> None:
    if not file_path:
        return
    try:
        p = Path(file_path).resolve()
        # Only delete files inside PRIVATE_CHAR_DIR
        if PRIVATE_CHAR_DIR.resolve() in p.parents and p.exists():
            p.unlink()
    except Exception as exc:
        logger.warning(f"Failed deleting private character asset {file_path}: {exc}")


def _serialize_public(slot: str, row: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    base = dict(DEFAULT_CONFIGS[slot])
    if not row:
        return base
    return {
        "slot": slot,
        "outfit_color": row.get("outfit_color") or base["outfit_color"],
        "outfit_name": row.get("outfit_name") or base["outfit_name"],
        "hair_color": row.get("hair_color") or base["hair_color"],
        "has_custom_face": bool(row.get("has_custom_face")),
        "skin_tone": row.get("skin_tone") or base["skin_tone"],
        "face_geometry": row.get("face_geometry"),
        "consent_given": bool(row.get("consent_given")),
        "updated_at": row.get("updated_at"),
    }


@router.get("/me")
async def get_my_character_customizations(
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Returns both MY LAWYER ('player') and AI LAWYER ('ai') customization configs for the logged-in user."""
    records = courtroom_db.get_character_customizations(current_user["id"])
    return {
        "player": _serialize_public("player", records.get("player")),
        "ai": _serialize_public("ai", records.get("ai")),
    }


@router.post("/{slot}/outfit")
async def update_character_outfit(
    slot: str,
    payload: OutfitUpdatePayload,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Updates advocate coat color & hair color for the specified character slot."""
    s = _validate_slot(slot)
    user_id = current_user["id"]
    existing = courtroom_db.get_character_customization(user_id, s)
    defaults = DEFAULT_CONFIGS[s]

    saved = courtroom_db.upsert_character_customization(
        user_id=user_id,
        slot=s,
        outfit_color=payload.outfit_color.strip(),
        outfit_name=payload.outfit_name.strip(),
        hair_color=(payload.hair_color or (existing or {}).get("hair_color") or defaults["hair_color"]).strip(),
        has_custom_face=bool((existing or {}).get("has_custom_face")),
        original_photo_path=(existing or {}).get("original_photo_path"),
        texture_path=(existing or {}).get("texture_path"),
        skin_tone=(existing or {}).get("skin_tone") or defaults["skin_tone"],
        face_geometry=(existing or {}).get("face_geometry"),
        consent_given=bool((existing or {}).get("consent_given")),
    )
    return _serialize_public(s, saved)


@router.post("/{slot}/face")
async def upload_and_reconstruct_face(
    slot: str,
    consent: bool = Form(...),
    file: UploadFile = File(...),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Validates uploaded PNG/JPG photograph, verifies user consent, runs local OpenCV face detection,
    landmark alignment, skin-tone sampling, and seamless UV texture synthesis, and stores privately.
    """
    s = _validate_slot(slot)
    if not consent:
        raise HTTPException(
            status_code=400,
            detail="Explicit user consent is required before processing a face photograph.",
        )

    content_type = (file.content_type or "").lower()
    ext = Path(file.filename or "").suffix.lower()
    if content_type not in ALLOWED_MIME_TYPES or ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload a PNG, JPG, or JPEG photograph.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_PHOTO_BYTES:
        raise HTTPException(
            status_code=400,
            detail="Image exceeds the 10 MB maximum file size limit.",
        )

    # Verify actual image contents (reject corrupted or spoofed files)
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img_check:
            img_check.verify()
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image file. Please upload a valid PNG or JPG photograph.",
        )

    user_id = current_user["id"]
    user_dir = PRIVATE_CHAR_DIR / str(user_id)
    user_dir.mkdir(parents=True, exist_ok=True)

    asset_id = uuid.uuid4().hex[:12]
    orig_path = user_dir / f"{s}_orig_{asset_id}{ext}"
    tex_path = user_dir / f"{s}_uv_{asset_id}.png"

    with open(orig_path, "wb") as f:
        f.write(raw_bytes)

    try:
        result = await run_in_threadpool(process_face_photograph, orig_path, tex_path)
    except FaceDetectionError as f_err:
        _safe_unlink(str(orig_path))
        _safe_unlink(str(tex_path))
        raise HTTPException(status_code=422, detail=str(f_err))
    except Exception as exc:
        logger.error(f"Face processing failed: {exc}")
        _safe_unlink(str(orig_path))
        _safe_unlink(str(tex_path))
        raise HTTPException(
            status_code=500,
            detail="Face processing encountered an internal error. Please try another photograph.",
        )

    # Clean up any previous face assets for this user & slot
    existing = courtroom_db.get_character_customization(user_id, s)
    if existing:
        _safe_unlink(existing.get("original_photo_path"))
        _safe_unlink(existing.get("texture_path"))

    defaults = DEFAULT_CONFIGS[s]
    saved = courtroom_db.upsert_character_customization(
        user_id=user_id,
        slot=s,
        outfit_color=(existing or {}).get("outfit_color") or defaults["outfit_color"],
        outfit_name=(existing or {}).get("outfit_name") or defaults["outfit_name"],
        hair_color=(existing or {}).get("hair_color") or defaults["hair_color"],
        has_custom_face=True,
        original_photo_path=str(orig_path),
        texture_path=str(tex_path),
        skin_tone=result["skin_tone"],
        face_geometry=result["face_geometry"],
        consent_given=True,
    )
    return _serialize_public(s, saved)


@router.get("/{slot}/texture")
async def get_character_face_texture(
    slot: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Authenticated, user-isolated endpoint serving the generated 512x512 UV facial texture.
    """
    s = _validate_slot(slot)
    row = courtroom_db.get_character_customization(current_user["id"], s)
    if not row or not row.get("has_custom_face") or not row.get("texture_path"):
        raise HTTPException(status_code=404, detail="No custom face texture found for this character.")

    tex_path = Path(row["texture_path"]).resolve()
    if PRIVATE_CHAR_DIR.resolve() not in tex_path.parents or not tex_path.exists():
        raise HTTPException(status_code=404, detail="Texture file not found.")

    return FileResponse(
        path=str(tex_path),
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )


@router.delete("/{slot}/face")
async def delete_character_face(
    slot: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Deletes stored original photo and generated UV texture for this character while preserving outfit."""
    s = _validate_slot(slot)
    user_id = current_user["id"]
    existing = courtroom_db.get_character_customization(user_id, s)
    defaults = DEFAULT_CONFIGS[s]

    if existing:
        _safe_unlink(existing.get("original_photo_path"))
        _safe_unlink(existing.get("texture_path"))

    saved = courtroom_db.upsert_character_customization(
        user_id=user_id,
        slot=s,
        outfit_color=(existing or {}).get("outfit_color") or defaults["outfit_color"],
        outfit_name=(existing or {}).get("outfit_name") or defaults["outfit_name"],
        hair_color=(existing or {}).get("hair_color") or defaults["hair_color"],
        has_custom_face=False,
        original_photo_path=None,
        texture_path=None,
        skin_tone=defaults["skin_tone"],
        face_geometry=None,
        consent_given=False,
    )
    return _serialize_public(s, saved)


@router.post("/{slot}/reset")
async def reset_character_to_default(
    slot: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Deletes stored face assets and resets both outfit and face to default."""
    s = _validate_slot(slot)
    user_id = current_user["id"]
    existing = courtroom_db.get_character_customization(user_id, s)
    if existing:
        _safe_unlink(existing.get("original_photo_path"))
        _safe_unlink(existing.get("texture_path"))

    defaults = DEFAULT_CONFIGS[s]
    saved = courtroom_db.upsert_character_customization(
        user_id=user_id,
        slot=s,
        outfit_color=defaults["outfit_color"],
        outfit_name=defaults["outfit_name"],
        hair_color=defaults["hair_color"],
        has_custom_face=False,
        original_photo_path=None,
        texture_path=None,
        skin_tone=defaults["skin_tone"],
        face_geometry=None,
        consent_given=False,
    )
    return _serialize_public(s, saved)
