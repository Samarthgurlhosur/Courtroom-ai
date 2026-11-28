"""
FFmpeg Sequence Animator for COURTROOM AI.
Generates playable H.264 MP4 videos from generated evidence images and sequence panels.
Features:
- Pan and zoom (Ken Burns cinematic effect)
- Dynamic forensic timecode overlay
- Camera ID / Channel tag
- Courtroom evidence badge
- 100% native open-source local FFmpeg execution
"""

import logging
import os
import subprocess
import time
from typing import Any, Dict, List, Optional
import imageio_ffmpeg

logger = logging.getLogger("courtroom.ffmpeg_animator")

EVIDENCE_UPLOADS_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "uploads", "evidence")
)
os.makedirs(EVIDENCE_UPLOADS_DIR, exist_ok=True)


class FFmpegAnimator:
    def __init__(self):
        self.ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
        self.font_file = self._find_system_font()

    def _find_system_font(self) -> str:
        candidates = [
            "/System/Library/Fonts/Helvetica.ttc",
            "/System/Library/Fonts/SFCompact.ttf",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/Library/Fonts/Arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
        for c in candidates:
            if os.path.exists(c):
                return c
        return ""

    def animate_still_image(
        self,
        input_image_path: str,
        output_filename: str,
        duration: float = 4.0,
        fps: int = 24,
        timecode: str = "23:14:02 IST",
        label: str = "CCTV FORENSIC RECONSTRUCTION",
        zoom_speed: float = 0.002,
        max_zoom: float = 1.25,
    ) -> Dict[str, Any]:
        """
        Animates a single generated evidence image into a smooth Ken Burns pan/zoom sequence.
        Outputs a standard H.264/MP4 file playable in all web browsers.
        """
        t0 = time.time()
        output_path = os.path.join(EVIDENCE_UPLOADS_DIR, output_filename)
        total_frames = int(duration * fps)

        # Build filter graph with pan/zoom and forensic HUD overlay
        zoom_filter = (
            f"zoompan=z='min(zoom+{zoom_speed},{max_zoom})':"
            "x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
            f"d={total_frames}:s=512x512:fps={fps}"
        )

        filter_parts = [zoom_filter]

        # Draw HUD overlays if font is available
        if self.font_file:
            safe_text = f"{timecode} — {label}".replace(":", "\\:")
            text_filter = (
                f"drawtext=fontfile='{self.font_file}':"
                f"text='{safe_text}':"
                "fontcolor=0x00FFCC:fontsize=13:"
                "box=1:boxcolor=0x000000@0.75:boxborderw=5:"
                "x=16:y=h-36"
            )
            # Add top-right REC indicator
            rec_filter = (
                f"drawtext=fontfile='{self.font_file}':"
                "text='● REC [CH-04]':"
                "fontcolor=0xFF3333:fontsize=13:"
                "box=1:boxcolor=0x000000@0.7:boxborderw=4:"
                "x=w-text_w-16:y=16"
            )
            filter_parts.append(text_filter)
            filter_parts.append(rec_filter)

        filter_graph = ",".join(filter_parts)

        cmd = [
            self.ffmpeg_exe,
            "-y",
            "-loop", "1",
            "-i", input_image_path,
            "-vf", filter_graph,
            "-c:v", "libx264",
            "-t", str(duration),
            "-pix_fmt", "yuv420p",
            output_path,
        ]

        try:
            res = subprocess.run(cmd, capture_output=True, text=True, check=True)
            elapsed = time.time() - t0
            file_size = os.path.getsize(output_path)
            logger.info("Generated MP4 animation %s (%d bytes) in %.2fs", output_filename, file_size, elapsed)

            return {
                "success": True,
                "file_name": output_filename,
                "file_path": output_path,
                "url": f"/uploads/evidence/{output_filename}",
                "file_size": file_size,
                "duration": duration,
                "fps": fps,
                "resolution": [512, 512],
                "codec": "h264",
                "generation_time": round(elapsed, 2),
            }
        except subprocess.CalledProcessError as e:
            logger.error("FFmpeg error: %s\nStderr: %s", e, e.stderr)
            return {
                "success": False,
                "error": e.stderr or str(e),
                "generation_time": round(time.time() - t0, 2),
            }

    def compile_multi_frame_animation(
        self,
        image_paths: List[str],
        output_filename: str,
        duration_per_frame: float = 1.5,
        fps: int = 24,
        timecode: str = "00:00:00 IST",
        label: str = "FORENSIC RECONSTRUCTION",
    ) -> Dict[str, Any]:
        """
        Compiles multiple sequential evidence images into an animated MP4.
        If a single image is provided, delegates to animate_still_image.
        """
        if not image_paths:
            return {"success": False, "error": "No image paths provided"}

        if len(image_paths) == 1:
            return self.animate_still_image(
                input_image_path=image_paths[0],
                output_filename=output_filename,
                duration=max(duration_per_frame * 2.5, 3.5),
                fps=fps,
                timecode=timecode,
                label=label,
            )

        t0 = time.time()
        output_path = output_filename if os.path.isabs(output_filename) else os.path.join(EVIDENCE_UPLOADS_DIR, output_filename)
        os.makedirs(os.path.dirname(output_path), exist_ok=True)

        concat_txt_path = output_path + ".concat.txt"
        with open(concat_txt_path, "w", encoding="utf-8") as f:
            for p in image_paths:
                f.write(f"file '{os.path.abspath(p)}'\n")
                f.write(f"duration {duration_per_frame}\n")
            f.write(f"file '{os.path.abspath(image_paths[-1])}'\n")

        total_duration = duration_per_frame * len(image_paths)
        filter_parts = ["scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2"]

        if self.font_file:
            safe_text = f"{timecode} — {label}".replace(":", "\\:")
            text_filter = (
                f"drawtext=fontfile='{self.font_file}':"
                f"text='{safe_text}':"
                "fontcolor=0x00FFCC:fontsize=13:"
                "box=1:boxcolor=0x000000@0.75:boxborderw=5:"
                "x=16:y=h-36"
            )
            rec_filter = (
                f"drawtext=fontfile='{self.font_file}':"
                "text='● REC [CH-04]':"
                "fontcolor=0xFF3333:fontsize=13:"
                "box=1:boxcolor=0x000000@0.7:boxborderw=4:"
                "x=w-text_w-16:y=16"
            )
            filter_parts.append(text_filter)
            filter_parts.append(rec_filter)

        filter_graph = ",".join(filter_parts)

        cmd = [
            self.ffmpeg_exe,
            "-y",
            "-f", "concat",
            "-safe", "0",
            "-i", concat_txt_path,
            "-vf", filter_graph,
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-r", str(fps),
            "-t", str(total_duration),
            output_path,
        ]

        try:
            res = subprocess.run(cmd, capture_output=True, text=True, check=True)
            if os.path.exists(concat_txt_path):
                os.remove(concat_txt_path)
            elapsed = time.time() - t0
            file_size = os.path.getsize(output_path)
            logger.info("Compiled multi-frame MP4 (%d frames, %d bytes) in %.2fs", len(image_paths), file_size, elapsed)

            rel_url = f"/uploads/evidence/{os.path.relpath(output_path, EVIDENCE_UPLOADS_DIR)}"
            return {
                "success": True,
                "file_name": os.path.basename(output_path),
                "file_path": output_path,
                "url": rel_url,
                "file_size": file_size,
                "duration": total_duration,
                "fps": fps,
                "frames_count": len(image_paths),
                "codec": "h264",
                "generation_time": round(elapsed, 2),
            }
        except subprocess.CalledProcessError as e:
            if os.path.exists(concat_txt_path):
                os.remove(concat_txt_path)
            logger.error("FFmpeg multi-frame error: %s\nStderr: %s", e, e.stderr)
            return {
                "success": False,
                "error": e.stderr or str(e),
                "generation_time": round(time.time() - t0, 2),
            }


ffmpeg_animator = FFmpegAnimator()
