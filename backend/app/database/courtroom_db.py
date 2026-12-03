"""
Courtroom Database Management (SQLite) for NYAYA AI.
Stores user-created custom cases, trial sessions, dialogue entries,
evidence presentations, final verdicts, XP progression, and system settings.
"""

import sqlite3
import json
from pathlib import Path
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone
from contextlib import contextmanager

COURTROOM_DB_PATH = Path(__file__).resolve().parent / "nyaya_courtroom.db"

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_cases (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    case_number TEXT,
    title TEXT NOT NULL,
    domain TEXT,
    case_origin TEXT DEFAULT 'custom',
    incident_type TEXT,
    location TEXT,
    summary TEXT,
    payload_json TEXT NOT NULL,
    is_private INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trial_sessions (
    session_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    case_id TEXT NOT NULL,
    player_side TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    current_phase TEXT NOT NULL,
    phase_turn INTEGER DEFAULT 1,
    is_finished INTEGER DEFAULT 0,
    player_points INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session_dialogues (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    speaker TEXT NOT NULL,
    text TEXT NOT NULL,
    phase TEXT NOT NULL,
    action_type TEXT,
    cited_exhibit_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES trial_sessions(session_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS evidence_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    case_id TEXT NOT NULL,
    exhibit_id TEXT NOT NULL,
    status TEXT NOT NULL,
    approval_status TEXT NOT NULL,
    presented_by TEXT,
    source_url TEXT,
    version INTEGER DEFAULT 1,
    submitted_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES trial_sessions(session_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS verdicts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    case_id TEXT NOT NULL,
    verdict_outcome TEXT,
    fault_split_plaintiff INTEGER,
    fault_split_defense INTEGER,
    score INTEGER,
    verdict_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES trial_sessions(session_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_xp (
    user_id INTEGER PRIMARY KEY,
    total_xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    rank_title TEXT NOT NULL DEFAULT 'Junior Advocate',
    cases_completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS character_customizations (
    user_id INTEGER NOT NULL,
    slot TEXT NOT NULL CHECK(slot IN ('player', 'ai')),
    outfit_color TEXT NOT NULL,
    outfit_name TEXT NOT NULL,
    hair_color TEXT NOT NULL,
    has_custom_face INTEGER NOT NULL DEFAULT 0,
    original_photo_path TEXT,
    texture_path TEXT,
    skin_tone TEXT DEFAULT '#eac096',
    face_geometry_json TEXT,
    consent_given INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, slot)
);

CREATE INDEX IF NOT EXISTS idx_user_cases_user_id ON user_cases(user_id);
CREATE INDEX IF NOT EXISTS idx_trial_sessions_user_id ON trial_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_trial_sessions_case_id ON trial_sessions(case_id);
CREATE INDEX IF NOT EXISTS idx_session_dialogues_session_id ON session_dialogues(session_id);
CREATE INDEX IF NOT EXISTS idx_evidence_records_session_id ON evidence_records(session_id);
CREATE INDEX IF NOT EXISTS idx_verdicts_user_id ON verdicts(user_id);
"""

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

class CourtroomDatabase:
    def __init__(self, db_path: Path = COURTROOM_DB_PATH):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_db()

    @contextmanager
    def _connect(self):
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(SCHEMA_SQL)
            conn.execute("PRAGMA journal_mode = WAL;")

            # Seed default settings if empty
            count = conn.execute("SELECT COUNT(*) FROM system_settings").fetchone()[0]
            if count == 0:
                defaults = [
                    ("courtroom_mode", "adversarial", "Default mode for trial procedures"),
                    ("ai_speech_enabled", "true", "Enable browser voice synthesis and barge-in"),
                    ("max_turns_per_phase", "3", "Maximum arguments per trial phase"),
                    ("evidence_verification_strictness", "high", "Strict judicial examination standards"),
                ]
                for k, v, d in defaults:
                    conn.execute(
                        "INSERT INTO system_settings (key, value, description, updated_at) VALUES (?, ?, ?, ?)",
                        (k, v, d, _now_iso())
                    )

    # ---------------- USER CASES ----------------
    def save_user_case(self, user_id: int, case_data: Dict[str, Any]) -> str:
        case_id = case_data.get("id") or f"custom_case_{_now_iso().replace(':', '').replace('-', '')[:16]}"
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO user_cases 
                (id, user_id, case_number, title, domain, case_origin, incident_type, location, summary, payload_json, is_private, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
                """,
                (
                    case_id,
                    user_id,
                    case_data.get("case_number", "CASE-USER"),
                    case_data.get("title", "Untitled Case"),
                    case_data.get("incident_type", "Civil Dispute"),
                    case_data.get("case_origin", "custom"),
                    case_data.get("incident_type", "Civil Dispute"),
                    case_data.get("location", "District Court"),
                    case_data.get("summary", ""),
                    json.dumps(case_data),
                    now
                )
            )
        return case_id

    def get_user_case(self, case_id: str, user_id: Optional[int] = None, is_admin: bool = False) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            if is_admin or user_id is None:
                row = conn.execute("SELECT * FROM user_cases WHERE id = ?", (case_id,)).fetchone()
            else:
                row = conn.execute("SELECT * FROM user_cases WHERE id = ? AND (user_id = ? OR is_private = 0)", (case_id, user_id)).fetchone()
            if not row:
                return None
            data = json.loads(row["payload_json"])
            data["user_id"] = row["user_id"]
            return data

    def list_user_cases(self, user_id: int, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM user_cases WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (user_id, limit, offset)
            ).fetchall()
            return [json.loads(r["payload_json"]) for r in rows]

    def list_all_cases_admin(self, limit: int = 100, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, user_id, case_number, title, domain, case_origin, created_at FROM user_cases ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (limit, offset)
            ).fetchall()
            return [dict(r) for r in rows]

    # ---------------- TRIAL SESSIONS ----------------
    def save_session(self, session_data: Dict[str, Any], user_id: int) -> str:
        session_id = session_data["session_id"]
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO trial_sessions 
                (session_id, user_id, case_id, player_side, difficulty, current_phase, phase_turn, is_finished, player_points, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    session_id,
                    user_id,
                    session_data.get("case_id", ""),
                    str(session_data.get("player_side", "")),
                    str(session_data.get("difficulty", "")),
                    str(session_data.get("current_phase", "")),
                    int(session_data.get("phase_turn", 1)),
                    1 if session_data.get("is_finished") else 0,
                    int(session_data.get("player_points", 0)),
                    session_data.get("created_at", now),
                    now
                )
            )
        return session_id

    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM trial_sessions WHERE session_id = ?", (session_id,)).fetchone()
            return dict(row) if row else None

    def list_user_sessions(self, user_id: int, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM trial_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?",
                (user_id, limit, offset)
            ).fetchall()
            return [dict(r) for r in rows]

    def list_all_sessions_admin(self, limit: int = 100, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM trial_sessions ORDER BY updated_at DESC LIMIT ? OFFSET ?",
                (limit, offset)
            ).fetchall()
            return [dict(r) for r in rows]

    # ---------------- DIALOGUES ----------------
    def record_dialogue(self, dialogue_data: Dict[str, Any], session_id: str) -> str:
        d_id = dialogue_data.get("id") or f"diag_{_now_iso().replace(':', '')[:16]}"
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR IGNORE INTO session_dialogues 
                (id, session_id, speaker, text, phase, action_type, cited_exhibit_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    d_id,
                    session_id,
                    str(dialogue_data.get("speaker", "")),
                    dialogue_data.get("text", ""),
                    str(dialogue_data.get("phase", "")),
                    str(dialogue_data.get("action_type", "")),
                    dialogue_data.get("cited_exhibit_id"),
                    dialogue_data.get("created_at", _now_iso())
                )
            )
        return d_id

    # ---------------- EVIDENCE PRESENTATION ----------------
    def record_evidence_presentation(
        self, session_id: str, case_id: str, exhibit_id: str,
        status: str, approval_status: str, presented_by: str = "player",
        source_url: str = "", version: int = 1
    ) -> int:
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO evidence_records 
                (session_id, case_id, exhibit_id, status, approval_status, presented_by, source_url, version, submitted_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (session_id, case_id, exhibit_id, status, approval_status, presented_by, source_url, version, _now_iso())
            )
            return cursor.lastrowid

    def list_evidence_records_admin(self, limit: int = 100, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM evidence_records ORDER BY id DESC LIMIT ? OFFSET ?",
                (limit, offset)
            ).fetchall()
            return [dict(r) for r in rows]

    # ---------------- VERDICTS ----------------
    def save_verdict(self, session_id: str, user_id: int, case_id: str, verdict_data: Dict[str, Any]) -> int:
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT OR REPLACE INTO verdicts 
                (session_id, user_id, case_id, verdict_outcome, fault_split_plaintiff, fault_split_defense, score, verdict_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    session_id,
                    user_id,
                    case_id,
                    verdict_data.get("outcome") or verdict_data.get("ruling", "Adjudicated"),
                    int(verdict_data.get("fault_split_plaintiff", 50)),
                    int(verdict_data.get("fault_split_defense", 50)),
                    int(verdict_data.get("score", 0)),
                    json.dumps(verdict_data),
                    _now_iso()
                )
            )
            # Award completion XP
            self.award_xp(user_id, 100, is_case_completion=True)
            return cursor.lastrowid

    def list_verdicts_admin(self, limit: int = 100, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM verdicts ORDER BY id DESC LIMIT ? OFFSET ?",
                (limit, offset)
            ).fetchall()
            return [dict(r) for r in rows]

    # ---------------- XP & LEADERBOARD ----------------
    def award_xp(self, user_id: int, points: int, is_case_completion: bool = False) -> Dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM user_xp WHERE user_id = ?", (user_id,)).fetchone()
            now = _now_iso()
            if not row:
                total_xp = points
                cases_done = 1 if is_case_completion else 0
                level = max(1, total_xp // 250 + 1)
                rank = self._calculate_rank(level)
                conn.execute(
                    "INSERT INTO user_xp (user_id, total_xp, level, rank_title, cases_completed, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (user_id, total_xp, level, rank, cases_done, now)
                )
            else:
                total_xp = row["total_xp"] + points
                cases_done = row["cases_completed"] + (1 if is_case_completion else 0)
                level = max(1, total_xp // 250 + 1)
                rank = self._calculate_rank(level)
                conn.execute(
                    "UPDATE user_xp SET total_xp = ?, level = ?, rank_title = ?, cases_completed = ?, updated_at = ? WHERE user_id = ?",
                    (total_xp, level, rank, cases_done, now, user_id)
                )
            return {
                "user_id": user_id,
                "total_xp": total_xp,
                "level": level,
                "rank_title": rank,
                "cases_completed": cases_done
            }

    def _calculate_rank(self, level: int) -> str:
        if level >= 10:
            return "Senior Advocate / Barrister"
        elif level >= 6:
            return "Advocate High Court"
        elif level >= 3:
            return "Associate Advocate"
        return "Junior Advocate"

    def get_leaderboard(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM user_xp ORDER BY total_xp DESC LIMIT ?",
                (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    # ---------------- SYSTEM SETTINGS ----------------
    def get_settings(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM system_settings ORDER BY key ASC").fetchall()
            return [dict(r) for r in rows]

    def update_setting(self, key: str, value: str, description: Optional[str] = None) -> bool:
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO system_settings (key, value, description, updated_at)
                VALUES (?, ?, COALESCE(?, 'Custom configuration setting'), ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (key, value, description, _now_iso())
            )
            return cursor.rowcount > 0

    # ---------------- CHARACTER CUSTOMIZATIONS ----------------
    def get_character_customizations(self, user_id: int) -> Dict[str, Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM character_customizations WHERE user_id = ?",
                (user_id,)
            ).fetchall()
            out: Dict[str, Dict[str, Any]] = {}
            for r in rows:
                item = dict(r)
                if item.get("face_geometry_json"):
                    try:
                        item["face_geometry"] = json.loads(item["face_geometry_json"])
                    except Exception:
                        item["face_geometry"] = None
                else:
                    item["face_geometry"] = None
                out[item["slot"]] = item
            return out

    def get_character_customization(self, user_id: int, slot: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM character_customizations WHERE user_id = ? AND slot = ?",
                (user_id, slot)
            ).fetchone()
            if not row:
                return None
            item = dict(row)
            if item.get("face_geometry_json"):
                try:
                    item["face_geometry"] = json.loads(item["face_geometry_json"])
                except Exception:
                    item["face_geometry"] = None
            else:
                item["face_geometry"] = None
            return item

    def upsert_character_customization(
        self,
        user_id: int,
        slot: str,
        outfit_color: str,
        outfit_name: str,
        hair_color: str,
        has_custom_face: bool,
        original_photo_path: Optional[str] = None,
        texture_path: Optional[str] = None,
        skin_tone: str = "#eac096",
        face_geometry: Optional[Dict[str, Any]] = None,
        consent_given: bool = False,
    ) -> Dict[str, Any]:
        now = _now_iso()
        geom_json = json.dumps(face_geometry) if face_geometry else None
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO character_customizations (
                    user_id, slot, outfit_color, outfit_name, hair_color,
                    has_custom_face, original_photo_path, texture_path,
                    skin_tone, face_geometry_json, consent_given, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, slot) DO UPDATE SET
                    outfit_color = excluded.outfit_color,
                    outfit_name = excluded.outfit_name,
                    hair_color = excluded.hair_color,
                    has_custom_face = excluded.has_custom_face,
                    original_photo_path = excluded.original_photo_path,
                    texture_path = excluded.texture_path,
                    skin_tone = excluded.skin_tone,
                    face_geometry_json = excluded.face_geometry_json,
                    consent_given = excluded.consent_given,
                    updated_at = excluded.updated_at
                """,
                (
                    user_id,
                    slot,
                    outfit_color,
                    outfit_name,
                    hair_color,
                    1 if has_custom_face else 0,
                    original_photo_path,
                    texture_path,
                    skin_tone,
                    geom_json,
                    1 if consent_given else 0,
                    now,
                ),
            )
        return self.get_character_customization(user_id, slot)  # type: ignore

courtroom_db = CourtroomDatabase()
