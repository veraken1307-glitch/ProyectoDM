@echo off
REM Arranca backend (http://127.0.0.1:8000) y frontend (http://localhost:5173) en local
cd /d "%~dp0backend"
if not exist .venv (
  python -m venv .venv
  .venv\Scripts\python -m pip install -r requirements.txt
)
start "Backend - Baul Privado" cmd /k ".venv\Scripts\python -m uvicorn main:app --host 127.0.0.1 --port 8000"

cd /d "%~dp0frontend"
if not exist node_modules call npm install
start "Frontend - Baul Privado" cmd /k "npm run dev"

timeout /t 6 >nul
start http://localhost:5173
