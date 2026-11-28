"""
Central Prompt Logger and Single Source of Truth for COURTROOM AI.
Manages backend/app/uploads/evidence/prompt.md:
- Records dynamically generated prompts before ComfyUI submission.
- Serves as the authoritative source read before dispatching to ComfyUI.
- Updates metadata with ComfyUI prompt IDs, generated output files, and execution status.
- Implements thread-safe file operations and avoids duplicates on retries.
"""

import os
import re
import threading
from datetime import datetime
from typing import Any, Dict, List, Optional

PROMPT_LOG_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "uploads", "evidence", "prompt.md")
)

_LOG_LOCK = threading.Lock()


class PromptLogService:
    @classmethod
    def get_log_path(cls) -> str:
        os.makedirs(os.path.dirname(PROMPT_LOG_PATH), exist_ok=True)
        return PROMPT_LOG_PATH

    @classmethod
    def _ensure_file_initialized(cls) -> None:
        log_path = cls.get_log_path()
        if not os.path.exists(log_path):
            with open(log_path, "w", encoding="utf-8") as f:
                f.write(
                    "# COURTROOM AI — IMAGE GENERATION PROMPT LOG\n\n"
                    "> Central authoritative registry of dynamic case-specific visual prompts submitted to ComfyUI.\n\n"
                )

    @classmethod
    def record_exhibit_prompts(
        cls,
        case_id: str,
        case_type: str,
        location: str,
        exhibit_id: str,
        visual_type: str,
        sequence_id: str,
        frames: List[Dict[str, Any]],
        model_name: str = "DreamShaper8_LCM.safetensors",
        status: str = "Queued",
        stock_references: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Records a newly planned visual exhibit and its frame prompts into prompt.md.
        Includes selected stock image references and their selection reasoning.
        If an entry for this case & exhibit already exists, it is refreshed cleanly without duplication.
        """
        with _LOG_LOCK:
            cls._ensure_file_initialized()
            log_path = cls.get_log_path()

            with open(log_path, "r", encoding="utf-8") as f:
                content = f.read()

            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S IST")

            # Build markdown block for this exhibit
            lines = [
                f"### Exhibit: {exhibit_id}",
                f"Type: {visual_type}",
                f"Sequence ID: {sequence_id}",
                "",
            ]

            if stock_references:
                lines.append("#### Stock Image References")
                for idx, ref in enumerate(stock_references, 1):
                    fn = ref.get("filename", "reference.png")
                    dims = ref.get("dimensions", [512, 512])
                    stype = ref.get("scene_type", "reference")
                    reason = ref.get("selection_reason", "Visual reference")
                    lines.append(f"- Reference {idx}: `{fn}` ({dims[0]}x{dims[1]}, Scene: {stype})")
                    lines.append(f"  *Selection Reason:* {reason}")
                lines.append("")

            for frame in frames:
                fn = frame.get("frame_number", 1)
                pos_prompt = frame.get("prompt", "").strip()
                neg_prompt = frame.get("negative_prompt", "").strip()
                scene_desc = frame.get("scene_description", "").strip()

                lines.append(f"#### Frame {fn} Prompt")
                if scene_desc:
                    lines.append(f"*Visual Scene:* {scene_desc}")
                lines.append(f"**Positive:** {pos_prompt}")
                if neg_prompt:
                    lines.append(f"**Negative:** {neg_prompt}")
                lines.append("")

            lines.extend([
                "#### Generation Metadata",
                f"- Model: {model_name}",
                f"- ComfyUI Prompt ID: Pending",
                f"- Output files: Pending",
                f"- Generation status: {status}",
                f"- Timestamp: {timestamp}",
                "",
            ])
            new_exhibit_block = "\n".join(lines)

            # Check if Case header already exists
            case_header_pattern = rf"## Case: {re.escape(case_id)}\nCase Type: [^\n]+\nLocation: [^\n]+"
            case_header = f"## Case: {case_id}\nCase Type: {case_type}\nLocation: {location}\n"

            if f"## Case: {case_id}" in content:
                # Find exhibit under this case if present
                exhibit_marker = f"### Exhibit: {exhibit_id}\n"
                if exhibit_marker in content:
                    # Replace existing exhibit block
                    pattern = rf"### Exhibit: {re.escape(exhibit_id)}\n.*?(?=\n### Exhibit:|\n## Case:|\Z)"
                    content = re.sub(pattern, new_exhibit_block.strip() + "\n", content, flags=re.DOTALL)
                else:
                    # Append exhibit under existing case section
                    case_match = re.search(rf"## Case: {re.escape(case_id)}.*?(?=\n## Case:|\Z)", content, flags=re.DOTALL)
                    if case_match:
                        matched_case_text = case_match.group(0).rstrip()
                        updated_case_text = f"{matched_case_text}\n\n{new_exhibit_block}"
                        content = content.replace(case_match.group(0), updated_case_text)
                    else:
                        content += f"\n{new_exhibit_block}\n"
            else:
                # New case entry
                content = content.rstrip() + f"\n\n{case_header}\n{new_exhibit_block}\n"

            with open(log_path, "w", encoding="utf-8") as f:
                f.write(content)

            return {
                "case_id": case_id,
                "exhibit_id": exhibit_id,
                "sequence_id": sequence_id,
                "frames": frames,
            }

    @classmethod
    def record_refined_exhibit_prompts(
        cls,
        case_id: str,
        case_type: str,
        location: str,
        exhibit_id: str,
        generation_id: str,
        instruction: str,
        visual_type: str,
        sequence_id: str,
        frames: List[Dict[str, Any]],
        model_name: str = "DreamShaper8_LCM.safetensors",
        status: str = "Queued",
        stock_references: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Appends a newly refined visual exhibit generation block into prompt.md.
        Preserves all prior generation history and logs generation ID, user instructions,
        stock image references, and multi-frame prompts.
        """
        with _LOG_LOCK:
            cls._ensure_file_initialized()
            log_path = cls.get_log_path()

            with open(log_path, "r", encoding="utf-8") as f:
                content = f.read()

            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S IST")

            # Build markdown block for this refined generation
            lines = [
                f"### Exhibit: {exhibit_id} (Generation: {generation_id})",
                f"Type: {visual_type}",
                f"Sequence ID: {sequence_id}",
                f"Generation ID: {generation_id}",
                f"Refinement Instructions: \"{instruction}\"",
                f"Timestamp: {timestamp}",
                "",
            ]

            if stock_references:
                lines.append("#### Stock Image References")
                for idx, ref in enumerate(stock_references, 1):
                    fn = ref.get("filename", "reference.png")
                    dims = ref.get("dimensions", [512, 512])
                    stype = ref.get("scene_type", "reference")
                    reason = ref.get("selection_reason", "Visual reference")
                    lines.append(f"- Reference {idx}: `{fn}` ({dims[0]}x{dims[1]}, Scene: {stype})")
                    lines.append(f"  *Selection Reason:* {reason} (Refinement: \"{instruction[:60]}\")")
                lines.append("")

            for frame in frames:
                fn = frame.get("frame_number", 1)
                pos_prompt = frame.get("prompt", "").strip()
                neg_prompt = frame.get("negative_prompt", "").strip()
                scene_desc = frame.get("scene_description", "").strip()

                lines.append(f"#### Frame {fn} Prompt")
                if scene_desc:
                    lines.append(f"*Visual Scene:* {scene_desc}")
                lines.append(f"**Positive:** {pos_prompt}")
                if neg_prompt:
                    lines.append(f"**Negative:** {neg_prompt}")
                lines.append("")

            lines.extend([
                "#### Generation Metadata",
                f"- Model: {model_name}",
                f"- Generation ID: {generation_id}",
                f"- ComfyUI Prompt ID: Pending",
                f"- Output files: Pending",
                f"- Generation status: {status}",
                f"- Timestamp: {timestamp}",
                "",
            ])
            new_block = "\n".join(lines)

            # Check if Case header already exists
            case_header = f"## Case: {case_id}\nCase Type: {case_type}\nLocation: {location}\n"

            if f"## Case: {case_id}" in content:
                # Append under the existing case section (preserving previous generations!)
                case_match = re.search(rf"## Case: {re.escape(case_id)}.*?(?=\n## Case:|\Z)", content, flags=re.DOTALL)
                if case_match:
                    matched_case_text = case_match.group(0).rstrip()
                    updated_case_text = f"{matched_case_text}\n\n{new_block}"
                    content = content.replace(case_match.group(0), updated_case_text)
                else:
                    content += f"\n{new_block}\n"
            else:
                # New case entry
                content = content.rstrip() + f"\n\n{case_header}\n{new_block}\n"

            with open(log_path, "w", encoding="utf-8") as f:
                f.write(content)

            return {
                "case_id": case_id,
                "exhibit_id": exhibit_id,
                "generation_id": generation_id,
                "sequence_id": sequence_id,
                "frames": frames,
            }

    @classmethod
    def get_recorded_prompts(
        cls,
        case_id: str,
        exhibit_id: str,
        generation_id: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """
        Reads back the exact prompts from prompt.md for submission to ComfyUI.
        If generation_id is specified, locates that exact version; otherwise returns the latest recorded version.
        Guarantees that prompt.md is the actual authoritative source.
        """
        with _LOG_LOCK:
            cls._ensure_file_initialized()
            log_path = cls.get_log_path()

            with open(log_path, "r", encoding="utf-8") as f:
                content = f.read()

            case_match = re.search(rf"## Case: {re.escape(case_id)}.*?(?=\n## Case:|\Z)", content, flags=re.DOTALL)
            if not case_match:
                return None

            case_text = case_match.group(0)

            # Look for specific generation or all matches
            if generation_id:
                exhibit_pattern = rf"### Exhibit: {re.escape(exhibit_id)} \(Generation: {re.escape(generation_id)}\)\n.*?(?=\n### Exhibit:|\n## Case:|\Z)"
                matches = re.findall(exhibit_pattern, case_text, flags=re.DOTALL)
            else:
                exhibit_pattern = rf"### Exhibit: {re.escape(exhibit_id)}(?: \(Generation: [^\)]+\))?\n.*?(?=\n### Exhibit:|\n## Case:|\Z)"
                matches = re.findall(exhibit_pattern, case_text, flags=re.DOTALL)

            if not matches:
                return None

            # Always pick the target or latest matched block
            exhibit_text = matches[-1]

            # Parse visual type and sequence ID
            type_match = re.search(r"Type:\s*([^\n]+)", exhibit_text)
            visual_type = type_match.group(1).strip() if type_match else "Animated Reconstruction"

            seq_match = re.search(r"Sequence ID:\s*([^\n]+)", exhibit_text)
            sequence_id = seq_match.group(1).strip() if seq_match else f"SEQ_{case_id}_{exhibit_id}"

            gen_match = re.search(r"Generation ID:\s*([^\n]+)", exhibit_text)
            actual_gen_id = gen_match.group(1).strip() if gen_match else generation_id

            # Parse frames
            frames = []
            frame_blocks = re.findall(
                r"#### Frame (\d+) Prompt\n(?:[^\n]*Visual Scene:\* ([^\n]+)\n)?\*\*Positive:\*\* ([^\n]+)(?:\n\*\*Negative:\*\* ([^\n]+))?",
                exhibit_text,
            )

            for fb in frame_blocks:
                f_num = int(fb[0])
                scene_desc = fb[1].strip() if fb[1] else ""
                pos_prompt = fb[2].strip()
                neg_prompt = fb[3].strip() if fb[3] else "blurry, low quality, distorted, cartoon, watermark"

                frames.append({
                    "frame_number": f_num,
                    "scene_description": scene_desc,
                    "prompt": pos_prompt,
                    "negative_prompt": neg_prompt,
                })

            # Parse stock references if present
            stock_refs = []
            ref_blocks = re.findall(
                r"- Reference \d+:\s*`([^`]+)`\s*\(([^,]+),\s*Scene:\s*([^\)]+)\)\n\s*\*Selection Reason:\*\s*([^\n]+)",
                exhibit_text,
            )
            for rb in ref_blocks:
                stock_refs.append({
                    "filename": rb[0].strip(),
                    "dimensions": rb[1].strip(),
                    "scene_type": rb[2].strip(),
                    "selection_reason": rb[3].strip(),
                })

            return {
                "case_id": case_id,
                "exhibit_id": exhibit_id,
                "generation_id": actual_gen_id,
                "visual_type": visual_type,
                "sequence_id": sequence_id,
                "frames": frames,
                "stock_references": stock_refs,
            }

    @classmethod
    def update_generation_metadata(
        cls,
        case_id: str,
        exhibit_id: str,
        prompt_ids: List[str],
        output_files: List[str],
        status: str,
        model_name: str = "DreamShaper8_LCM.safetensors",
        generation_id: Optional[str] = None,
    ) -> None:
        """
        Updates the Generation Metadata block in prompt.md with ComfyUI prompt IDs,
        output file locations, and completion status.
        Targets the specific generation_id if provided.
        """
        with _LOG_LOCK:
            cls._ensure_file_initialized()
            log_path = cls.get_log_path()

            with open(log_path, "r", encoding="utf-8") as f:
                content = f.read()

            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S IST")
            prompt_ids_str = ", ".join(prompt_ids) if prompt_ids else "N/A"
            output_files_str = ", ".join(output_files) if output_files else "None"

            metadata_block = (
                "#### Generation Metadata\n"
                f"- Model: {model_name}\n"
                + (f"- Generation ID: {generation_id}\n" if generation_id else "")
                + f"- ComfyUI Prompt ID: {prompt_ids_str}\n"
                f"- Output files: {output_files_str}\n"
                f"- Generation status: {status}\n"
                f"- Timestamp: {timestamp}"
            )

            # Match exhibit block strictly within the target case section
            case_pattern = rf"(## Case: {re.escape(case_id)}\n.*?)(?=\n## Case:|\Z)"
            case_match = re.search(case_pattern, content, flags=re.DOTALL)
            if case_match:
                case_chunk = case_match.group(1)
                if generation_id:
                    exhibit_pattern = (
                        rf"(### Exhibit: {re.escape(exhibit_id)} \(Generation: {re.escape(generation_id)}\)\n.*?)"
                        rf"(#### Generation Metadata\n.*?)(?=\n### Exhibit:|\Z)"
                    )
                else:
                    exhibit_pattern = (
                        rf"(### Exhibit: {re.escape(exhibit_id)}(?: \(Generation: [^\)]+\))?\n.*?)"
                        rf"(#### Generation Metadata\n.*?)(?=\n### Exhibit:|\Z)"
                    )
                if re.search(exhibit_pattern, case_chunk, flags=re.DOTALL):
                    updated_case_chunk = re.sub(
                        exhibit_pattern,
                        rf"\g<1>{metadata_block}",
                        case_chunk,
                        count=1,
                        flags=re.DOTALL,
                    )
                    content = content[:case_match.start(1)] + updated_case_chunk + content[case_match.end(1):]
                    with open(log_path, "w", encoding="utf-8") as f:
                        f.write(content)
