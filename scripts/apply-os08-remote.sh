#!/usr/bin/env bash
# Apply supabase/os08.sql on the VPS Postgres (same DB as OS 04 + 05 + 06 + 07).
set -euo pipefail
KEY="${VPS_SSH_KEY_PATH:-$HOME/.ssh/aikova_receptionist_deploy}"
HOST="${VPS_HOST:-87.106.103.43}"
SSH=(ssh -i "$KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no "root@$HOST")
SCP=(scp -i "$KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

"${SSH[@]}" 'mkdir -p /tmp/os08apply/supabase'
"${SCP[@]}" "$ROOT/supabase/apply-os08.mjs" "$ROOT/supabase/os08.sql" "root@$HOST:/tmp/os08apply/supabase/"
"${SSH[@]}" bash -s <<'REMOTE'
set -euo pipefail
set -a; source /root/myface-os04.env; set +a
export DATABASE_URL="postgresql://postgres:${POSTGRES_PASSWORD}@127.0.0.1:5432/${POSTGRES_DB:-myface}"
printf 'DATABASE_URL=%s\n' "$DATABASE_URL" > /tmp/os08apply/.env
docker run --rm --network host \
  -v /tmp/os08apply:/app -w /app \
  -e DATABASE_URL \
  node:20-bookworm-slim \
  bash -c 'npm i --silent pg >/dev/null && node supabase/apply-os08.mjs'
REMOTE
