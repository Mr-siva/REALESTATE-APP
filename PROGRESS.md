# PROGRESS — Aurelia Developers Platform

Loop checklist from `ai-assistant/prompts/promt.md`. Each iteration: read this file, take the first unchecked task, pass its gates, tick it, add a note, commit.

## Phases

- [x] 1. Scaffold monorepo (pnpm workspaces), tooling, `.env.example`, `.gitignore` (excludes `.env`), README with run instructions
- [x] 2. Database schema (Prisma): users, otp_codes, refresh_tokens, properties, property_images, shortlists, enquiries, site_visits, jobs, job_applications, login_events, consents. Migration + seed (admin, 12 properties, 3 jobs, demo patrons/logins)
- [x] 3. API: auth (phone/email OTP, JWT access + rotating refresh), roles, rate limiting (OTP 3 per number / 10 min + per-IP), helmet, CORS allow-list, Zod validation on every endpoint
- [x] 4. API: properties + filters, shortlist, enquiries, contact form, site visits, jobs, applications (resume upload 5 MB, PDF/DOC/DOCX, stored outside public folder)
- [x] 5. API: admin endpoints, login_events, users-by-date, PDF (pdfkit) + CSV export, daily 9 PM IST report job, AI assistant with fixed read-only query list
- [x] 6. Web: public pages (home, listings, detail, careers, privacy), login/OTP sign-up, shortlist, enquiry, site visit, client portal
- [x] 7. Web: admin portal (dashboard, properties CRUD, users by date + exports, leads Kanban + visits, careers, AI assistant)
- [ ] 8. Mobile (Expo): login, listings, detail, shortlist, enquiry, maps — same API + `packages/shared`
- [ ] 9. Security pass: secrets scan, role checks verified by tests, `pnpm audit`, upload limits
- [ ] 10. Deployment files (`deploy/`), then full end-to-end test on a clean database

## Gate status (last run 2026-11-26)

| Gate | Result |
|---|---|
| `pnpm -r typecheck` | pass (api, web, shared) |
| `pnpm -r lint` | pass |
| `pnpm -r test` | pass — API 48 (Vitest + Supertest on `realestate_test`), web 6, shared 4 |
| Migration on empty DB | pass — `prisma migrate deploy` applied to the empty `realestate_test` |
| Failing cases | verified in tests: 401 no token, 403 wrong role (every admin route), 400 bad input, 429 OTP limit |
| `pnpm --filter web build` | pass |
| API production bundle (`tsup`) | pass — `node dist/server.js` served `/api/health` 200 |
| UI in browser (Playwright, `node scripts/smoke-ui.mjs`) | pass — 21 checks, 0 console errors; screenshots in `test-results/screens/` |

## Notes

- 2026-11-26: E: drive is **FAT32** (no symlinks). pnpm runs in hoisted/copy mode (`pnpm-workspace.yaml`), and `@aurelia/shared` is resolved through TS/Vite/Vitest path aliases instead of a workspace symlink. Do not add `"@aurelia/shared": "workspace:*"` deps — they will fail to link.
- 2026-11-26: Prisma blocks `migrate reset` when run by an AI agent. Tests use `prisma migrate deploy` + a guarded `TRUNCATE` that refuses any DB other than `realestate_test`.
- 2026-11-26: Admin login = email OTP + `role=ADMIN` in DB (role re-read from DB on every admin request). Seed admin: `admin@aurelia.local`.
- 2026-11-26: In development the OTP is returned as `devCode` and shown on screen; it is never returned when `NODE_ENV` is `test` or `production`.
- 2026-11-26: Stop running dev servers before `pnpm add` — a running `tsx watch` locks files in `node_modules` on Windows.

## BLOCKED

_(none)_
