"""
Stock Image Discovery and Intelligent Selection Service for COURTROOM AI.
Discovers, validates, and indexes stock images recursively across the project uploads directory.
Intelligently matches canonical case facts, timeline, location, and exhibit requirements
to select the most relevant visual references for ComfyUI latent conditioning.
"""

import os
import json
import logging
from typing import Any, Dict, List, Optional
from PIL import Image

logger = logging.getLogger("courtroom.stock_image_service")

UPLOADS_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "uploads")
)
EVIDENCE_DIR = os.path.join(UPLOADS_ROOT, "evidence")
INVENTORY_CACHE_FILE = os.path.join(EVIDENCE_DIR, "stock_inventory.json")

SUPPORTED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


class StockImageService:
    _inventory_cache: Optional[List[Dict[str, Any]]] = None

    @classmethod
    def index_stock_images(cls, force_reindex: bool = False) -> List[Dict[str, Any]]:
        """
        Recursively discovers all valid image files in the uploads folder,
        extracts metadata (dimensions, format, size), and builds visual scene tags.
        """
        if cls._inventory_cache is not None and not force_reindex:
            return cls._inventory_cache

        # Check if serialized cache exists and is fresh
        if not force_reindex and os.path.exists(INVENTORY_CACHE_FILE):
            try:
                with open(INVENTORY_CACHE_FILE, "r", encoding="utf-8") as f:
                    cached = json.load(f)
                    if isinstance(cached, list) and len(cached) > 0:
                        cls._inventory_cache = cached
                        logger.info("Loaded %d indexed stock images from cache", len(cached))
                        return cached
            except Exception as e:
                logger.warning("Failed to load stock inventory cache: %s", e)

        inventory: List[Dict[str, Any]] = []
        search_dirs = [UPLOADS_ROOT]

        for s_dir in search_dirs:
            if not os.path.exists(s_dir):
                continue
            for root, _, files in os.walk(s_dir):
                for fname in sorted(files):
                    ext = os.path.splitext(fname)[1].lower()
                    if ext not in SUPPORTED_EXTENSIONS:
                        continue

                    full_path = os.path.join(root, fname)
                    # Verify this is a real raster image, not an SVG or text file
                    try:
                        with Image.open(full_path) as img:
                            img.verify()
                        with Image.open(full_path) as img:
                            w, h = img.size
                            fmt = img.format or ext.replace(".", "").upper()
                    except Exception:
                        continue  # Skip invalid or corrupted images

                    file_size = os.path.getsize(full_path)
                    if file_size < 1000:
                        continue  # Skip empty or placeholder icon files

                    rel_path = os.path.relpath(full_path, UPLOADS_ROOT)
                    meta = cls._analyze_image_scene(full_path, fname, rel_path, w, h)

                    inventory.append({
                        "path": full_path,
                        "relative_path": rel_path,
                        "filename": fname,
                        "format": fmt,
                        "dimensions": [w, h],
                        "file_size": file_size,
                        "scene_type": meta["scene_type"],
                        "description": meta["description"],
                        "objects_visible": meta["objects_visible"],
                        "environment": meta["environment"],
                        "relevance_tags": meta["relevance_tags"],
                    })

        cls._inventory_cache = inventory
        logger.info("Successfully indexed %d valid stock images", len(inventory))

        # Cache to disk for persistence
        try:
            os.makedirs(os.path.dirname(INVENTORY_CACHE_FILE), exist_ok=True)
            with open(INVENTORY_CACHE_FILE, "w", encoding="utf-8") as f:
                json.dump(inventory, f, indent=2)
        except Exception as e:
            logger.warning("Could not persist stock inventory to %s: %s", INVENTORY_CACHE_FILE, e)

        return inventory

    @classmethod
    def _analyze_image_scene(cls, path: str, fname: str, rel_path: str, w: int, h: int) -> Dict[str, Any]:
        """Categorizes and derives scene semantics from image path, directory structure, and metadata."""
        lower_path = rel_path.lower()
        lower_name = fname.lower()

        # 1. Traffic / Intersection / Collision
        if any(k in lower_path for k in ["accident", "collision", "intersection", "rainy", "crash", "mact"]):
            return {
                "scene_type": "traffic_intersection",
                "description": "Urban roadway intersection with traffic lights, asphalt pavement, and vehicle positioning marks.",
                "objects_visible": ["vehicles", "asphalt", "traffic light", "road markings", "skid marks"],
                "environment": "outdoor_urban_rainy",
                "relevance_tags": ["intersection", "collision", "rain", "traffic", "vehicle", "car", "stop line", "case_01"],
            }

        # 2. Highway / Gantry / Merge
        elif any(k in lower_path for k in ["highway", "gantry", "speed", "lane", "freeway"]):
            return {
                "scene_type": "highway_corridor",
                "description": "Multi-lane arterial highway corridor with gantry surveillance angle and lane dividers.",
                "objects_visible": ["multi-lane highway", "vehicles", "lane markings", "overhead gantry"],
                "environment": "outdoor_highway_afternoon",
                "relevance_tags": ["highway", "merge", "lane change", "gantry", "surveillance", "speed", "case_02"],
            }

        # 3. Parking Lot / Supermarket / Commercial
        elif any(k in lower_path for k in ["parking", "stall", "supermarket", "grocer", "aisle"]):
            return {
                "scene_type": "parking_facility",
                "description": "Commercial parking facility with painted parking bays, reversing vehicle clearance, and pedestrian corridor.",
                "objects_visible": ["parking stalls", "vehicles", "bumper", "asphalt bays", "grocery storefront"],
                "environment": "commercial_parking_overcast",
                "relevance_tags": ["parking", "reverse", "stall", "aisle", "supermarket", "cart", "case_03"],
            }

        # 4. School / Classroom / Trophy / Interior
        elif any(k in lower_path for k in ["trophy", "school", "hallway", "corridor", "classroom", "lab"]):
            return {
                "scene_type": "school_interior",
                "description": "Educational facility hallway outside science lab with classroom doorways, lockers, and display cabinetry.",
                "objects_visible": ["school hallway", "classroom doors", "cabinet", "trophy display", "notebooks"],
                "environment": "indoor_school_daylight",
                "relevance_tags": ["school", "hallway", "trophy", "lab", "cabinet", "science", "case_trophy"],
            }

        # 5. Park / Bicycle / Outdoor Path
        elif any(k in lower_path for k in ["bicycle", "bike", "park", "path", "greenwood"]):
            return {
                "scene_type": "park_pathway",
                "description": "Community park recreational asphalt bike path bordered by green lawn and trees.",
                "objects_visible": ["asphalt pathway", "park trees", "grass", "bicycle lane", "mountain bike"],
                "environment": "outdoor_park_sunny",
                "relevance_tags": ["park", "bike", "bicycle", "path", "chain", "gears", "case_bicycle"],
            }

        # 6. Crime Scene / Locus In Quo
        elif any(k in lower_path for k in ["davangere", "homicide", "murder", "crime", "alley"]):
            return {
                "scene_type": "crime_scene",
                "description": "Forensic locus in quo with perimeter cordons, streetlamps, and numbered evidence markers.",
                "objects_visible": ["street alleyway", "evidence markers", "lamppost", "asphalt", "chalk outlines"],
                "environment": "outdoor_night_forensic",
                "relevance_tags": ["crime scene", "alleyway", "evidence marker", "forensic", "night"],
            }

        # 7. Land Survey / Property
        elif any(k in lower_path for k in ["mysore", "property", "drone", "survey", "boundary", "cadastral"]):
            return {
                "scene_type": "land_survey",
                "description": "Topographical aerial site inspection displaying property boundaries and road access corridors.",
                "objects_visible": ["land parcel", "boundary stones", "fencing", "access road"],
                "environment": "outdoor_aerial_daylight",
                "relevance_tags": ["property", "survey", "boundary", "land", "drone"],
            }

        # 8. Cyber / Terminal / Server
        elif any(k in lower_path for k in ["cyber", "terminal", "server", "bengaluru", "network"]):
            return {
                "scene_type": "cyber_terminal",
                "description": "Forensic cyber investigation terminal screen with server hardware and indicator lights.",
                "objects_visible": ["workstation monitor", "server rack lights", "console logs"],
                "environment": "indoor_server_room_dark",
                "relevance_tags": ["cyber", "terminal", "server", "telemetry", "digital"],
            }

        # 9. General Stock / Exhibit
        else:
            return {
                "scene_type": "general_forensic",
                "description": f"Archived forensic visual reference from {fname}.",
                "objects_visible": ["investigation locus", "environmental backdrop"],
                "environment": "standard_forensic_lighting",
                "relevance_tags": ["general", "evidence", "archive", "exhibit"],
            }

    @classmethod
    def select_stock_references(
        cls,
        case: Any,
        exhibit: Any,
        required_count: int = 1,
        instruction: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Intelligently matches case facts, location, domain, exhibit details,
        and optional user refinement instructions against the indexed stock images.
        Guarantees that distinct predefined cases receive distinct, relevant references,
        and allows user prompt refinements to influence stock image scoring.
        """
        inventory = cls.index_stock_images()
        case_id = getattr(case, "id", "")
        incident_type = (getattr(case, "incident_type", "") or "").lower()
        location = (getattr(case, "location", "") or "").lower()
        title = (getattr(case, "title", "") or "").lower()
        summary = (getattr(case, "summary", "") or "").lower()
        crit_fact = (getattr(exhibit, "critical_fact", "") or "").lower()
        instr_lower = (instruction or "").lower()

        # Domain and keyword profile per case
        target_tags: List[str] = []
        target_scene = "general_forensic"

        if "trophy" in case_id or "school" in location or "trophy" in title:
            target_scene = "school_interior"
            target_tags = ["school", "hallway", "trophy", "lab", "cabinet", "science", "case_trophy"]
        elif "bicycle" in case_id or "bike" in title or "park" in location:
            target_scene = "park_pathway"
            target_tags = ["park", "bike", "bicycle", "path", "chain", "gears", "case_bicycle"]
        elif "case_01" in case_id or "rainy" in title or "intersection" in location:
            target_scene = "traffic_intersection"
            target_tags = ["intersection", "collision", "rain", "traffic", "vehicle", "case_01"]
        elif "case_02" in case_id or "highway" in title or "highway" in location:
            target_scene = "highway_corridor"
            target_tags = ["highway", "merge", "lane change", "gantry", "surveillance", "case_02"]
        elif "case_03" in case_id or "parking" in title or "supermarket" in location:
            target_scene = "parking_facility"
            target_tags = ["parking", "reverse", "stall", "aisle", "supermarket", "case_03"]
        elif any(k in incident_type for k in ["murder", "homicide", "kill", "assault"]):
            target_scene = "crime_scene"
            target_tags = ["crime scene", "alleyway", "evidence marker", "forensic"]
        elif any(k in incident_type for k in ["property", "partition", "land", "boundary"]):
            target_scene = "land_survey"
            target_tags = ["property", "survey", "boundary", "land", "drone"]
        elif any(k in incident_type for k in ["cyber", "data", "server"]):
            target_scene = "cyber_terminal"
            target_tags = ["cyber", "terminal", "server"]

        # Adapt scoring if user instruction explicitly requests specific scene elements
        if instr_lower:
            if any(k in instr_lower for k in ["dark", "night", "dim", "shadow"]):
                target_tags.append("dark")
            if any(k in instr_lower for k in ["camera", "cctv", "lens", "surveillance"]):
                target_tags.append("cctv")
            if any(k in instr_lower for k in ["closer", "zoom", "detail", "tight"]):
                target_tags.append("close")
            if any(k in instr_lower for k in ["wide", "overhead", "aerial", "high angle"]):
                target_tags.append("overhead")

        # Score candidates
        scored: List[tuple[int, Dict[str, Any]]] = []
        for item in inventory:
            score = 0
            if item["scene_type"] == target_scene:
                score += 50
            for tag in target_tags:
                if tag in item["relevance_tags"]:
                    score += 20
                if tag in item["relative_path"].lower():
                    score += 15
            # Deduct points if image belongs to another specific case directory
            for other_cid in ["case_trophy", "case_bicycle", "case_01", "case_02", "case_03"]:
                if other_cid != case_id and other_cid in item["relative_path"].lower():
                    score -= 40
            scored.append((score, item))

        scored.sort(key=lambda x: x[0], reverse=True)

        selected: List[Dict[str, Any]] = []
        for score, item in scored:
            if score > 0 and len(selected) < required_count:
                reason = cls._generate_selection_reason(case, exhibit, item)
                selected.append({
                    "image_path": item["path"],
                    "filename": item["filename"],
                    "relative_path": item["relative_path"],
                    "dimensions": item["dimensions"],
                    "scene_type": item["scene_type"],
                    "selection_reason": reason,
                    "relevance_score": score,
                })

        # If no matching stock image exists (score <= 0 or empty inventory),
        # create a dedicated reference scene using local ComfyUI or create a synthesized anchor
        if not selected:
            fallback_ref = cls._create_or_get_fallback_reference(case, exhibit, target_scene)
            if fallback_ref:
                selected.append(fallback_ref)

        return selected

    @classmethod
    def _generate_selection_reason(cls, case: Any, exhibit: Any, item: Dict[str, Any]) -> str:
        """Explains why this specific stock image was chosen for the case."""
        case_title = getattr(case, "title", "Case")
        loc = getattr(case, "location", "Incident Location")
        return (
            f"Selected stock asset '{item['filename']}' ({item['scene_type']}) matching environment "
            f"and spatial characteristics of '{case_title}' situated at {loc}. "
            f"Used as visual composition and lighting reference for AI latent conditioning."
        )

    @classmethod
    def _create_or_get_fallback_reference(
        cls,
        case: Any,
        exhibit: Any,
        target_scene: str,
    ) -> Optional[Dict[str, Any]]:
        """
        When no existing stock image matches a specific predefined case domain
        (e.g., Oakridge school lab or Greenwood bike path), generates a high-fidelity
        establishing reference image via ComfyUI and registers it into the stock catalog.
        """
        case_id = getattr(case, "id", "case")
        ref_filename = f"stock_ref_{case_id}_{target_scene}.png"
        ref_target_path = os.path.join(EVIDENCE_DIR, ref_filename)

        if os.path.exists(ref_target_path):
            return {
                "image_path": ref_target_path,
                "filename": ref_filename,
                "relative_path": f"evidence/{ref_filename}",
                "dimensions": [512, 512],
                "scene_type": target_scene,
                "selection_reason": f"Established reference image for {case.title} at {case.location}.",
                "relevance_score": 100,
            }

        # Build appropriate prompt for establishing reference
        prompt = ""
        if target_scene == "school_interior":
            prompt = (
                "Forensic establishing wide angle view of Oakridge School corridor outside Science Lab 3, "
                "polished linoleum floor, classroom door with glass window, wooden trophy display cabinet "
                "with golden 1st place award inside, natural afternoon window lighting, authentic documentary photography, sharp focus"
            )
        elif target_scene == "park_pathway":
            prompt = (
                "Recreational Greenwood Community Park asphalt bike path on a clear sunny weekend, "
                "green trees, manicured park lawn, painted white bike lane marker, flat asphalt path, "
                "clean documentary photography, sharp 8k raw photo"
            )
        elif target_scene == "traffic_intersection":
            prompt = (
                "Overhead traffic surveillance camera view of 4th Avenue and Pine Street intersection, "
                "heavy rain, wet reflective asphalt, traffic lights, lane markings, realistic documentary"
            )
        elif target_scene == "highway_corridor":
            prompt = (
                "CalTrans highway surveillance gantry view of Highway 101 Northbound, multi-lane roadway, "
                "late afternoon sunlight, dashed lane dividers, high angle realistic CCTV"
            )
        elif target_scene == "parking_facility":
            prompt = (
                "GreenGrocer supermarket parking facility main aisle 4, painted parking stalls, asphalt bays, "
                "commercial store awning, overcast daylight, authentic CCTV angle"
            )
        else:
            prompt = f"Forensic investigation scene at {case.location}, documentary photography, 4k"

        try:
            from .comfy_client import comfy_client
            logger.info("Generating establishing reference image for %s: %s", case_id, prompt[:60])
            gen_res = comfy_client.generate_image(
                prompt_text=prompt,
                negative_prompt="blurry, cartoon, 3d render, plastic, fake, stick figures",
                width=512,
                height=512,
                steps=5,
                cfg=1.8,
                prefix=f"ref_{case_id[:6]}",
                target_file_path=ref_target_path,
                max_poll_seconds=90,
            )
            if gen_res.get("success") and os.path.exists(ref_target_path):
                # Invalidate inventory cache so new reference is cataloged
                cls._inventory_cache = None
                return {
                    "image_path": ref_target_path,
                    "filename": ref_filename,
                    "relative_path": f"evidence/{ref_filename}",
                    "dimensions": [512, 512],
                    "scene_type": target_scene,
                    "selection_reason": f"Dynamically established AI reference scene for '{case.title}' matching locus at {case.location}.",
                    "relevance_score": 100,
                }
        except Exception as e:
            logger.error("Failed to generate fallback reference for %s: %s", case_id, e)

        return None


stock_image_service = StockImageService()
