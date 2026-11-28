# Connecting `nyaya-auth-portal` with Antigravity

If you extracted `nyaya-auth-portal` inside your `nyaya-ai` project folder and are using **Antigravity**:

## Option A — Let Antigravity Connect It Automatically
1. Place the extracted `nyaya-auth-portal/` folder inside your `nyaya-ai/` workspace (next to `frontend/` and `backend/`).
2. Open the `nyaya-ai/` folder in Antigravity and send this prompt:

> Read `nyaya-auth-portal/integration/INTEGRATION_GUIDE.md` and `nyaya-auth-portal/integration/nyayaAuth.ts`, then connect the standalone Login/Logout Auth Portal to `frontend/src/App.tsx` and `frontend/src/components/common/Navbar.tsx`.

## Option B — Run Standalone Right Away
- **Windows:** Double-click `start-auth.bat` (or run `python server.py`)
- **Mac / Linux:** Run `./start-auth.sh` (or `python3 server.py`)

Then visit:
- Login: `http://127.0.0.1:8001/login`
- Register: `http://127.0.0.1:8001/register`
- Logout: `http://127.0.0.1:8001/logout`
