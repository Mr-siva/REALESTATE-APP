#!/usr/bin/env bash
# Full end-to-end run on a CLEAN database using the PRODUCTION builds.
# Uses only the realestate_test database (never the dev database).
#   1. API test suite (migrations applied to the test DB)
#   2. Re-seed the test DB from empty
#   3. Start the built API (dist/server.js) on :4100 and the built website (vite preview) on :4173
#   4. Run the Playwright smoke test against them
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/apps/api"

TEST_URL="$(grep -E '^TEST_DATABASE_URL=' .env | cut -d= -f2-)"
[[ "$TEST_URL" == *"/realestate_test"* ]] || { echo "TEST_DATABASE_URL must point at realestate_test" >&2; exit 1; }
export DATABASE_URL="$TEST_URL"

echo "==> 1. API tests"
npx vitest run

echo "==> 2. Migrate + seed clean test DB"
npx prisma migrate deploy
npx tsx --env-file=.env prisma/seed.ts

echo "==> 3. Build + start production bundles"
cd "$ROOT"
pnpm --filter api build
pnpm --filter web build
cd "$ROOT/apps/api"
# NODE_ENV=development only so the console OTP code is shown on screen for the automated login
PORT=4100 NODE_ENV=development CORS_ORIGINS=http://localhost:4173 PUBLIC_API_URL=http://localhost:4100 \
  node --env-file=.env dist/server.js > "$ROOT/test-results/e2e-api.log" 2>&1 &
API_PID=$!
cd "$ROOT/apps/web"
# Run vite directly (not via npx) so $! is the real server process and cleanup can stop it
VITE_DEV_API_PROXY=http://localhost:4100 node "$ROOT/node_modules/vite/bin/vite.js" preview --port 4173 --strictPort > "$ROOT/test-results/e2e-web.log" 2>&1 &
WEB_PID=$!
cleanup() { kill "$API_PID" "$WEB_PID" 2>/dev/null || true; }
trap cleanup EXIT
for _ in $(seq 1 60); do
  a=$(curl -s -o /dev/null -w '%{http_code}' localhost:4100/api/health || true)
  w=$(curl -s -o /dev/null -w '%{http_code}' localhost:4173/ || true)
  [[ "$a$w" == "200200" ]] && break
  sleep 1
done
echo "api=$a web=$w"

echo "==> 4. Browser end-to-end"
cd "$ROOT"
WEB_URL=http://localhost:4173 node scripts/smoke-ui.mjs
