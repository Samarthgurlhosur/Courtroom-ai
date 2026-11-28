# NYAYA AI — Standalone Login, Logout & Auth Database (`nyaya-auth-portal`)

A self-contained, zero-dependency authentication portal (Login, Register, Logout + SQLite Database) styled to match **NYAYA AI — 3D Virtual Courtroom**.

You can zip this entire `nyaya-auth-portal/` folder and share it with a teammate. It requires **only Python 3.9+** (no `pip install` or `npm install` needed).

---

## Folder Contents

```
nyaya-auth-portal/
├── server.py                      # Standalone HTTP + Auth REST API server (port 8001)
├── start-auth.bat                 # One-click Windows launcher
├── start-auth.sh                  # Mac/Linux launcher
├── test_auth.py                   # Automated integration tests
├── database/
│   ├── schema.sql                 # SQLite schema (users & sessions tables)
│   ├── db.py                      # SQLite helper & PBKDF2-HMAC-SHA256 password hashing
│   └── nyaya_auth.db              # Local SQLite database (auto-created on startup)
├── pages/
│   ├── login.html                 # Advocate Sign In page
│   ├── register.html              # Advocate Registration page
│   └── logout.html                # Court Adjourned / Logout page
├── assets/
│   ├── styles.css                 # NYAYA AI dark walnut & gold theme
│   └── auth.js                    # Client-side auth & redirect logic
└── integration/
    ├── nyayaAuth.ts               # Drop-in TypeScript helper for NYAYA AI frontend
    └── INTEGRATION_GUIDE.md       # Step-by-step instructions to connect to NYAYA AI
```

---

## Quick Start

### Windows
Double-click `start-auth.bat` or run:
```bat
python server.py
```

### Mac / Linux
```bash
./start-auth.sh
```

Then open:
- **Login:** http://127.0.0.1:8001/login
- **Sign Up:** http://127.0.0.1:8001/register
- **Logout:** http://127.0.0.1:8001/logout

### Demo Account (Pre-seeded on first run)
- **Email:** `advocate@nyaya.ai` (or username `arjun.mehta`)
- **Password:** `Courtroom@123`

---

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/auth/health` | Health check |
| `POST` | `/api/auth/register` | Create user in SQLite + return session token |
| `POST` | `/api/auth/login` | Verify username/email & password + return session token |
| `GET` | `/api/auth/verify` | Verify `Authorization: Bearer <token>` and return user profile |
| `GET` | `/api/auth/me` | Alias for `/api/auth/verify` |
| `POST` | `/api/auth/logout` | Revoke session token from SQLite `sessions` table |

---

## Connecting to NYAYA AI

See [`integration/INTEGRATION_GUIDE.md`](./integration/INTEGRATION_GUIDE.md) for exact copy-paste instructions to connect this folder to `nyaya-ai/frontend`.
