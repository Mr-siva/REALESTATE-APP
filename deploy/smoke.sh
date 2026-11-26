#!/usr/bin/env bash
# Post-deploy smoke test for STAGING. Writes deploy/SMOKE-RESULT.md.
# Checks: home page 200, API health 200, OTP login flow (code read from the PM2 log
# because staging uses OTP_PROVIDER=console).
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck disable=SC1090
source "$ROOT/deploy/.deploy-target"
OUT="$ROOT/deploy/SMOKE-RESULT.md"
WEB="https://$WEB_DOMAIN"
API="https://$API_DOMAIN"
ADMIN_EMAIL="${SMOKE_ADMIN_EMAIL:-admin@srinivasa.local}"
pass=0; fail=0; lines=()

check() { # name, expected, actual
  if [[ "$2" == "$3" ]]; then lines+=("| $1 | PASS | $3 |"); pass=$((pass+1)); else lines+=("| $1 | FAIL | expected $2, got $3 |"); fail=$((fail+1)); fi
}

check "Home page" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$WEB/")"
check "Deep link (SPA fallback)" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$WEB/properties")"
check "API health" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$API/api/health")"
check "Public listings" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$API/api/properties/public")"
check "Admin without token" 401 "$(curl -s -o /dev/null -w '%{http_code}' "$API/api/admin/stats")"
check "HTTP redirects to HTTPS" 301 "$(curl -s -o /dev/null -w '%{http_code}' "http://$WEB_DOMAIN/")"

otp=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d "{\"channel\":\"email\",\"target\":\"$ADMIN_EMAIL\"}" "$API/api/auth/otp/request")
check "OTP request" 200 "$otp"
sleep 2
code=$(ssh -i "$SSH_KEY" "$HOST" "grep -h 'OTP:console' /home/deploy/srinivasa/shared/logs/api.out.log | grep '$ADMIN_EMAIL' | tail -1" | grep -oE '[0-9]{6}' | tail -1)
verify=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d "{\"channel\":\"email\",\"target\":\"$ADMIN_EMAIL\",\"code\":\"$code\"}" "$API/api/auth/otp/verify")
check "OTP verify (login)" 200 "$verify"

{
  echo "# Staging smoke test — $(date -u '+%Y-%m-%d %H:%M UTC')"
  echo
  echo "Web: $WEB · API: $API"
  echo
  echo "| Check | Result | Detail |"
  echo "|---|---|---|"
  printf '%s\n' "${lines[@]}"
  echo
  echo "**$pass passed, $fail failed**"
} > "$OUT"
cat "$OUT"
[[ $fail -eq 0 ]]
