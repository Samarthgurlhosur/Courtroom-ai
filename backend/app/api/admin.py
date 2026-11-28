"""
Administrative Dashboard and Database Explorer Endpoints for NYAYA AI.
Protected strictly by require_admin RBAC dependency.
Provides:
- Real database-backed system metrics
- User management (role update, status toggle, session revocation)
- Case and trial session inspection
- Read-only multi-database explorer (nyaya_auth.db and nyaya_courtroom.db)
- Audit log management
- System settings and logs
"""

import os
import json
import sqlite3
from typing import Any, Dict, List, Optional
from pathlib import Path
from pydantic import BaseModel, Field

from fastapi import APIRouter, Depends, HTTPException, Query

from .auth_middleware import require_admin, require_super_admin, get_auth_db, record_audit, AUTH_DB_PATH
from ..database.courtroom_db import courtroom_db, COURTROOM_DB_PATH
from ..data.cases import CASES_DATABASE

router = APIRouter(prefix="/admin", tags=["admin"])

# Request Payloads
class UpdateUserRolePayload(BaseModel):
    role: str = Field(..., description="Role: Advocate, Admin, or Super Admin")

class UpdateUserStatusPayload(BaseModel):
    is_active: bool

class UpdateSettingPayload(BaseModel):
    key: str
    value: str

# ---------------- 1. DASHBOARD METRICS ----------------
@router.get("/dashboard")
async def get_dashboard_metrics(admin: Dict[str, Any] = Depends(require_admin)):
    """Computes real database-backed metrics across auth and courtroom databases."""
    # Auth Database metrics
    with get_auth_db() as conn_auth:
        total_users = conn_auth.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        active_users = conn_auth.execute("SELECT COUNT(*) FROM users WHERE is_active = 1").fetchone()[0]
        active_sessions = conn_auth.execute("SELECT COUNT(*) FROM sessions WHERE expires_at > datetime('now')").fetchone()[0]
        recent_signups = conn_auth.execute("SELECT COUNT(*) FROM users WHERE created_at >= datetime('now', '-7 days')").fetchone()[0]

    # Courtroom Database metrics
    with courtroom_db._connect() as conn_court:
        custom_cases_count = conn_court.execute("SELECT COUNT(*) FROM user_cases").fetchone()[0]
        total_trials = conn_court.execute("SELECT COUNT(*) FROM trial_sessions").fetchone()[0]
        completed_trials = conn_court.execute("SELECT COUNT(*) FROM trial_sessions WHERE is_finished = 1").fetchone()[0]
        pending_trials = total_trials - completed_trials
        admitted_exhibits = conn_court.execute("SELECT COUNT(*) FROM evidence_records WHERE status = 'accepted' OR approval_status = 'approved'").fetchone()[0]
        total_verdicts = conn_court.execute("SELECT COUNT(*) FROM verdicts").fetchone()[0]
        total_xp_row = conn_court.execute("SELECT SUM(total_xp) FROM user_xp").fetchone()[0]
        total_xp = total_xp_row if total_xp_row else 0

    predefined_cases_count = len(CASES_DATABASE)
    total_cases = predefined_cases_count + custom_cases_count

    return {
        "metrics": {
            "total_users": total_users,
            "active_users": active_users,
            "active_sessions": active_sessions,
            "recent_signups": recent_signups,
            "total_cases": total_cases,
            "predefined_cases": predefined_cases_count,
            "custom_cases": custom_cases_count,
            "rag_cases": 0,  # Dynamically generated RAG cases
            "total_trials": total_trials,
            "completed_trials": completed_trials,
            "pending_trials": pending_trials,
            "admitted_exhibits": admitted_exhibits,
            "total_verdicts": total_verdicts,
            "total_xp_awarded": total_xp,
        },
        "databases": [
            {"id": "nyaya_auth", "name": "Authentication Database", "file": "nyaya_auth.db", "engine": "SQLite"},
            {"id": "nyaya_courtroom", "name": "Courtroom Database", "file": "nyaya_courtroom.db", "engine": "SQLite"},
        ]
    }

# ---------------- 2. USER MANAGEMENT ----------------
@router.get("/users")
async def list_users(
    search: str = Query("", description="Search username, name, or email"),
    role: str = Query("", description="Filter by role"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    with get_auth_db() as conn:
        query = "SELECT id, full_name, username, email, role, is_active, created_at, last_login_at FROM users WHERE 1=1"
        params = []
        if search:
            query += " AND (full_name LIKE ? OR username LIKE ? OR email LIKE ?)"
            like = f"%{search}%"
            params.extend([like, like, like])
        if role:
            query += " AND role = ?"
            params.append(role)

        count_query = query.replace("SELECT id, full_name, username, email, role, is_active, created_at, last_login_at", "SELECT COUNT(*)")
        total = conn.execute(count_query, params).fetchone()[0]

        query += " ORDER BY id DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])
        rows = conn.execute(query, params).fetchall()

        users_list = []
        for r in rows:
            users_list.append({
                "id": r["id"],
                "full_name": r["full_name"],
                "username": r["username"],
                "email": r["email"],
                "role": r["role"],
                "is_active": bool(r["is_active"]) if "is_active" in r.keys() else True,
                "created_at": r["created_at"],
                "last_login_at": r["last_login_at"],
            })

        return {"total": total, "users": users_list, "limit": limit, "offset": offset}

@router.get("/users/{user_id}")
async def get_user_detail(user_id: int, admin: Dict[str, Any] = Depends(require_admin)):
    with get_auth_db() as conn:
        u = conn.execute(
            "SELECT id, full_name, username, email, role, is_active, created_at, last_login_at FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()
        if not u:
            raise HTTPException(status_code=404, detail="User not found")
        
        session_count = conn.execute("SELECT COUNT(*) FROM sessions WHERE user_id = ?", (user_id,)).fetchone()[0]

    # Query user associated cases, sessions and XP from courtroom database
    cases = courtroom_db.list_user_cases(user_id, limit=20)
    sessions = courtroom_db.list_user_sessions(user_id, limit=20)
    
    with courtroom_db._connect() as conn_court:
        xp_row = conn_court.execute("SELECT * FROM user_xp WHERE user_id = ?", (user_id,)).fetchone()
        xp_data = dict(xp_row) if xp_row else {"total_xp": 0, "level": 1, "rank_title": "Junior Advocate"}

    return {
        "user": {
            "id": u["id"],
            "full_name": u["full_name"],
            "username": u["username"],
            "email": u["email"],
            "role": u["role"],
            "is_active": bool(u["is_active"]) if "is_active" in u.keys() else True,
            "created_at": u["created_at"],
            "last_login_at": u["last_login_at"],
            "session_count": session_count,
        },
        "xp": xp_data,
        "cases_count": len(cases),
        "recent_cases": cases,
        "trials_count": len(sessions),
        "recent_trials": sessions,
    }

@router.patch("/users/{user_id}/role")
async def update_user_role(
    user_id: int,
    payload: UpdateUserRolePayload,
    admin: Dict[str, Any] = Depends(require_admin),
):
    target_role = payload.role.strip()
    valid_roles = ["Advocate", "Senior Advocate", "Judge", "Admin", "Super Admin"]
    if target_role not in valid_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of {valid_roles}")

    with get_auth_db() as conn:
        target = conn.execute("SELECT id, role, username FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="User not found")

        # Prevent demoting the last admin
        if target["role"] in ["Admin", "Super Admin"] and target_role not in ["Admin", "Super Admin"]:
            admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role IN ('Admin', 'Super Admin')").fetchone()[0]
            if admin_count <= 1:
                raise HTTPException(status_code=400, detail="Cannot demote the last remaining administrator.")

        conn.execute("UPDATE users SET role = ? WHERE id = ?", (target_role, user_id))

    record_audit(
        admin["id"],
        action="UPDATE_USER_ROLE",
        target_type="user",
        target_id=str(user_id),
        details=f"Changed role of '{target['username']}' from '{target['role']}' to '{target_role}'"
    )
    return {"success": True, "message": f"User role updated to {target_role}."}

@router.patch("/users/{user_id}/status")
async def update_user_status(
    user_id: int,
    payload: UpdateUserStatusPayload,
    admin: Dict[str, Any] = Depends(require_admin),
):
    if user_id == admin["id"] and not payload.is_active:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate their own active account.")

    with get_auth_db() as conn:
        target = conn.execute("SELECT id, username FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="User not found")

        conn.execute("UPDATE users SET is_active = ? WHERE id = ?", (1 if payload.is_active else 0, user_id))
        if not payload.is_active:
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))

    record_audit(
        admin["id"],
        action="DEACTIVATE_USER" if not payload.is_active else "ACTIVATE_USER",
        target_type="user",
        target_id=str(user_id),
        details=f"{'Deactivated' if not payload.is_active else 'Activated'} user '{target['username']}'"
    )
    return {"success": True, "is_active": payload.is_active}

@router.post("/users/{user_id}/revoke-sessions")
async def revoke_user_sessions(
    user_id: int,
    admin: Dict[str, Any] = Depends(require_admin),
):
    with get_auth_db() as conn:
        cursor = conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
        count = cursor.rowcount

    record_audit(
        admin["id"],
        action="REVOKE_SESSIONS",
        target_type="user",
        target_id=str(user_id),
        details=f"Revoked {count} active sessions for user ID {user_id}"
    )
    return {"success": True, "revoked_sessions_count": count}

# ---------------- 3. CASES & TRIALS INSPECTION ----------------
@router.get("/cases")
async def list_cases_admin(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    # Combine predefined cases and custom cases
    predefined = []
    for c in list(CASES_DATABASE.values())[offset : offset + limit]:
        predefined.append({
            "id": c.id,
            "case_number": c.case_number,
            "title": c.title,
            "domain": c.incident_type,
            "case_origin": "predefined",
            "owner": "Global System",
            "created_at": "System Built-in",
            "exhibits_count": len(c.evidence),
        })

    custom_cases = courtroom_db.list_all_cases_admin(limit=limit, offset=offset)
    with get_auth_db() as conn_auth:
        user_map = {row["id"]: row["username"] for row in conn_auth.execute("SELECT id, username FROM users").fetchall()}

    for cc in custom_cases:
        cc["owner"] = user_map.get(cc["user_id"], f"User #{cc['user_id']}")

    return {
        "predefined_cases": predefined,
        "custom_cases": custom_cases,
        "total_predefined": len(CASES_DATABASE),
        "total_custom": len(custom_cases)
    }

@router.get("/trials")
async def list_trials_admin(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    trials = courtroom_db.list_all_sessions_admin(limit=limit, offset=offset)
    with get_auth_db() as conn_auth:
        user_map = {row["id"]: row["username"] for row in conn_auth.execute("SELECT id, username FROM users").fetchall()}

    for t in trials:
        t["username"] = user_map.get(t["user_id"], f"User #{t['user_id']}")

    return {"trials": trials, "total": len(trials)}

@router.get("/evidence")
async def list_evidence_records_admin(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    records = courtroom_db.list_evidence_records_admin(limit=limit, offset=offset)
    return {"evidence_records": records, "total": len(records)}

@router.get("/verdicts")
async def list_verdicts_admin(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    verdicts = courtroom_db.list_verdicts_admin(limit=limit, offset=offset)
    with get_auth_db() as conn_auth:
        user_map = {row["id"]: row["username"] for row in conn_auth.execute("SELECT id, username FROM users").fetchall()}

    for v in verdicts:
        v["username"] = user_map.get(v["user_id"], f"User #{v['user_id']}")
        try:
            v["parsed_verdict"] = json.loads(v["verdict_json"])
        except Exception:
            v["parsed_verdict"] = {}

    return {"verdicts": verdicts, "total": len(verdicts)}

@router.get("/xp")
async def list_xp_leaderboard(
    limit: int = Query(50, ge=1, le=100),
    admin: Dict[str, Any] = Depends(require_admin),
):
    leaderboard = courtroom_db.get_leaderboard(limit=limit)
    with get_auth_db() as conn_auth:
        user_map = {
            row["id"]: {"username": row["username"], "full_name": row["full_name"], "role": row["role"]}
            for row in conn_auth.execute("SELECT id, username, full_name, role FROM users").fetchall()
        }

    for item in leaderboard:
        uinfo = user_map.get(item["user_id"], {"username": "unknown", "full_name": "Unknown", "role": "Advocate"})
        item["username"] = uinfo["username"]
        item["full_name"] = uinfo["full_name"]
        item["role"] = uinfo["role"]

    return {"leaderboard": leaderboard}

# ---------------- 4. DATABASE EXPLORER (READ-ONLY) ----------------
DATABASE_REGISTRY = {
    "nyaya_auth": {
        "id": "nyaya_auth",
        "name": "Authentication Database",
        "path": AUTH_DB_PATH,
        "engine": "SQLite",
        "description": "User accounts, hashed sessions, and security audit logs",
        "tables": ["users", "sessions", "audit_logs"]
    },
    "nyaya_courtroom": {
        "id": "nyaya_courtroom",
        "name": "Courtroom Database",
        "path": COURTROOM_DB_PATH,
        "engine": "SQLite",
        "description": "Custom cases, trial sessions, dialogues, evidence submissions, and verdicts",
        "tables": ["user_cases", "trial_sessions", "session_dialogues", "evidence_records", "verdicts", "user_xp", "system_settings"]
    }
}

SENSITIVE_COLUMNS = {"password_hash", "salt", "token_hash", "password"}

def _get_target_db_conn(db_id: str) -> sqlite3.Connection:
    normalized = str(db_id).strip().lower()
    if normalized in ("courtroom", "nyaya_courtroom"):
        key = "nyaya_courtroom"
    elif normalized in ("auth", "nyaya_auth"):
        key = "nyaya_auth"
    elif normalized in DATABASE_REGISTRY:
        key = normalized
    else:
        raise HTTPException(status_code=400, detail=f"Database '{db_id}' not found. Available: {list(DATABASE_REGISTRY.keys())}")

    db_path = DATABASE_REGISTRY[key]["path"]
    if not os.path.exists(db_path):
        raise HTTPException(status_code=404, detail=f"Database file {os.path.basename(db_path)} does not exist.")
    conn = sqlite3.connect(str(db_path), timeout=5.0)
    conn.row_factory = sqlite3.Row
    return conn

@router.get("/database/databases")
async def list_databases(admin: Dict[str, Any] = Depends(require_admin)):
    """Discovers and returns all active SQLite databases in the application."""
    result = []
    for k, v in DATABASE_REGISTRY.items():
        exists = os.path.exists(v["path"])
        size_bytes = os.path.getsize(v["path"]) if exists else 0
        result.append({
            "key": k,
            "id": v["id"],
            "name": v["name"],
            "file": os.path.basename(v["path"]),
            "filename": os.path.basename(v["path"]),
            "engine": v["engine"],
            "description": v["description"],
            "size_bytes": size_bytes,
            "exists": exists,
            "tables_count": len(v["tables"])
        })
    return {"databases": result}

@router.get("/database/tables")
async def list_database_tables(
    db: Optional[str] = Query(None),
    database: Optional[str] = Query(None),
    admin: Dict[str, Any] = Depends(require_admin),
):
    """Inspects table schema, columns, foreign keys, indexes, and row counts."""
    chosen = database or db or "nyaya_auth"
    conn = _get_target_db_conn(chosen)
    try:
        # Discover table names from sqlite_master
        master_rows = conn.execute(
            "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
        ).fetchall()

        tables_info = []
        for trow in master_rows:
            tname = trow["name"]
            row_count = conn.execute(f"SELECT COUNT(*) FROM \"{tname}\"").fetchone()[0]

            # Columns
            col_rows = conn.execute(f"PRAGMA table_info(\"{tname}\")").fetchall()
            columns = [
                {
                    "name": c["name"],
                    "type": c["type"],
                    "notnull": bool(c["notnull"]),
                    "default_value": c["dflt_value"],
                    "pk": bool(c["pk"]),
                    "is_masked": c["name"] in SENSITIVE_COLUMNS
                }
                for c in col_rows
            ]

            # Foreign Keys
            fk_rows = conn.execute(f"PRAGMA foreign_key_list(\"{tname}\")").fetchall()
            fks = [
                {"column": fk["from"], "ref_table": fk["table"], "ref_column": fk["to"]}
                for fk in fk_rows
            ]

            # Indexes
            idx_rows = conn.execute(f"PRAGMA index_list(\"{tname}\")").fetchall()
            indexes = [{"name": i["name"], "unique": bool(i["unique"])} for i in idx_rows]

            tables_info.append({
                "name": tname,
                "row_count": row_count,
                "columns": columns,
                "foreign_keys": fks,
                "indexes": indexes,
                "sql": trow["sql"],
            })

        chosen_reg = "nyaya_courtroom" if chosen in ("courtroom", "nyaya_courtroom") else "nyaya_auth"
        return {
            "database": DATABASE_REGISTRY[chosen_reg]["name"],
            "database_id": chosen_reg,
            "tables": tables_info,
        }
    finally:
        conn.close()

@router.get("/database/tables/{table_name}/data")
async def get_table_data(
    table_name: str,
    db: Optional[str] = Query(None),
    database: Optional[str] = Query(None),
    search: str = Query("", description="Keyword search"),
    sort_by: str = Query("", description="Column name to sort"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    admin: Dict[str, Any] = Depends(require_admin),
):
    """Safely retrieves paginated table records with sensitive columns automatically masked."""
    chosen = database or db or "nyaya_auth"
    conn = _get_target_db_conn(chosen)
    try:
        # Validate table exists
        exists = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name = ?", (table_name,)
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail=f"Table '{table_name}' does not exist.")

        col_rows = conn.execute(f"PRAGMA table_info(\"{table_name}\")").fetchall()
        col_names = [c["name"] for c in col_rows]

        query = f"SELECT * FROM \"{table_name}\" WHERE 1=1"
        params = []
        if search:
            # Search across all text columns
            clauses = [f"\"{c}\" LIKE ?" for c in col_names if c not in SENSITIVE_COLUMNS]
            if clauses:
                query += " AND (" + " OR ".join(clauses) + ")"
                like = f"%{search}%"
                params.extend([like] * len(clauses))

        count_query = query.replace("SELECT *", "SELECT COUNT(*)")
        total_rows = conn.execute(count_query, params).fetchone()[0]

        # Sorting
        if sort_by and sort_by in col_names:
            direction = "ASC" if sort_dir.lower() == "asc" else "DESC"
            query += f" ORDER BY \"{sort_by}\" {direction}"
        else:
            # Default order by first column or pk
            query += f" ORDER BY 1 DESC"

        offset = (page - 1) * limit
        query += " LIMIT ? OFFSET ?"
        params.extend([limit, offset])

        rows = conn.execute(query, params).fetchall()

        # Sanitize sensitive fields
        sanitized_records = []
        for r in rows:
            rec = dict(r)
            for c in col_names:
                if c in SENSITIVE_COLUMNS and rec.get(c):
                    rec[c] = "•••••••• [MASKED]"
            sanitized_records.append(rec)

        return {
            "database_id": db,
            "table_name": table_name,
            "columns": col_names,
            "records": sanitized_records,
            "total_records": total_rows,
            "page": page,
            "limit": limit,
            "total_pages": max(1, (total_rows + limit - 1) // limit),
        }
    finally:
        conn.close()

# ---------------- 5. SESSIONS & AUDIT LOGS ----------------
@router.get("/sessions")
async def list_active_sessions(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    with get_auth_db() as conn:
        rows = conn.execute(
            """
            SELECT s.id, s.user_id, s.created_at, s.expires_at, s.user_agent, u.username, u.full_name, u.role
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.expires_at > datetime('now')
            ORDER BY s.id DESC LIMIT ? OFFSET ?
            """,
            (limit, offset)
        ).fetchall()
        return {"sessions": [dict(r) for r in rows], "total": len(rows)}

@router.get("/logs")
async def list_audit_logs(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: Dict[str, Any] = Depends(require_admin),
):
    with get_auth_db() as conn:
        rows = conn.execute(
            """
            SELECT a.*, u.username as admin_username, u.full_name as admin_name
            FROM audit_logs a
            LEFT JOIN users u ON u.id = a.admin_user_id
            ORDER BY a.id DESC LIMIT ? OFFSET ?
            """,
            (limit, offset)
        ).fetchall()
        return {"audit_logs": [dict(r) for r in rows], "total": len(rows)}

@router.get("/system-logs")
async def get_system_logs(
    lines: int = Query(100, ge=10, le=500),
    admin: Dict[str, Any] = Depends(require_admin),
):
    log_path = Path(__file__).resolve().parent.parent.parent / "backend" / "app.log"
    if not os.path.exists(log_path):
        log_path = Path(__file__).resolve().parent.parent / "app.log"

    if not os.path.exists(log_path):
        return {"logs": ["Log file not initialized yet."]}

    try:
        with open(log_path, "r", encoding="utf-8", errors="replace") as f:
            all_lines = f.readlines()
            tail_lines = all_lines[-lines:]
            # Sanitize any accidental bearer tokens or passwords
            sanitized = []
            for l in tail_lines:
                if "Bearer " in l:
                    l = l[:l.find("Bearer ") + 7] + "[TOKEN_MASKED]\n"
                sanitized.append(l.rstrip())
            return {"logs": sanitized}
    except Exception as e:
        return {"logs": [f"Error reading system logs: {e}"]}

# ---------------- 6. SYSTEM SETTINGS ----------------
@router.get("/settings")
async def get_system_settings(admin: Dict[str, Any] = Depends(require_admin)):
    return {"settings": courtroom_db.get_settings()}

@router.post("/settings")
async def update_system_setting(
    payload: UpdateSettingPayload,
    admin: Dict[str, Any] = Depends(require_admin),
):
    updated = courtroom_db.update_setting(payload.key, payload.value)
    if not updated:
        raise HTTPException(status_code=404, detail="Setting key not found")
    record_audit(
        admin["id"],
        action="UPDATE_SETTING",
        target_type="setting",
        target_id=payload.key,
        details=f"Updated setting '{payload.key}' to '{payload.value}'"
    )
    return {"success": True, "message": f"Setting '{payload.key}' updated."}
