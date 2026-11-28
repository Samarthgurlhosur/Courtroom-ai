"""
ComfyUI Local Inference Client for COURTROOM AI.
Connects to local ComfyUI instance running DreamShaper8 LCM on Apple Silicon Metal (MPS).
Zero API cost, open-weight photorealistic and forensic image generation.
"""

import json
import logging
import os
import random
import shutil
import time
import urllib.parse
import urllib.request
import uuid
from typing import Any, Dict, Optional, Tuple
from PIL import Image

logger = logging.getLogger("courtroom.comfy_client")

COMFY_HOST = os.environ.get("COMFY_HOST", "127.0.0.1:8188")
COMFY_CKPT = os.environ.get("COMFY_CKPT", "DreamShaper8_LCM.safetensors")
EVIDENCE_UPLOADS_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "uploads", "evidence")
)
COMFY_INPUT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "ComfyUI", "input")
)

os.makedirs(EVIDENCE_UPLOADS_DIR, exist_ok=True)
os.makedirs(COMFY_INPUT_DIR, exist_ok=True)


class ComfyUIClient:
    def __init__(self, host: str = COMFY_HOST, ckpt_name: str = COMFY_CKPT):
        self.host = host
        self.ckpt_name = ckpt_name
        self.base_url = f"http://{self.host}"

    def check_health(self) -> Dict[str, Any]:
        """Check if local ComfyUI server is online and operational."""
        try:
            req = urllib.request.Request(f"{self.base_url}/system_stats", headers={"User-Agent": "CourtroomAI"})
            with urllib.request.urlopen(req, timeout=3) as resp:
                data = json.loads(resp.read().decode())
                return {"online": True, "stats": data}
        except Exception as e:
            return {"online": False, "error": str(e)}

    def build_txt2img_workflow(
        self,
        prompt_text: str,
        negative_prompt: str = "blurry, low quality, distorted, cartoon, fake, watermark, oversaturated",
        width: int = 512,
        height: int = 512,
        steps: int = 5,
        cfg: float = 1.8,
        seed: Optional[int] = None,
        prefix: str = "courtroom_evidence",
    ) -> Dict[str, Any]:
        """
        Constructs a minimal, high-speed LCM generation graph.
        5 steps with LCM sampler achieves full convergence in ~2-4s on Apple Silicon MPS.
        """
        if seed is None:
            seed = random.randint(100000, 99999999)

        return {
            "3": {
                "inputs": {
                    "seed": seed,
                    "steps": steps,
                    "cfg": cfg,
                    "sampler_name": "lcm",
                    "scheduler": "sgm_uniform",
                    "denoise": 1.0,
                    "model": ["4", 0],
                    "positive": ["6", 0],
                    "negative": ["7", 0],
                    "latent_image": ["5", 0],
                },
                "class_type": "KSampler",
            },
            "4": {
                "inputs": {"ckpt_name": self.ckpt_name},
                "class_type": "CheckpointLoaderSimple",
            },
            "5": {
                "inputs": {"width": width, "height": height, "batch_size": 1},
                "class_type": "EmptyLatentImage",
            },
            "6": {
                "inputs": {"text": prompt_text, "clip": ["4", 1]},
                "class_type": "CLIPTextEncode",
            },
            "7": {
                "inputs": {"text": negative_prompt, "clip": ["4", 1]},
                "class_type": "CLIPTextEncode",
            },
            "8": {
                "inputs": {"samples": ["3", 0], "vae": ["4", 2]},
                "class_type": "VAEDecode",
            },
            "9": {
                "inputs": {"filename_prefix": prefix, "images": ["8", 0]},
                "class_type": "SaveImage",
            },
        }

    def build_img2img_workflow(
        self,
        prompt_text: str,
        image_filename: str,
        negative_prompt: str = "blurry, low quality, distorted, cartoon, fake, watermark, oversaturated",
        steps: int = 5,
        cfg: float = 1.8,
        denoise: float = 0.65,
        seed: Optional[int] = None,
        prefix: str = "courtroom_evidence",
    ) -> Dict[str, Any]:
        """
        Constructs an LCM img2img graph conditioned on a reference image.
        Uses LoadImage -> VAEEncode -> KSampler with denoise factor (default 0.65).
        """
        if seed is None:
            seed = random.randint(100000, 99999999)

        return {
            "1": {
                "inputs": {"image": image_filename},
                "class_type": "LoadImage",
            },
            "4": {
                "inputs": {"ckpt_name": self.ckpt_name},
                "class_type": "CheckpointLoaderSimple",
            },
            "2": {
                "inputs": {"pixels": ["1", 0], "vae": ["4", 2]},
                "class_type": "VAEEncode",
            },
            "6": {
                "inputs": {"text": prompt_text, "clip": ["4", 1]},
                "class_type": "CLIPTextEncode",
            },
            "7": {
                "inputs": {"text": negative_prompt, "clip": ["4", 1]},
                "class_type": "CLIPTextEncode",
            },
            "3": {
                "inputs": {
                    "seed": seed,
                    "steps": steps,
                    "cfg": cfg,
                    "sampler_name": "lcm",
                    "scheduler": "sgm_uniform",
                    "denoise": denoise,
                    "model": ["4", 0],
                    "positive": ["6", 0],
                    "negative": ["7", 0],
                    "latent_image": ["2", 0],
                },
                "class_type": "KSampler",
            },
            "8": {
                "inputs": {"samples": ["3", 0], "vae": ["4", 2]},
                "class_type": "VAEDecode",
            },
            "9": {
                "inputs": {"filename_prefix": prefix, "images": ["8", 0]},
                "class_type": "SaveImage",
            },
        }

    def _execute_workflow(
        self,
        workflow: Dict[str, Any],
        prefix: str,
        target_file_path: Optional[str],
        width: int,
        height: int,
        steps: int,
        max_poll_seconds: int,
        t0: float,
    ) -> Dict[str, Any]:
        try:
            req_data = json.dumps({"prompt": workflow}).encode("utf-8")
            req = urllib.request.Request(
                f"{self.base_url}/prompt",
                data=req_data,
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                prompt_res = json.loads(resp.read().decode())

            prompt_id = prompt_res.get("prompt_id")
            if not prompt_id:
                raise ValueError(f"ComfyUI did not return prompt_id: {prompt_res}")

            logger.info("ComfyUI prompt queued: %s", prompt_id)

            # Poll history until finished
            poll_start = time.time()
            while time.time() - poll_start < max_poll_seconds:
                try:
                    hist_req = urllib.request.Request(f"{self.base_url}/history/{prompt_id}")
                    with urllib.request.urlopen(hist_req, timeout=5) as h_resp:
                        hist = json.loads(h_resp.read().decode())

                    if prompt_id in hist:
                        prompt_hist = hist[prompt_id]
                        status = prompt_hist.get("status", {})
                        if status.get("status_str") == "error":
                            messages = status.get("messages", [])
                            raise RuntimeError(f"ComfyUI execution error: {messages}")

                        outputs = prompt_hist.get("outputs", {})
                        if "9" in outputs and "images" in outputs["9"]:
                            img_meta = outputs["9"]["images"][0]
                            filename = img_meta["filename"]
                            subfolder = img_meta.get("subfolder", "")
                            img_type = img_meta.get("type", "output")

                            # Fetch image bytes
                            view_params = urllib.parse.urlencode(
                                {"filename": filename, "subfolder": subfolder, "type": img_type}
                            )
                            view_url = f"{self.base_url}/view?{view_params}"
                            with urllib.request.urlopen(view_url, timeout=15) as v_resp:
                                img_bytes = v_resp.read()

                            # Save to permanent uploads evidence dir
                            local_dest = target_file_path or os.path.join(EVIDENCE_UPLOADS_DIR, filename)
                            os.makedirs(os.path.dirname(local_dest), exist_ok=True)
                            with open(local_dest, "wb") as f:
                                f.write(img_bytes)

                            elapsed = time.time() - t0
                            file_size = len(img_bytes)
                            logger.info(
                                "Generated image %s (%d bytes) in %.2fs (Prompt ID: %s)",
                                filename,
                                file_size,
                                elapsed,
                                prompt_id,
                            )

                            return {
                                "success": True,
                                "prompt_id": prompt_id,
                                "file_name": os.path.basename(local_dest),
                                "file_path": local_dest,
                                "url": f"/uploads/evidence/{os.path.relpath(local_dest, EVIDENCE_UPLOADS_DIR)}",
                                "file_size": file_size,
                                "generation_time": round(elapsed, 2),
                                "model": self.ckpt_name,
                                "dimensions": [width, height],
                                "steps": steps,
                            }
                except Exception as e:
                    if "ComfyUI execution error" in str(e):
                        raise
                    time.sleep(0.5)

                time.sleep(0.4)

            raise TimeoutError(f"ComfyUI generation timed out after {max_poll_seconds}s")

        except Exception as err:
            logger.error("ComfyUI generation failed: %s", err)
            return {
                "success": False,
                "error": str(err),
                "generation_time": round(time.time() - t0, 2),
            }

    def generate_image(
        self,
        prompt_text: str,
        negative_prompt: str = "blurry, bad quality, cartoon, deformed",
        width: int = 512,
        height: int = 512,
        steps: int = 5,
        cfg: float = 1.8,
        seed: Optional[int] = None,
        prefix: str = "courtroom_evidence",
        target_file_path: Optional[str] = None,
        max_poll_seconds: int = 90,
    ) -> Dict[str, Any]:
        """
        Submits generation prompt to local ComfyUI, polls for completion,
        and saves the resulting PNG to the uploads/evidence folder or target_file_path.
        """
        t0 = time.time()
        workflow = self.build_txt2img_workflow(
            prompt_text=prompt_text,
            negative_prompt=negative_prompt,
            width=width,
            height=height,
            steps=steps,
            cfg=cfg,
            seed=seed,
            prefix=prefix,
        )
        return self._execute_workflow(
            workflow=workflow,
            prefix=prefix,
            target_file_path=target_file_path,
            width=width,
            height=height,
            steps=steps,
            max_poll_seconds=max_poll_seconds,
            t0=t0,
        )

    def generate_image_with_reference(
        self,
        prompt_text: str,
        negative_prompt: str = "blurry, bad quality, cartoon, deformed",
        ref_image_path: Optional[str] = None,
        reference_image_path: Optional[str] = None,
        denoise: float = 0.65,
        width: int = 512,
        height: int = 512,
        steps: int = 5,
        cfg: float = 1.8,
        seed: Optional[int] = None,
        prefix: str = "courtroom_evidence",
        target_file_path: Optional[str] = None,
        max_poll_seconds: int = 120,
    ) -> Dict[str, Any]:
        """
        Generates an image conditioned on a reference stock image via ComfyUI img2img.
        Copies the reference image into ComfyUI/input/ so LoadImage can access it.
        Falls back to txt2img if ref_image_path is invalid or unavailable.
        """
        t0 = time.time()
        ref_filename = None
        actual_ref_path = ref_image_path or reference_image_path

        if actual_ref_path and os.path.exists(actual_ref_path):
            try:
                # Verify it's a real raster image
                with Image.open(actual_ref_path) as img:
                    img.verify()
                
                # Copy into ComfyUI input folder
                unique_name = f"ref_{uuid.uuid4().hex[:8]}_{os.path.basename(actual_ref_path)}"
                dest_input = os.path.join(COMFY_INPUT_DIR, unique_name)
                shutil.copy2(actual_ref_path, dest_input)
                ref_filename = unique_name
                logger.info("Prepared reference image in ComfyUI input: %s", ref_filename)
            except Exception as e:
                logger.warning("Could not use reference image %s (%s). Falling back to txt2img.", actual_ref_path, e)

        if ref_filename:
            workflow = self.build_img2img_workflow(
                prompt_text=prompt_text,
                image_filename=ref_filename,
                negative_prompt=negative_prompt,
                steps=steps,
                cfg=cfg,
                denoise=denoise,
                seed=seed,
                prefix=prefix,
            )
        else:
            workflow = self.build_txt2img_workflow(
                prompt_text=prompt_text,
                negative_prompt=negative_prompt,
                width=width,
                height=height,
                steps=steps,
                cfg=cfg,
                seed=seed,
                prefix=prefix,
            )

        return self._execute_workflow(
            workflow=workflow,
            prefix=prefix,
            target_file_path=target_file_path,
            width=width,
            height=height,
            steps=steps,
            max_poll_seconds=max_poll_seconds,
            t0=t0,
        )


comfy_client = ComfyUIClient()
