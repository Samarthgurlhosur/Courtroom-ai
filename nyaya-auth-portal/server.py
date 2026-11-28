import json
import mimetypes
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Optional
from urllib.parse import urlparse

from database.db import AuthDatabase

BASE_DIR = Path(__file__).resolve().parent
PAGES_DIR = BASE_DIR / "pages"
ASSETS_DIR = BASE_DIR / "assets"

HOST = os.getenv("AUTH_HOST", "127.0.0.1")
PORT = int(os.getenv("AUTH_PORT", "8001"))
DEFAULT_NYAYA_APP_URL = os.getenv("NYAYA_APP_URL", "http://localhost:5173")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
USERNAME_RE = re.compile(r"^[a-zA-Z0-9._-]{3,32}$")
LOCAL_ORIGIN_RE = re.compile(r"^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$")

db = AuthDatabase()
db.seed_demo_user()


def _extract_bearer_token(headers) -> Optional[str]:
    auth_header = headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return None


class NyayaAuthHandler(BaseHTTPRequestHandler):
    server_version = "NyayaAuthServer/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        print(f"[NYAYA-AUTH] {self.address_string()} - {format % args}")

    def _send_cors_headers(self) -> None:
        origin = self.headers.get("Origin", "")
        if origin and LOCAL_ORIGIN_RE.match(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Credentials", "true")
        elif origin:
            try:
                parsed_default = urlparse(DEFAULT_NYAYA_APP_URL)
                default_origin = f"{parsed_default.scheme}://{parsed_default.netloc}"
                if origin == default_origin:
                    self.send_header("Access-Control-Allow-Origin", origin)
                    self.send_header("Vary", "Origin")
                    self.send_header("Access-Control-Allow-Credentials", "true")
            except Exception:
                pass
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _send_json(self, status_code: int, payload: Dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, file_path: Path) -> None:
        if not file_path.exists() or not file_path.is_file():
            self._send_json(404, {"detail": "Resource not found"})
            return

        content = file_path.read_bytes()
        mime_type, _ = mimetypes.guess_type(str(file_path))
        if file_path.suffix == ".css":
            mime_type = "text/css"
        elif file_path.suffix == ".js":
            mime_type = "application/javascript"
        elif file_path.suffix == ".html":
            mime_type = "text/html"

        self.send_response(200)
        self._send_cors_headers()
        self.send_header("Content-Type", f"{mime_type or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def _read_json_body(self) -> Dict[str, Any]:
        length_raw = self.headers.get("Content-Length", "0")
        try:
            length = int(length_raw)
        except ValueError:
            raise ValueError("Invalid Content-Length header")
        if length <= 0:
            return {}
        if length > 1_000_000:
            raise ValueError("Request body too large")
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            raise ValueError("Invalid JSON payload")
        if not isinstance(data, dict):
            raise ValueError("JSON body must be an object")
        return data

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path.rstrip("/") or "/"

        # HTML Pages
        if path in ("/", "/login", "/login.html"):
            self._send_file(PAGES_DIR / "login.html")
            return
        if path in ("/register", "/register.html", "/signup"):
            self._send_file(PAGES_DIR / "register.html")
            return
        if path in ("/logout", "/logout.html"):
            self._send_file(PAGES_DIR / "logout.html")
            return

        # Static Assets
        if path.startswith("/assets/"):
            rel_name = path[len("/assets/"):]
            target = (ASSETS_DIR / rel_name).resolve()
            if ASSETS_DIR.resolve() not in target.parents:
                self._send_json(403, {"detail": "Forbidden"})
                return
            self._send_file(target)
            return

        # API Endpoints
        if path == "/api/auth/health":
            self._send_json(200, {"status": "healthy", "service": "nyaya-auth-portal"})
            return

        if path == "/api/auth/config":
            self._send_json(200, {"nyaya_app_url": DEFAULT_NYAYA_APP_URL})
            return

        if path in ("/api/auth/me", "/api/auth/verify"):
            token = _extract_bearer_token(self.headers)
            if not token:
                self._send_json(401, {"authenticated": False, "detail": "Missing bearer token"})
                return
            user = db.get_user_by_token(token)
            if not user:
                self._send_json(401, {"authenticated": False, "detail": "Invalid or expired session"})
                return
            self._send_json(200, {"authenticated": True, "user": user})
            return

        self._send_json(404, {"detail": f"Unknown endpoint: {path}"})

    def do_POST(self) -> None:
        path = urlparse(self.path).path.rstrip("/")

        try:
            body = self._read_json_body()
        except ValueError as exc:
            self._send_json(400, {"detail": str(exc)})
            return

        if path == "/api/auth/register":
            self._handle_register(body)
            return
        if path == "/api/auth/login":
            self._handle_login(body)
            return
        if path == "/api/auth/logout":
            self._handle_logout(body)
            return

        self._send_json(404, {"detail": f"Unknown endpoint: {path}"})

    def _handle_register(self, body: Dict[str, Any]) -> None:
        full_name = str(body.get("full_name", "")).strip()
        username = str(body.get("username", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        # Security: Public registration MUST ALWAYS create normal Advocate/User role
        # Disallow Admin or Super Admin role injection from public requests
        role = "Advocate"

        if len(full_name) < 2:
            self._send_json(400, {"detail": "Full name must be at least 2 characters."})
            return
        if not USERNAME_RE.match(username):
            self._send_json(
                400,
                {"detail": "Username must be 3-32 characters (letters, numbers, ., _, -)."},
            )
            return
        if not EMAIL_RE.match(email):
            self._send_json(400, {"detail": "Please enter a valid email address."})
            return
        if len(password) < 6:
            self._send_json(400, {"detail": "Password must be at least 6 characters long."})
            return

        try:
            user = db.create_user(
                full_name=full_name,
                username=username,
                email=email,
                password=password,
                role=role,
            )
        except ValueError as exc:
            self._send_json(409, {"detail": str(exc)})
            return

        session = db.create_session(user["id"], self.headers.get("User-Agent", ""))
        self._send_json(
            201,
            {
                "message": "Advocate account registered successfully.",
                "token": session["token"],
                "expires_at": session["expires_at"],
                "user": user,
            },
        )

    def _handle_login(self, body: Dict[str, Any]) -> None:
        identifier = str(body.get("identifier") or body.get("username") or body.get("email") or "").strip()
        password = str(body.get("password", ""))

        if not identifier or not password:
            self._send_json(400, {"detail": "Username/email and password are required."})
            return

        try:
            user = db.authenticate_user(identifier, password)
        except PermissionError as p_err:
            self._send_json(403, {"detail": str(p_err)})
            return

        if not user:
            self._send_json(401, {"detail": "Invalid username/email or password."})
            return

        session = db.create_session(user["id"], self.headers.get("User-Agent", ""))
        self._send_json(
            200,
            {
                "message": "Welcome back to the Courtroom.",
                "token": session["token"],
                "expires_at": session["expires_at"],
                "user": user,
            },
        )

    def _handle_logout(self, body: Dict[str, Any]) -> None:
        token = _extract_bearer_token(self.headers) or str(body.get("token", "")).strip()
        revoked = db.revoke_session(token) if token else False
        self._send_json(
            200,
            {
                "success": True,
                "revoked": revoked,
                "message": "Your courtroom session has been closed.",
            },
        )


def run_server(host: str = HOST, port: int = PORT) -> None:
    server = ThreadingHTTPServer((host, port), NyayaAuthHandler)
    print("=" * 60)
    print("  NYAYA AI - Standalone Login / Logout & Auth Database")
    print("=" * 60)
    print(f"  Login Page:    http://{host}:{port}/login")
    print(f"  Register Page: http://{host}:{port}/register")
    print(f"  Logout Page:   http://{host}:{port}/logout")
    print(f"  SQLite DB:     {db.db_path}")
    print(f"  NYAYA App URL: {DEFAULT_NYAYA_APP_URL}")
    print("=" * 60)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down NYAYA Auth Server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    run_server()
