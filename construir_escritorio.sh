#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
(cd frontend && npm install && npx vite build --mode desktop)
(cd desktop && npm install && npm run dist:linux)
echo "LISTO: revisa desktop/release/"
