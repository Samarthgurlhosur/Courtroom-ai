@echo off
cd /d "%~dp0"
echo Starting NYAYA AI Auth Portal on http://127.0.0.1:8001 ...
where python >nul 2>nul
if %errorlevel%==0 (
    python server.py
) else (
    py -3 server.py
)
pause
