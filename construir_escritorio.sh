#!/usr/bin/env bash
# Construye la app de escritorio para Linux (AppImage). Para Windows usa construir_escritorio.bat
set -e
cd "$(dirname "$0")"

echo "[1/4] Frontend"
( cd frontend && npm install && npx vite build --mode desktop )

echo "[2/4] Backend (PyInstaller)"
(
  cd backend
  [ -d .venv-build ] || python3 -m venv .venv-build
  . .venv-build/bin/activate
  python -m pip install -r requirements.txt pyinstaller
  pyinstaller --noconfirm --clean --name baul-backend --onedir --console \
    --collect-submodules uvicorn --collect-submodules passlib.handlers --collect-submodules sqlalchemy.dialects.sqlite \
    --hidden-import websockets --hidden-import email_validator --hidden-import multipart --hidden-import aiofiles \
    run_server.py
)

echo "[3/4] Electron"
( cd desktop && npm install )

echo "[4/4] Instalador"
( cd desktop && npm run dist:linux )
echo "Listo: desktop/release/"
