import hashlib
import hmac
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "nyaya_auth.db"
SCHEMA_PATH = BASE_DIR / "schema.sql"

PBKDF2_ITERATIONS = 120_000
SESSION_TTL_HOURS = 24 * 7  # 7 days


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _utc_iso(dt: Optional[datetime] = None) -> str:
    return (dt or _utc_now()).isoformat()


def hash_password(password: str, salt: Optional[str] = None) -> tuple[str, str]:
    """Hashes a password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    if not salt:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return dk.hex(), salt


def verify_password(password: str, expected_hash: str, salt: str) -> bool:
    """Constant-time verification of a password against stored PBKDF2 hash and salt."""
    computed_hash, _ = hash_password(password, salt)
    return hmac.compare_digest(computed_hash, expected_hash)


def hash_token(raw_token: str) -> str:
    """Stores only the SHA-256 digest of session tokens in the database."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


class AuthDatabase:
    def __init__(self, db_path: Path = DEFAULT_DB_PATH):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_db()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            with conn:
                yield conn
        finally:
            conn.close()

    def init_db(self) -> None:
        """Creates tables/indexes from schema.sql if they do not exist."""
        schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
        with self._connect() as conn:
            conn.executescript(schema_sql)
            conn.execute("PRAGMA journal_mode = WAL;")

            # Lightweight migration: Ensure is_active exists in users
            cols = [row[1] for row in conn.execute("PRAGMA table_info(users)").fetchall()]
            if "is_active" not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;")

    def _serialize_user(self, row: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": row["id"],
            "full_name": row["full_name"],
            "username": row["username"],
            "email": row["email"],
            "role": row["role"],
            "is_active": bool(row["is_active"]) if "is_active" in row.keys() else True,
            "created_at": row["created_at"],
            "last_login_at": row["last_login_at"],
        }

    def create_user(
        self,
        full_name: str,
        username: str,
        email: str,
        password: str,
        role: str = "Advocate",
    ) -> Dict[str, Any]:
        pw_hash, salt = hash_password(password)
        now_iso = _utc_iso()

        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id, username, email FROM users WHERE username = ? OR email = ?",
                (username, email),
            ).fetchone()
            if existing:
                if existing["username"].lower() == username.lower():
                    raise ValueError("Username is already taken.")
                raise ValueError("An account with this email already exists.")

            cursor = conn.execute(
                """
                INSERT INTO users (full_name, username, email, password_hash, salt, role, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (full_name, username, email, pw_hash, salt, role, now_iso),
            )
            user_id = cursor.lastrowid
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._serialize_user(row)

    def authenticate_user(self, identifier: str, password: str) -> Optional[Dict[str, Any]]:
        """Authenticates by username or email."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE username = ? OR email = ?",
                (identifier, identifier),
            ).fetchone()
            if not row:
                return None
            if not verify_password(password, row["password_hash"], row["salt"]):
                return None

            if "is_active" in row.keys() and not bool(row["is_active"]):
                raise PermissionError("Your account has been deactivated. Please contact an administrator.")

            now_iso = _utc_iso()
            conn.execute(
                "UPDATE users SET last_login_at = ? WHERE id = ?",
                (now_iso, row["id"]),
            )
            updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
            return self._serialize_user(updated)

    def create_session(self, user_id: int, user_agent: str = "") -> Dict[str, str]:
        raw_token = secrets.token_urlsafe(32)
        token_digest = hash_token(raw_token)
        now = _utc_now()
        expires = now + timedelta(hours=SESSION_TTL_HOURS)

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO sessions (user_id, token_hash, created_at, expires_at, user_agent)
                VALUES (?, ?, ?, ?, ?)
                """,
                (user_id, token_digest, _utc_iso(now), _utc_iso(expires), user_agent[:250]),
            )
        return {"token": raw_token, "expires_at": _utc_iso(expires)}

    def get_user_by_token(self, raw_token: str) -> Optional[Dict[str, Any]]:
        if not raw_token:
            return None
        token_digest = hash_token(raw_token)
        now_iso = _utc_iso()

        with self._connect() as conn:
            # Clean up expired sessions lazily
            conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (now_iso,))
            row = conn.execute(
                """
                SELECT u.*
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ? AND s.expires_at > ? AND (u.is_active IS NULL OR u.is_active = 1)
                """,
                (token_digest, now_iso),
            ).fetchone()
            if not row:
                return None
            return self._serialize_user(row)

    def revoke_session(self, raw_token: str) -> bool:
        if not raw_token:
            return False
        token_digest = hash_token(raw_token)
        with self._connect() as conn:
            cursor = conn.execute(
                "DELETE FROM sessions WHERE token_hash = ?",
                (token_digest,),
            )
            return cursor.rowcount > 0

    def record_audit_log(
        self,
        admin_user_id: int,
        action: str,
        target_type: str,
        target_id: str,
        details: str = "",
    ) -> int:
        now_iso = _utc_iso()
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO audit_logs (admin_user_id, action, target_type, target_id, details, timestamp)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (admin_user_id, action, target_type, str(target_id), details, now_iso),
            )
            return cursor.lastrowid

    def list_users(
        self,
        search: str = "",
        role: str = "",
        limit: int = 50,
        offset: int = 0,
    ) -> Dict[str, Any]:
        with self._connect() as conn:
            query = "SELECT * FROM users WHERE 1=1"
            params = []
            if search:
                query += " AND (full_name LIKE ? OR username LIKE ? OR email LIKE ?)"
                like = f"%{search}%"
                params.extend([like, like, like])
            if role:
                query += " AND role = ?"
                params.append(role)

            count_query = query.replace("SELECT *", "SELECT COUNT(*)")
            total = conn.execute(count_query, params).fetchone()[0]

            query += " ORDER BY id DESC LIMIT ? OFFSET ?"
            params.extend([limit, offset])
            rows = conn.execute(query, params).fetchall()

            return {
                "total": total,
                "users": [self._serialize_user(r) for r in rows],
                "limit": limit,
                "offset": offset,
            }

    def get_user_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._serialize_user(row) if row else None

    def update_user_role(self, user_id: int, new_role: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute("UPDATE users SET role = ? WHERE id = ?", (new_role, user_id))
            return cursor.rowcount > 0

    def update_user_status(self, user_id: int, is_active: bool) -> bool:
        with self._connect() as conn:
            cursor = conn.execute(
                "UPDATE users SET is_active = ? WHERE id = ?",
                (1 if is_active else 0, user_id),
            )
            if not is_active:
                # Also terminate all active sessions for deactivated user
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            return cursor.rowcount > 0

    def revoke_user_sessions(self, user_id: int) -> int:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            return cursor.rowcount

    def get_audit_logs(self, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT a.*, u.full_name as admin_name, u.username as admin_username
                FROM audit_logs a
                LEFT JOIN users u ON u.id = a.admin_user_id
                ORDER BY a.id DESC LIMIT ? OFFSET ?
                """,
                (limit, offset),
            ).fetchall()
            return [
                {
                    "id": r["id"],
                    "admin_user_id": r["admin_user_id"],
                    "admin_name": r["admin_name"] or "System Admin",
                    "admin_username": r["admin_username"] or "admin",
                    "action": r["action"],
                    "target_type": r["target_type"],
                    "target_id": r["target_id"],
                    "details": r["details"],
                    "timestamp": r["timestamp"],
                }
                for r in rows
            ]

    def seed_demo_user(self) -> None:
        """Creates a default demo advocate account and an initial administrator account if needed."""
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            if count == 0:
                self.create_user(
                    full_name="Advocate Arjun Mehta",
                    username="arjun.mehta",
                    email="advocate@nyaya.ai",
                    password="Courtroom@123",
                    role="Advocate",
                )
            
            # Ensure provisioned administrator account exists for admin testing
            admin = conn.execute("SELECT id FROM users WHERE role IN ('Admin', 'Super Admin')").fetchone()
            if not admin:
                try:
                    self.create_user(
                        full_name="Chief Justice Admin",
                        username="admin",
                        email="admin@nyaya.ai",
                        password="CourtroomAdmin@2026!",
                        role="Admin",
                    )
                except ValueError:
                    pass
