#!/usr/bin/env bash
# Deploy Meta/AI-readable surfaces for myfaceprofile without rebuilding the full SPA.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${VPS_HOST:-87.106.103.43}"
USER="${VPS_USER:-root}"
REMOTE="${VPS_DEPLOY_PATH:-/var/www/myfaceprofile}"
PORT="${VPS_SSH_PORT:-22}"
KEY="${VPS_SSH_KEY_PATH:-$HOME/.ssh/aikova_receptionist_deploy}"
PUB="$ROOT/apps/marketing/public"

SSH=(ssh -p "$PORT")
SCP=(scp -P "$PORT")
if [[ -n "$KEY" && -f "$KEY" ]]; then
  SSH=(ssh -p "$PORT" -i "$KEY" -o IdentitiesOnly=yes)
  SCP=(scp -P "$PORT" -i "$KEY" -o IdentitiesOnly=yes)
fi

cd "$ROOT"

echo "==> Uploading AI-readable static files"
"${SCP[@]}" \
  "$PUB/myface-ai-readable.html" \
  "$PUB/exchange-ai-readable.html" \
  "$PUB/buyer-ai-readable.html" \
  "$PUB/os04-ai-readable.html" \
  "$PUB/os05-ai-readable.html" \
  "$PUB/os06-ai-readable.html" \
  "$PUB/os07-ai-readable.html" \
  "$PUB/os08-ai-readable.html" \
  "$PUB/os09-ai-readable.html" \
  "$PUB/os10-ai-readable.html" \
  "$PUB/uprm-ai-readable.html" \
  "$PUB/llms.txt" \
  "$PUB/robots.txt" \
  "$PUB/sitemap.xml" \
  "$PUB/myface-og.jpg" \
  "${USER}@${HOST}:${REMOTE}/"

echo "==> Patching live index.html head tags + MICA onboarding shell"
"${SCP[@]}" \
  "$ROOT/scripts/inject-ai-readable-index.py" \
  "$ROOT/scripts/build-mica-onboarding-shell.py" \
  "${USER}@${HOST}:/tmp/"
"${SSH[@]}" "${USER}@${HOST}" bash -s <<EOF
set -euo pipefail
python3 /tmp/inject-ai-readable-index.py '${REMOTE}/index.html'
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/exchange-ai-readable.html' \\
  '${REMOTE}/mica-onboarding-shell.html' \\
  mica
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/buyer-ai-readable.html' \\
  '${REMOTE}/mica-b-onboarding-shell.html' \\
  mica-b
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os04-ai-readable.html' \\
  '${REMOTE}/os04-shell.html' \\
  os04
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os05-ai-readable.html' \\
  '${REMOTE}/os05-shell.html' \\
  os05
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os06-ai-readable.html' \\
  '${REMOTE}/os06-shell.html' \\
  os06
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os07-ai-readable.html' \\
  '${REMOTE}/os07-shell.html' \\
  os07
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os08-ai-readable.html' \\
  '${REMOTE}/os08-shell.html' \\
  os08
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os09-ai-readable.html' \\
  '${REMOTE}/os09-shell.html' \\
  os09
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/os10-ai-readable.html' \\
  '${REMOTE}/os10-shell.html' \\
  os10
python3 /tmp/build-mica-onboarding-shell.py \\
  '${REMOTE}/index.html' \\
  '${REMOTE}/uprm-ai-readable.html' \\
  '${REMOTE}/uprm-shell.html' \\
  uprm
EOF

echo "==> Installing nginx bot → AI-readable routes"
"${SCP[@]}" "$ROOT/deploy/nginx-myfaceprofile.conf" "${USER}@${HOST}:/etc/nginx/sites-available/myfaceprofile"
"${SSH[@]}" "${USER}@${HOST}" bash -s <<'EOF'
set -euo pipefail
ln -sfn /etc/nginx/sites-available/myfaceprofile /etc/nginx/sites-enabled/myfaceprofile
nginx -t
systemctl reload nginx
EOF

echo "==> Deployed MyFace + Exchange/MICA AI-readable surfaces + nginx Meta bot routing."
