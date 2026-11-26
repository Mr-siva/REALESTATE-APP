#!/usr/bin/env bash
# Build locally, upload a release to the STAGING VPS, migrate, and reload PM2.
#
# Usage (from the repo root, Git Bash / Linux / macOS):  ./deploy/deploy.sh
# Requires deploy/.deploy-target (see deploy/.deploy-target.example) and a server
# prepared with deploy/server-setup.md. Never use this for production.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_FILE="$ROOT/deploy/.deploy-target"

if [[ ! -f "$TARGET_FILE" ]]; then
  cat <<'MSG'
deploy/.deploy-target not found — stopping at "deployment files ready".
Create it from deploy/.deploy-target.example (STAGING host only), then re-run.
MSG
  exit 2
fi

# shellcheck disable=SC1090
source "$TARGET_FILE"
: "${HOST:?HOST missing in .deploy-target}" "${SSH_KEY:?SSH_KEY missing}" "${WEB_DOMAIN:?WEB_DOMAIN missing}" "${API_DOMAIN:?API_DOMAIN missing}"
if [[ "$WEB_DOMAIN" != *staging* || "$API_DOMAIN" != *staging* ]]; then
  echo "Refusing: WEB_DOMAIN/API_DOMAIN must be staging hostnames. Production deploys are done by a human." >&2
  exit 3
fi

SSH=(ssh -i "$SSH_KEY" -o StrictHostKeyChecking=accept-new "$HOST")
RELEASE="$(date -u +%Y%m%d%H%M%S)"
BUILD="$(mktemp -d)"
trap 'rm -rf "$BUILD"' EXIT

echo "==> Checks"
cd "$ROOT"
pnpm -r typecheck
pnpm -r lint

echo "==> Build"
pnpm --filter api build
VITE_API_URL="https://$API_DOMAIN" pnpm --filter web build

echo "==> Package release $RELEASE"
mkdir -p "$BUILD/release/api" "$BUILD/release/web"
cp -r apps/api/dist apps/api/prisma "$BUILD/release/api/"
rm -f "$BUILD/release/api/prisma/seed.ts"
# Production dependencies only (shared package is bundled into dist by tsup)
node -e "
const p=require('./apps/api/package.json');
const out={name:'srinivasa-api',private:true,type:'module',dependencies:p.dependencies,scripts:{start:'node dist/server.js'}};
require('fs').writeFileSync(process.argv[1], JSON.stringify(out,null,2));
" "$BUILD/release/api/package.json"
cp -r apps/web/dist/. "$BUILD/release/web/"
cp deploy/ecosystem.config.cjs "$BUILD/release/"
tar -C "$BUILD/release" -czf "$BUILD/release.tgz" .

echo "==> Upload"
scp -i "$SSH_KEY" "$BUILD/release.tgz" "$HOST:/home/deploy/srinivasa/releases/$RELEASE.tgz"

echo "==> Install, migrate, switch, reload"
"${SSH[@]}" bash -s -- "$RELEASE" <<'REMOTE'
set -euo pipefail
RELEASE="$1"
BASE=/home/deploy/srinivasa
DIR="$BASE/releases/$RELEASE"
mkdir -p "$DIR"
tar -xzf "$BASE/releases/$RELEASE.tgz" -C "$DIR"
rm "$BASE/releases/$RELEASE.tgz"
cd "$DIR/api"
npm install --omit=dev --no-audit --no-fund
npx --yes prisma@6 generate
set -a; . "$BASE/shared/api.env"; set +a
npx --yes prisma@6 migrate deploy
ln -sfn "$DIR" "$BASE/current"
rsync -a --delete "$DIR/web/" /var/www/srinivasa-web/
cd "$BASE/current"
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
# keep the 5 most recent releases
ls -1dt "$BASE"/releases/*/ | tail -n +6 | xargs -r rm -rf
echo "Release $RELEASE live"
REMOTE

echo "==> Smoke test"
"$ROOT/deploy/smoke.sh"
