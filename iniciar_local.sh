#!/usr/bin/env bash
# Arranca backend (http://127.0.0.1:8000) y frontend (http://localhost:5173) en local
set -e
cd "$(dirname "$0")/backend"
[ -d .venv ] || { python3 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt; }
.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000 &
BACK=$!
trap "kill $BACK 2>/dev/null" EXIT
cd ../frontend
[ -d node_modules ] || npm install
npm run dev
