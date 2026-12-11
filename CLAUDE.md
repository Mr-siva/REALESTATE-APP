# CLAUDE.md — Srinivasa Properties Platform

> Living project file. **Update this file every time the project changes** (structure, decisions, features, status) and add a line to the Changelog at the bottom.
> Engineering brief / loop rules: [ai-assistant/prompts/promt.md](ai-assistant/prompts/promt.md). Task checklist + gate results: [PROGRESS.md](PROGRESS.md).

## Status
Phase: **All 10 phases of the brief complete locally** (API, DB, website, admin portal, Android app, security pass, deployment files, clean-DB end-to-end test). `DONE` file created. **Not deployed** — needs `deploy/.deploy-target` + a prepared VPS (see `deploy/server-setup.md`). Remaining work is human/credential items listed in README "Still needs human action".

## Location
- Repo: **`G:/my-projects/REALESTATE-APP`** (NTFS). Moved from `E:/my-projects/REALESTATE-APP` (FAT32) on 2026-11-26; the E: copy is obsolete.

## Run it
- `pnpm dev` → API http://localhost:4000, website http://localhost:5173 (Vite proxies `/api` and `/media` to the API)
- Admin: http://localhost:5173/admin/login → `admin@srinivasa.local` (email OTP; dev code shown on screen + API log)
- Test admin (dev DB `realestate` only, added by hand 2026-11-27, not in the seed — re-seeding removes it): `test.admin@srinivasa.local`
- DB: local PostgreSQL 17 (`G:\PostgreSQL\17`), databases `realestate` (dev) and `realestate_test` (tests only). Credentials live only in `apps/api/.env` (gitignored).

## Brand & Design System ("Architectural Elegance")
- **Brand name: Srinivasa Properties** (renamed from "Aurelia Developers" on 2026-11-27). The `STITCH-UI/` files still say "Aurelia" — they are a layout/style reference only; never copy that name back into the app.
- Sample contact emails use `srinivasaproperties.in` as a placeholder domain — replace with the client's real domain/emails before launch.
- Source of truth: `STITCH-UI/.../architectural_elegance/DESIGN.md` + the Stitch screens (`STITCH-UI/.../<screen>/screen.png`)
- Colors: Navy `#0F2A44` / `#0A1C2E`; Gold `#C9A24D` / `#D4AF37`; Surfaces `#F7F9FF`, `#EDF4FF`, `#FFFFFF`; Trust green `#10B981`; WhatsApp `#25D366`
- Type: Playfair Display (display headings), Outfit (secondary headings), Inter (UI/body); Material Symbols icons
- Tokens are in `apps/web/tailwind.config.js`; component classes (`.card`, `.btn-primary`, `.rera-tag`…) in `apps/web/src/index.css`
- Signifiers: MahaRERA number on every listing, floating WhatsApp concierge button, navy admin sidebar

## Folder Structure
```
apps/
  api/        Express + Prisma API
    prisma/     schema.prisma, migrations/, seed.ts
    src/        app.ts, server.ts, env.ts, routes/ (auth, public, jobs, admin), services/ (properties, stats, reports, ai, daily-report), providers/ (OTP, WhatsApp), lib/
    test/       Vitest + Supertest (runs on realestate_test)
  web/        React + Vite website AND admin portal (/admin/*)
    src/pages/public/  Home, Properties, PropertyDetail, Login, Portal, Careers (+JobDetail), Privacy
    src/pages/admin/   AdminLogin, AdminLayout, Dashboard, Properties, Users, Leads, Careers, Assistant
    src/components/    PublicLayout, PropertyCard, OtpLogin, MapEmbed, ui
  mobile/     Expo SDK 58 + Expo Router Android app (own npm install — NOT a pnpm workspace member)
    src/app/          _layout (Stack), (tabs)/ index|properties|shortlist|account, login, property/[id]
    src/lib/          api (SecureStore token store), auth, theme, useShortlist
    src/components/   ui, PropertyCard
    metro.config.js   resolves @srinivasa/shared from ../../packages/shared
packages/
  shared/     Zod schemas, TS types, API client, format helpers, Stitch image catalogue
scripts/      smoke-ui.mjs, smoke-mobile.mjs (Playwright), e2e-clean.sh (clean-DB e2e on production builds)
deploy/       nginx.conf, ecosystem.config.cjs (PM2), deploy.sh (staging only), smoke.sh, backup.sh, server-setup.md
STITCH-UI/    Design reference (HTML + screenshots)
docs/specs/   platform-spec.md
ai-assistant/prompts/promt.md   Engineering brief
```

## Tech Stack (details: [.claude/skills/real-estate-platform/SKILL.md](.claude/skills/real-estate-platform/SKILL.md))
- Monorepo: pnpm workspaces (**hoisted/copy mode** — see Gotchas)
- Web + admin: React 18 + Vite 7 + TypeScript + Tailwind 3 + React Router 7 + TanStack Query + Recharts
- API: Node.js + Express 4 + TypeScript + Prisma 6 + Zod 4; JWT access (15 min) + rotating refresh tokens (hashed in DB); helmet, CORS allow-list, express-rate-limit; multer uploads; pdfkit; node-cron
- Database: PostgreSQL
- Mobile: React Native 0.88 + Expo SDK 58 + Expo Router + TanStack Query; tokens in expo-secure-store; `EXPO_PUBLIC_API_URL`. Expo APIs change each SDK — read `apps/mobile/AGENTS.md` and the versioned docs before touching Expo code
- Hosting: Hostinger VPS, Nginx + Certbot, PM2 — scripts ready in `deploy/`, not yet deployed
- Decided: **Express** (not NestJS), **plain React + Vite** (not Next.js), admin portal lives inside `apps/web`

## Key behaviours
- Anonymous visitors see limited property cards (photo, location, price range, RERA) + "Login to view full details"
- Login/sign-up: phone or email OTP (6 digits, 5 min, hashed, max 5 attempts, 3 requests per number per 10 min). Sign-up requires privacy consent; WhatsApp consent optional; both stored in `consents`
- Every login writes `login_events` → admin "Users" page by date, PDF + CSV export, daily 9 PM IST report saved to `storage/reports`
- Admin role is enforced by the API and re-read from the DB on every admin request
- AI assistant: may only run fixed read-only queries (`logins_by_date`, `signups_by_date`, `top_properties`, `pending_visits`, `enquiry_pipeline`, `open_jobs`, `kpi_summary`); never SQL
- Providers behind interfaces with `.env` switches: `OTP_PROVIDER=console`, `WHATSAPP_PROVIDER=mock`, `LLM_PROVIDER=mock`; Google Maps shows a placeholder without `VITE_GOOGLE_MAPS_KEY`
- Booking a site visit also creates a `SITE_VISIT`-stage enquiry; confirming a visit sends WhatsApp only to opted-in users

## Gotchas
- pnpm runs in hoisted/copy mode (`pnpm-workspace.yaml`: `nodeLinker: hoisted`, `packageImportMethod: copy`, `hoistWorkspacePackages: false`) — originally forced by the old FAT32 drive, kept on G: because everything is wired for it. `@srinivasa/shared` is resolved via tsconfig `paths` + Vite/Vitest `alias` (web/api) and `metro.config.js` (mobile) — do not add it as a `workspace:*` dependency.
- Stop dev servers (`tsx watch`, vite) before `pnpm add`, or Windows file locks make the install fail.
- Stopping a background shell on Windows can leave its `node` child (tsx/vite/expo) running and holding ports 4000/5173/8081. Before restarting, check `Get-NetTCPConnection -LocalPort 4000,5173,8081` and stop the leftover project node processes.
- Brand colour tokens are brand-neutral: `text-slate-brand`, `text-emerald-brand` (tailwind `slate.brand`, `emerald.brand`).
- Prisma refuses `migrate reset` from an AI agent — tests use `migrate deploy` + guarded TRUNCATE on `realestate_test`.
- Newer Chrome returns a Promise from `scrollIntoView` — never return it from a `useEffect`.
- Mobile: install with `npm --prefix apps/mobile install` (React 19.3 there vs React 18 in web). Never nest a Pressable inside another Pressable (nested `<button>` on web).
- Mobile maps: Google Maps link card today; native `expo-maps` needs a Maps SDK for Android key + development build.

## Conventions
- Keep this file and PROGRESS.md current; log every change below.
- Validate every request body/query with the Zod 4 schemas in `packages/shared` (Zod 4 syntax: `{ error: "..." }`, not `errorMap`).
- Run `pnpm audit` after adding dependencies; security overrides live in `pnpm-workspace.yaml`.
- `apps/api/.env` and `apps/mobile/.env` ARE tracked (owner decision 2026-12-11, repo is **private**). Never make the repo public while they are in it — first remove them from history and change the DB password + JWT secrets. Still never commit keys, `.pem` files or uploads (`storage/`). `.gitignore` still lists `.env`, so new env files stay untracked unless added with `git add -f`.

## Changelog
- 2026-11-24 — Initial scaffold: folder structure, README, .gitignore, CLAUDE.md created. No code yet.
- 2026-11-24 — Saved full platform spec to docs/specs/platform-spec.md; CLAUDE.md links to it.
- 2026-11-25 — Tech stack set: React.js (web/admin), Node.js (api), PostgreSQL (database).
- 2026-11-25 — Added project skill .claude/skills/real-estate-platform/SKILL.md (stack, Hostinger VPS architecture, Nginx/PM2 setup, build order); CLAUDE.md tech stack expanded.
- 2026-11-26 — Restructured to the brief in ai-assistant/prompts/promt.md (removed empty placeholder folders apps/admin, packages/{ui,types,design-tokens,config}, database/; admin lives in apps/web; Prisma in apps/api).
- 2026-11-26 — Built API (auth/OTP, properties, shortlist, enquiries, visits, careers, admin, reports, AI assistant), Prisma schema + migration + seed, website + admin portal styled from STITCH-UI. 58 tests passing, lint/typecheck/builds green, Playwright smoke test green. Added PROGRESS.md, README run instructions.
- 2026-11-26 — Phase 8: Expo SDK 58 Android app (apps/mobile): OTP login/sign-up with consent, listings + filters, dossier, shortlist, enquiry, site-visit booking, portal, Google Maps link. Android export + tsc + lint green; mobile flow verified via Expo web + Playwright (scripts/smoke-mobile.mjs). Fixed nested-button bug in PropertyCard.
- 2026-11-26 — Phase 9 security pass: pnpm audit 10 → 0 (React Router 7, Zod 4, Vitest 4, overrides for Prisma transitive deps), hardened post-login redirects, production refuses weak JWT secrets, git history secrets scan clean. Mobile: 3 moderate advisories in Expo build tooling accepted (documented in PROGRESS.md).
- 2026-11-26 — Phase 10: deploy/ (nginx.conf, PM2 ecosystem, staging-only deploy.sh, smoke.sh → SMOKE-RESULT.md, nightly backup.sh, server-setup.md); scripts/e2e-clean.sh full e2e on clean realestate_test with production builds: 21/21 browser checks passed. No .deploy-target → stopped at "deployment files ready". DONE file created.
- 2026-11-26 — Moved the whole repo from E: (FAT32) to G:/my-projects/REALESTATE-APP (NTFS): robocopy without node_modules/build output, fresh pnpm + npm installs, all gates re-run on G: (typecheck, lint, 59 tests, builds, Android export, web + mobile Playwright smoke tests) — all green.
- 2026-11-27 — Brand renamed "Aurelia Developers" → **"Srinivasa Properties"** everywhere except STITCH-UI: website, admin portal, mobile app (app name, Android/iOS id `in.srinivasaproperties.app`, scheme `srinivasa`), PDF/CSV report names, seed data (property titles/slugs, tiers), seed admin `admin@srinivasa.local`, shared package `@srinivasa/shared`, colour tokens `slate-brand`/`emerald-brand`, deploy names (`srinivasa-api`, `/home/deploy/srinivasa`, `/var/www/srinivasa-web`), docs and spec. Dev DB `realestate` updated in place with SQL (no re-seed, so user-entered data kept). Gates: typecheck, lint, 59 tests, mobile tsc/lint, web + mobile Playwright smoke — all green. Login token storage key changed, so existing browser sessions sign out once.
- 2026-11-27 — Added a dummy admin `test.admin@srinivasa.local` ("Test Admin") to the dev DB for testing (SQL insert, not part of the seed). Verified: OTP sign-in returns role ADMIN and `/api/admin/stats` returns 200.
- 2026-12-11 — First push to GitHub: `main` → https://github.com/Mr-siva/REALESTATE-APP (remote was empty). Pre-push scan: no `.env`, keys, uploads, JWT secrets or DB password in any commit. `apps/mobile/LICENSE` and `apps/mobile/.claude/` (Expo template files) left untracked.
- 2026-12-11 — Repo switched to private by the owner (verified: public API returns 404). Pushed `apps/api/.env` and `apps/mobile/.env` at the owner's request (force-added; `.gitignore` unchanged).
- 2026-12-11 — Owner: "dummy POC app, push all". `.gitignore` reduced to `node_modules/` only; build output, test results, test uploads, Expo local state and env files are all committed and pushed.
