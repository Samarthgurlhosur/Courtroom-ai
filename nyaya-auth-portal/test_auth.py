import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

import server as auth_server
from database.db import AuthDatabase


class NyayaAuthPortalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp_dir = tempfile.TemporaryDirectory()
        cls.db_path = Path(cls.tmp_dir.name) / "test_auth.db"
        auth_server.db = AuthDatabase(cls.db_path)
        auth_server.db.seed_demo_user()

        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), auth_server.NyayaAuthHandler)
        cls.port = cls.httpd.server_address[1]
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tmp_dir.cleanup()

    def _request(self, method: str, path: str, body=None, token: str = None):
        url = f"{self.base_url}{path}"
        headers = {}
        data = None
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        if token:
            headers["Authorization"] = f"Bearer {token}"

        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                raw = resp.read().decode("utf-8")
                return resp.status, raw, resp.headers
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8")
            return err.code, raw, err.headers

    def test_01_pages_render(self):
        for route in ("/login", "/register", "/logout", "/assets/styles.css", "/assets/auth.js"):
            status, body, _ = self._request("GET", route)
            self.assertEqual(status, 200, f"Expected 200 for {route}")
            self.assertTrue(len(body) > 50)

    def test_02_demo_user_login_verify_and_logout(self):
        status, raw, _ = self._request(
            "POST",
            "/api/auth/login",
            {"identifier": "advocate@nyaya.ai", "password": "Courtroom@123"},
        )
        self.assertEqual(status, 200)
        login_data = json.loads(raw)
        token = login_data["token"]
        self.assertEqual(login_data["user"]["username"], "arjun.mehta")

        # Verify valid token
        v_status, v_raw, _ = self._request("GET", "/api/auth/verify", token=token)
        self.assertEqual(v_status, 200)
        self.assertTrue(json.loads(v_raw)["authenticated"])

        # Logout revokes session
        l_status, l_raw, _ = self._request("POST", "/api/auth/logout", {}, token=token)
        self.assertEqual(l_status, 200)
        self.assertTrue(json.loads(l_raw)["revoked"])

        # Verify rejected after logout
        v2_status, _, _ = self._request("GET", "/api/auth/verify", token=token)
        self.assertEqual(v2_status, 401)

    def test_03_register_duplicate_and_invalid_login(self):
        status, raw, _ = self._request(
            "POST",
            "/api/auth/register",
            {
                "full_name": "Priya Sharma",
                "username": "priya.sharma",
                "email": "priya@example.com",
                "role": "Advocate",
                "password": "SecretPassword1",
            },
        )
        self.assertEqual(status, 201)
        reg_data = json.loads(raw)
        self.assertEqual(reg_data["user"]["email"], "priya@example.com")

        # Duplicate email rejected
        dup_status, _, _ = self._request(
            "POST",
            "/api/auth/register",
            {
                "full_name": "Priya Clone",
                "username": "priya2",
                "email": "priya@example.com",
                "password": "SecretPassword1",
            },
        )
        self.assertEqual(dup_status, 409)

        # Wrong password rejected
        bad_status, _, _ = self._request(
            "POST",
            "/api/auth/login",
            {"identifier": "priya.sharma", "password": "WrongPassword"},
        )
        self.assertEqual(bad_status, 401)

    def test_04_public_registration_cannot_elevate_to_admin(self):
        status, raw, _ = self._request(
            "POST",
            "/api/auth/register",
            {
                "full_name": "Attacker Trying Admin",
                "username": "attacker.admin",
                "email": "attacker@example.com",
                "role": "Admin",  # Explicitly attempt to register as Admin
                "password": "Password123!",
            },
        )
        self.assertEqual(status, 201)
        data = json.loads(raw)
        # Security test: Must be downgraded to Advocate!
        self.assertEqual(data["user"]["role"], "Advocate")
        self.assertNotEqual(data["user"]["role"], "Admin")


if __name__ == "__main__":
    unittest.main(verbosity=2)
