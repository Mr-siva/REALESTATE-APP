# PROGRESS — Srinivasa Properties Platform

Loop checklist from `ai-assistant/prompts/promt.md`. Each iteration: read this file, take the first unchecked task, pass its gates, tick it, add a note, commit.

## Phases

- [x] 1. Scaffold monorepo (pnpm workspaces), tooling, `.env.example`, `.gitignore` (excludes `.env`), README with run instructions
- [x] 2. Database schema (Prisma): users, otp_codes, refresh_tokens, properties, property_images, shortlists, enquiries, site_visits, jobs, job_applications, login_events, consents. Migration + seed (admin, 12 properties, 3 jobs, demo patrons/logins)
- [x] 3. API: auth (phone/email OTP, JWT access + rotating refresh), roles, rate limiting (OTP 3 per number / 10 min + per-IP), helmet, CORS allow-list, Zod validation on every endpoint
- [x] 4. API: properties + filters, shortlist, enquiries, contact form, site visits, jobs, applications (resume upload 5 MB, PDF/DOC/DOCX, stored outside public folder)
- [x] 5. API: admin endpoints, login_events, users-by-date, PDF (pdfkit) + CSV export, daily 9 PM IST report job, AI assistant with fixed read-only query list
- [x] 6. Web: public pages (home, listings, detail, careers, privacy), login/OTP sign-up, shortlist, enquiry, site visit, client portal
- [x] 7. Web: admin portal (dashboard, properties CRUD, users by date + exports, leads Kanban + visits, careers, AI assistant)
- [x] 8. Mobile (Expo SDK 58 + Expo Router): login/OTP sign-up, listings + filters, detail, shortlist, enquiry, site visit, portal, maps (Google Maps link) — same API + `packages/shared`
- [x] 9. Security pass: secrets scan (history clean), role checks verified by tests (401/403 on every admin route, DB re-check), `pnpm audit` → 0 vulnerabilities, upload limits tested (type, spoofed extension, >5 MB)
- [x] 10. Deployment files (`deploy/`: nginx.conf, ecosystem.config.cjs, deploy.sh, smoke.sh, backup.sh, server-setup.md), then full end-to-end test on a clean database (`scripts/e2e-clean.sh`) — **stopped at "deployment files ready"**: no `deploy/.deploy-target`, so nothing was deployed

## Gate status (last run 2026-11-26)

| Gate | Result |
|---|---|
| `pnpm -r typecheck` | pass (api, web, shared) |
| `pnpm -r lint` | pass |
| `pnpm -r test` | pass — API 48 (Vitest + Supertest on `realestate_test`), web 7, shared 4 |
| `pnpm audit` | 0 known vulnerabilities |
| Migration on empty DB | pass — `prisma migrate deploy` applied to the empty `realestate_test` |
| Failing cases | verified in tests: 401 no token, 403 wrong role (every admin route), 400 bad input, 429 OTP limit |
| `pnpm --filter web build` | pass |
| API production bundle (`tsup`) | pass — `node dist/server.js` served `/api/health` 200 |
| UI in browser (Playwright, `node scripts/smoke-ui.mjs`) | pass — 21 checks, 0 console errors; screenshots in `test-results/screens/` |
| Mobile: `tsc`, ESLint | pass |
| Mobile: `npx expo export --platform android` | pass — 3.2 MB Hermes bundle |
| Mobile main flow vs running API (`node scripts/smoke-mobile.mjs`, Expo web target, 390×844) | pass — 6 checks, 0 console errors; screenshots in `test-results/mobile/`. Not run on a real Android device/emulator (no Android SDK on this PC) |

## Notes

- 2026-11-27: **Brand renamed to Srinivasa Properties** (from Aurelia Developers) across code, data and docs; STITCH-UI reference files keep the old name. Dev DB updated in place; seed admin is now `admin@srinivasa.local`.
- 2026-11-26: **Repo moved to `G:/my-projects/REALESTATE-APP` (NTFS).** Notes below that mention the FAT32 E: drive explain why the hoisted pnpm setup exists; the setup is kept as-is.

- 2026-11-26: E: drive is **FAT32** (no symlinks). pnpm runs in hoisted/copy mode (`pnpm-workspace.yaml`), and `@srinivasa/shared` is resolved through TS/Vite/Vitest path aliases instead of a workspace symlink. Do not add `"@srinivasa/shared": "workspace:*"` deps — they will fail to link.
- 2026-11-26: Prisma blocks `migrate reset` when run by an AI agent. Tests use `prisma migrate deploy` + a guarded `TRUNCATE` that refuses any DB other than `realestate_test`.
- 2026-11-26: Admin login = email OTP + `role=ADMIN` in DB (role re-read from DB on every admin request). Seed admin: `admin@srinivasa.local`.
- 2026-11-26: In development the OTP is returned as `devCode` and shown on screen; it is never returned when `NODE_ENV` is `test` or `production`.
- 2026-11-26: Stop running dev servers before `pnpm add` — a running `tsx watch` locks files in `node_modules` on Windows.
- 2026-11-26: `apps/mobile` is NOT a pnpm workspace member (React Native pins React 19.3; web uses React 18). Install it with `npm --prefix apps/mobile install` (`.npmrc` has `legacy-peer-deps`). `@srinivasa/shared` is wired via `metro.config.js` `resolveRequest` + `watchFolders`; bare imports from shared resolve from the app's node_modules.
- 2026-11-26: Maps on mobile = a location card that opens Google Maps (no key needed). A native in-app map (`expo-maps`) needs a Google Maps Android key + a development build — add once the client provides the key.
- 2026-11-26: Expo web testing: start with `EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start --web --port 8081` (CORS_ORIGINS includes :8081 in dev). Don't use `CI=1` — it disables reloads.

## Phase 10 (2026-11-26)

- `scripts/e2e-clean.sh`: API tests (48) → migrate + seed `realestate_test` from empty → built API (`dist/server.js`, :4100) + built web (`vite preview`, :4173) → Playwright: **21/21 checks passed, 0 console errors**.
- Deployment NOT run: `deploy/.deploy-target` does not exist. `./deploy/deploy.sh` exits 2 with "deployment files ready". `deploy.sh` also refuses non-staging hostnames.
- Human steps to deploy staging: follow `deploy/server-setup.md` (sections 0–6), create `deploy/.deploy-target` from the example, run `./deploy/deploy.sh` (writes `deploy/SMOKE-RESULT.md`), then `pm2 startup && pm2 save` and create the first admin (section 7).

## Security pass (2026-11-26)

- `pnpm audit`: 10 advisories → **0**. Upgraded React Router 6→7.18 (open-redirect fix), Zod 3→4.6.7 (memory-exhaustion fix), Vitest 3→4.1.12 (dev only). pnpm `overrides` pin `effect >=3.22.1` and `deepmerge-ts >=8` under Prisma 6.
- Mobile `npm audit --omit=dev`: 3 moderate (`minimatch` inside Expo's `@expo/fingerprint` build tooling, not shipped in the app). Only "fix" is downgrading to Expo 52 → **accepted**, re-check on next Expo SDK.
- Post-login redirect hardened (rejects `//host`, backslashes, control chars) on web + mobile; covered by a web test.
- API refuses to start in production with placeholder/weak/identical JWT secrets; warns if `OTP_PROVIDER=console` in production.
- Git history scanned: no DB password, JWT secret, `.env`, key or upload files tracked.

## BLOCKED

_(none)_
