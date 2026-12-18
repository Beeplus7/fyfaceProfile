#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CODE="${1:-MF-0001}"
export PIPELINE_FILE_STORE="$ROOT/server/.pipeline-dev.json"

node "$ROOT/scripts/seed-local-pipeline.mjs" "$CODE"

if lsof -i :3048 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 3048 in use — assuming pipeline API already running"
else
  node "$ROOT/server/pipeline-api-local.mjs" &
  API_PID=$!
  trap 'kill $API_PID 2>/dev/null || true' EXIT
  sleep 0.5
fi

cd "$ROOT/apps/marketing"
echo ""
echo "My Journey demo — contributor code: $CODE"
echo "URL: https://127.0.0.1:3000/dataset-store/uprm?role=contributor&user=$CODE"
echo "(Use http://127.0.0.1:3000 if you have no dev TLS cert.)"
echo ""
exec npm run dev