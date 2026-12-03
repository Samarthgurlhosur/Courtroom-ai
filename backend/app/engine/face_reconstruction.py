"""
Local 3D Facial Personalization Pipeline for NYAYA AI Character Studio.
Uses OpenCV Haar cascades, Pillow, and NumPy (100% local CPU, zero paid APIs):
  Step A: Face & eye landmark detection + validation
  Step B: Inter-eye orientation alignment + LAB lighting normalization
  Step C: Facial geometry proportion estimation (aspect ratio, jaw taper, skin tone)
  Step D & E: Elliptical face segmentation, feathered alpha blending, and 512x512 UV head texture generation
"""

import math
from pathlib import Path
from typing import Any, Dict, Tuple

import cv2
import numpy as np
from PIL import Image, ImageOps


class FaceDetectionError(ValueError):
    """Raised when an uploaded image has no detectable front-facing face."""


_FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)
_EYE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_eye.xml"
)


def _rgb_to_hex(rgb: Tuple[int, int, int]) -> str:
    r, g, b = [max(0, min(255, int(v))) for v in rgb]
    return f"#{r:02x}{g:02x}{b:02x}"


def process_face_photograph(
    input_path: Path,
    output_texture_path: Path,
) -> Dict[str, Any]:
    """
    Validates, detects, aligns, normalizes, and synthesizes a seamless 512x512 UV facial texture
    alongside estimated 3D head geometry proportions.
    """
    # 1. Load with EXIF orientation fix
    with Image.open(input_path) as pil_img:
        pil_rgb = ImageOps.exif_transpose(pil_img).convert("RGB")
        # Cap working resolution for fast CPU processing
        max_dim = 1200
        if max(pil_rgb.size) > max_dim:
            pil_rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        rgb = np.array(pil_rgb)

    h_img, w_img = rgb.shape[:2]
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    gray_eq = cv2.equalizeHist(gray)

    # 2. Step A — Face Detection (primary largest face)
    faces = _FACE_CASCADE.detectMultiScale(
        gray_eq,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(max(48, w_img // 10), max(48, h_img // 10)),
    )
    if len(faces) == 0:
        # Relaxed retry for softer lighting
        faces = _FACE_CASCADE.detectMultiScale(
            gray_eq,
            scaleFactor=1.08,
            minNeighbors=3,
            minSize=(40, 40),
        )

    if len(faces) == 0:
        raise FaceDetectionError(
            "No clear front-facing human face was detected. Please upload a well-lit, front-facing PNG or JPG photograph."
        )

    # Select largest detected face
    fx, fy, fw, fh = max(faces, key=lambda b: int(b[2]) * int(b[3]))

    # Detect eyes inside upper half of face ROI for alignment
    roi_gray = gray_eq[fy : fy + int(fh * 0.6), fx : fx + fw]
    eyes = _EYE_CASCADE.detectMultiScale(
        roi_gray,
        scaleFactor=1.1,
        minNeighbors=4,
        minSize=(max(12, fw // 10), max(12, fh // 10)),
    )

    angle_deg = 0.0
    eye_spacing_ratio = 0.42
    if len(eyes) >= 2:
        # Take two largest eye candidates sorted left-to-right
        top_eyes = sorted(eyes, key=lambda e: int(e[2]) * int(e[3]), reverse=True)[:2]
        top_eyes.sort(key=lambda e: e[0])
        (ex1, ey1, ew1, eh1), (ex2, ey2, ew2, eh2) = top_eyes
        c1 = (fx + ex1 + ew1 * 0.5, fy + ey1 + eh1 * 0.5)
        c2 = (fx + ex2 + ew2 * 0.5, fy + ey2 + eh2 * 0.5)
        dx = c2[0] - c1[0]
        dy = c2[1] - c1[1]
        if dx > fw * 0.15:
            raw_angle = math.degrees(math.atan2(dy, dx))
            if abs(raw_angle) <= 22.0:
                angle_deg = raw_angle
            eye_spacing_ratio = float(max(0.32, min(0.55, dx / max(1.0, fw))))

    # 3. Step B — Face Alignment & Gentle LAB Lighting Normalization
    face_cx = fx + fw * 0.5
    face_cy = fy + fh * 0.5
    if abs(angle_deg) > 0.5:
        rot_mat = cv2.getRotationMatrix2D((face_cx, face_cy), angle_deg, 1.0)
        rgb_aligned = cv2.warpAffine(
            rgb, rot_mat, (w_img, h_img), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101
        )
    else:
        rgb_aligned = rgb

    # Gentle CLAHE on L channel in LAB space
    lab = cv2.cvtColor(rgb_aligned, cv2.COLOR_RGB2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8))
    l_norm = clahe.apply(l_ch)
    # Blend 55% original L + 45% CLAHE L to keep natural skin contrast
    l_blend = cv2.addWeighted(l_ch, 0.55, l_norm, 0.45, 0)
    rgb_norm = cv2.cvtColor(cv2.merge([l_blend, a_ch, b_ch]), cv2.COLOR_LAB2RGB)

    # Crop expanded face region (for forehead, chin, and cheek blending)
    pad_x = int(fw * 0.16)
    pad_top = int(fh * 0.22)
    pad_bot = int(fh * 0.16)
    x0 = max(0, fx - pad_x)
    y0 = max(0, fy - pad_top)
    x1 = min(w_img, fx + fw + pad_x)
    y1 = min(h_img, fy + fh + pad_bot)
    face_crop = rgb_norm[y0:y1, x0:x1]

    if face_crop.size == 0:
        raise FaceDetectionError("Detected face region was too close to image boundary.")

    # 4. Step C — Estimate Skin Tone & 3D Facial Geometry Proportions
    ch, cw = face_crop.shape[:2]
    # Sample central cheek/forehead skin patch (avoiding hair/background)
    skin_patch = face_crop[int(ch * 0.36) : int(ch * 0.68), int(cw * 0.32) : int(cw * 0.68)]
    if skin_patch.size > 0:
        median_skin = np.median(skin_patch.reshape(-1, 3), axis=0)
    else:
        median_skin = np.array([225, 185, 152], dtype=np.float32)

    skin_rgb = (int(median_skin[0]), int(median_skin[1]), int(median_skin[2]))
    skin_hex = _rgb_to_hex(skin_rgb)

    # Estimate jaw-to-forehead width ratio for 3D head mesh adaptation
    aspect_ratio = float(max(0.85, min(1.25, fh / max(1.0, fw))))
    head_scale_x = float(max(0.88, min(1.12, 1.0 / math.sqrt(aspect_ratio))))
    head_scale_y = float(max(0.92, min(1.14, math.sqrt(aspect_ratio) * 1.02)))

    # 5. Step D & E — Synthesize Seamless 512x512 UV Head Texture
    tex_size = 512
    canvas = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    canvas[:, :] = np.array(skin_rgb, dtype=np.float32)

    # Add subtle organic skin micro-grain so non-frontal areas feel natural
    rng = np.random.default_rng(42)
    grain = rng.normal(0.0, 2.2, (tex_size, tex_size, 1)).astype(np.float32)
    canvas = np.clip(canvas + grain, 0, 255)

    # Target frontal face placement inside UV map:
    # Our sculpted LawyerAvatar head maps front hemisphere (-75deg..+75deg) into UV [0.22..0.78] x [0.16..0.84]
    dst_w = int(tex_size * 0.56)
    dst_h = int(tex_size * 0.68)
    dst_x0 = (tex_size - dst_w) // 2
    dst_y0 = int(tex_size * 0.16)

    face_resized = cv2.resize(face_crop, (dst_w, dst_h), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)

    # Build elliptical anatomical mask (forehead, cheeks, jawline — excludes corners & background)
    yy, xx = np.ogrid[:dst_h, :dst_w]
    cx_m = (dst_w - 1) * 0.5
    cy_m = (dst_h - 1) * 0.48
    rx = dst_w * 0.42
    ry = dst_h * 0.45
    ellip = ((xx - cx_m) / rx) ** 2 + ((yy - cy_m) / ry) ** 2
    mask = np.clip(1.0 - (ellip - 0.45) / 0.55, 0.0, 1.0).astype(np.float32)
    mask = cv2.GaussianBlur(mask, (45, 45), 14.0)
    mask_3 = mask[:, :, None]

    # Seamless alpha blend onto skin-toned UV canvas
    roi_dst = canvas[dst_y0 : dst_y0 + dst_h, dst_x0 : dst_x0 + dst_w]
    blended = face_resized * mask_3 + roi_dst * (1.0 - mask_3)
    canvas[dst_y0 : dst_y0 + dst_h, dst_x0 : dst_x0 + dst_w] = blended

    output_texture_path.parent.mkdir(parents=True, exist_ok=True)
    out_img = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8), mode="RGB")
    out_img.save(output_texture_path, format="PNG", optimize=True)

    return {
        "skin_tone": skin_hex,
        "face_geometry": {
            "scale_x": round(head_scale_x, 3),
            "scale_y": round(head_scale_y, 3),
            "eye_spacing_ratio": round(eye_spacing_ratio, 3),
            "alignment_angle_deg": round(angle_deg, 2),
            "detected_face_box": [int(fx), int(fy), int(fw), int(fh)],
            "pipeline": "opencv_haar_alignment_uv_blend_v1",
        },
    }
