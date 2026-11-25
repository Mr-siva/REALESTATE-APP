# Aurelia Developers — Real Estate Platform

Public website, customer portal, admin portal, careers portal and (in progress) Android app for a Mumbai luxury real estate developer.

| Part | Tech | Folder |
|---|---|---|
| Website + admin portal | React 18 + Vite + TypeScript + Tailwind | `apps/web` |
| API | Node.js + Express + TypeScript + Prisma | `apps/api` |
| Database | PostgreSQL | `apps/api/prisma` |
| Shared types, Zod schemas, API client | TypeScript | `packages/shared` |
| Android app | React Native + Expo SDK 58 + Expo Router | `apps/mobile` |

Design reference: `STITCH-UI/` (Architectural Elegance design system). Project spec: `docs/specs/platform-spec.md`. Progress: `PROGRESS.md`.

## Run locally

Prerequisites: Node 20+, pnpm, PostgreSQL with two empty databases: `realestate` and `realestate_test`.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env        # then set DATABASE_URL, TEST_DATABASE_URL and two long JWT secrets
pnpm --filter api db:deploy                   # apply migrations
pnpm --filter api db:seed                     # admin + 12 properties + 3 jobs + demo data (dev only)
pnpm dev                                      # API on :4000, website on :5173
```

- Website: http://localhost:5173
- Admin portal: http://localhost:5173/admin/login, sign in with `admin@aurelia.local`
- OTP codes: with `OTP_PROVIDER=console` the code is printed in the API log and, in development only, shown on the login screen.

### Mobile app (Android)

The mobile app is installed separately (React Native needs its own React version):

```bash
npm --prefix apps/mobile install
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_API_URL: http://10.0.2.2:4000 (emulator) or http://<PC-LAN-IP>:4000 (phone)
cd apps/mobile && npx expo start               # scan the QR code with Expo Go on an Android phone
```

On a physical phone, also add the PC's LAN address to the API's network reach (same Wi-Fi) — no CORS change is needed for native apps.
To try it in a browser instead: `EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start --web --port 8081`.

## Environment variables

API (`apps/api/.env`, see `.env.example`):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` / `TEST_DATABASE_URL` | PostgreSQL connection strings (URL-encode special characters in the password, e.g. `@` → `%40`) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Long random strings (min 32 chars) |
| `CORS_ORIGINS` | Comma-separated allowed browser origins |
| `PUBLIC_API_URL` | Public base URL of the API (used for uploaded image URLs) |
| `UPLOAD_DIR` | Where resumes, property photos and reports are stored (outside any public web folder) |
| `OTP_PROVIDER` | `console` (default). Real SMS/email provider to be added |
| `WHATSAPP_PROVIDER` | `mock` (default). Meta Cloud API to be added; only users who opted in are messaged |
| `LLM_PROVIDER` | `mock` (default). The assistant can only pick from a fixed list of read-only reports |
| `DAILY_REPORT_CRON` / `DAILY_REPORT_TZ` | Daily login report schedule (default 9 PM Asia/Kolkata) |

Web (`apps/web/.env`, see `.env.example`): `VITE_API_URL` (empty in dev), `VITE_GOOGLE_MAPS_KEY` (optional; a placeholder is shown without it), `VITE_WHATSAPP_NUMBER`.

## Tests and checks

```bash
pnpm -r typecheck
pnpm -r lint
pnpm -r test                 # API tests run against realestate_test only
pnpm -r build
node scripts/smoke-ui.mjs    # browser smoke test; needs `pnpm dev` running (npx playwright install chromium once)
pnpm mobile:typecheck && pnpm mobile:lint && pnpm mobile:export
node scripts/smoke-mobile.mjs  # mobile flow via Expo web on :8081
```

## Deployment

Target: Hostinger VPS (Ubuntu 24.04, Nginx + Certbot, PM2). See `.claude/skills/real-estate-platform/SKILL.md`. Deployment scripts (`deploy/`) are not written yet.

## Still needs human action

- Real SMS / email OTP provider account (and DLT registration for SMS in India)
- Meta Business verification + WhatsApp Cloud API credentials
- Google Maps API key (web embed; for an in-app native map on Android also a Maps SDK for Android key + EAS development build)
- Final Android package name (currently `in.aureliadevelopers.app`), app icon and splash artwork
- Google Play developer account (in the client's name)
- Domain and DNS (in the client's name)
- Final privacy policy text from the client's legal team
- Replace the sample company contact details, testimonials and Stitch photography with real client content
