#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
PORT="${1:-8080}"
echo "PlantUML GUI: http://127.0.0.1:${PORT}/"
python3 -m http.server "${PORT}" --bind 127.0.0.1
