"""
Authentication and Role-Based Access Control (RBAC) middleware for NYAYA AI.
Connects directly to the SQLite auth database (nyaya_auth.db).
Enforces:
- Advocate/User ownership
- Admin authorization
- Super Admin authorization
- Session expiry and revocation
"""

import hashlib
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, Request, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

AUTH_DB_PATH = (
    Path(__file__).resolve().parent.parent.parent.parent
    / "nyaya-auth-portal"
    / "database"
    / "nyaya_auth.db"
)

security_scheme = HTTPBearer(auto_error=False)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def get_auth_db():
    conn = sqlite3.connect(str(AUTH_DB_PATH), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def extract_user_from_token(raw_token: str) -> Optional[Dict[str, Any]]:
    if not raw_token or not raw_token.strip():
        return None

    token_digest = hash_token(raw_token.strip())
    now_iso = _utc_now_iso()

    try:
        with get_auth_db() as conn:
            conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (now_iso,))
            row = conn.execute(
                """
                SELECT u.id, u.full_name, u.username, u.email, u.role, u.is_active, u.created_at, u.last_login_at
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ? AND s.expires_at > ?
                """,
                (token_digest, now_iso),
            ).fetchone()

            if not row:
                return None

            if "is_active" in row.keys() and not bool(row["is_active"]):
                return None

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
    except Exception as e:
        return None


async def get_current_user_optional(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security_scheme),
) -> Optional[Dict[str, Any]]:
    raw_token = None
    if credentials and credentials.credentials:
        raw_token = credentials.credentials
    elif "Authorization" in request.headers:
        val = request.headers["Authorization"]
        if val.lower().startswith("bearer "):
            raw_token = val[7:].strip()
    elif "auth_token" in request.query_params:
        raw_token = request.query_params["auth_token"]

    if not raw_token:
        return None

    return extract_user_from_token(raw_token)


async def get_current_user(
    user: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
) -> Dict[str, Any]:
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in to NYAYA AI.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


async def require_admin(
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    role = user.get("role", "")
    if role not in ("Admin", "Super Admin"):
        raise HTTPException(
            status_code=403,
            detail="Access denied. Administrator privileges required.",
        )
    return user


async def require_super_admin(
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    role = user.get("role", "")
    if role != "Super Admin":
        raise HTTPException(
            status_code=403,
            detail="Access denied. Super Administrator privileges required.",
        )
    return user


def record_audit(
    admin_user_id: int,
    action: str,
    target_type: str,
    target_id: str,
    details: str = "",
) -> None:
    now_iso = _utc_now_iso()
    try:
        with get_auth_db() as conn:
            conn.execute(
                """
                INSERT INTO audit_logs (admin_user_id, action, target_type, target_id, details, timestamp)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (admin_user_id, action, target_type, str(target_id), details, now_iso),
            )
    except Exception:
        pass
