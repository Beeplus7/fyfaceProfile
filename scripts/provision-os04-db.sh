#!/usr/bin/env bash
# Dedicated Postgres + PostgREST for OS 04 / MICA.
# Cloud db.<ref>.supabase.co is NXDOMAIN; this is the shared store (not IndexedDB).
set -euo pipefail
KEY="${VPS_SSH_KEY_PATH:-$HOME/.ssh/aikova_receptionist_deploy}"
HOST="${VPS_HOST:-87.106.103.43}"
SSH=(ssh -i "$KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no "root@$HOST")
SCP=(scp -i "$KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

"${SCP[@]}" \
  "$ROOT/supabase/os04.sql" \
  "$ROOT/supabase/mica_onboarding.sql" \
  "$ROOT/supabase/mica_buyers.sql" \
  "root@$HOST:/tmp/"

"${SSH[@]}" bash -s <<'REMOTE'
set -euo pipefail
ENV=/root/myface-os04.env
if [[ ! -f "$ENV" ]]; then
  PASS="$(openssl rand -hex 18)"
  umask 077
  printf 'POSTGRES_PASSWORD=%s\nPOSTGRES_DB=myface\n' "$PASS" > "$ENV"
fi
# shellcheck disable=SC1090
set -a; source "$ENV"; set +a
docker network inspect myface >/dev/null 2>&1 || docker network create myface
if ! docker ps -a --format '{{.Names}}' | grep -qx myface-pg; then
  docker run -d --name myface-pg --network myface --restart unless-stopped \
    -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
    -e POSTGRES_DB="$POSTGRES_DB" \
    -p 127.0.0.1:5432:5432 \
    -v myface-pgdata:/var/lib/postgresql/data \
    postgres:16
else
  docker start myface-pg >/dev/null
fi
for i in $(seq 1 40); do
  docker exec myface-pg pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 1
done
docker exec -i myface-pg psql -U postgres -d myface -v ON_ERROR_STOP=1 < /tmp/os04.sql
docker exec -i myface-pg psql -U postgres -d myface -v ON_ERROR_STOP=1 < /tmp/mica_onboarding.sql
docker exec -i myface-pg psql -U postgres -d myface -v ON_ERROR_STOP=1 < /tmp/mica_buyers.sql
docker exec myface-pg psql -U postgres -d myface -c "select to_regclass('public.os04_task_briefs') as task_briefs, to_regclass('public.os04_contributors') as contributors, to_regclass('public.os04_pipeline_videos') as pipeline_videos;"
docker rm -f myface-rest >/dev/null 2>&1 || true
docker run -d --name myface-rest --network myface --restart unless-stopped \
  -e PGRST_DB_URI="postgres://postgres:${POSTGRES_PASSWORD}@myface-pg:5432/myface" \
  -e PGRST_DB_ANON_ROLE=postgres \
  -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_EXTRA_SEARCH_PATH=public \
  -p 127.0.0.1:3040:3000 \
  postgrest/postgrest
sleep 2
curl -sS -o /tmp/pgrst.json -w 'postgrest=%{http_code}\n' http://127.0.0.1:3001/os04_task_briefs?select=id || true
echo provision_ok
REMOTE
