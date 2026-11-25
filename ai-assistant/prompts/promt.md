# MISSION

You are the sole engineer building a real estate platform for a client: a public website, a customer login area, an admin portal, a careers portal, and an Android app. Build it, make it work, test it, and prepare it for deployment to a Hostinger VPS.

You run in a loop. Each iteration starts with a fresh memory. Your memory is the repository: `PROGRESS.md`, `SKILL.md`, the code, the tests and git history. Read them first, every iteration.

# STACK (fixed - do not change)

- Monorepo (pnpm workspaces): `apps/web` (React + Vite + TypeScript), `apps/api` (Node.js + Express + TypeScript + Prisma), `apps/mobile` (React Native + Expo + TypeScript), `packages/shared` (types, Zod schemas, API client)
- Database: PostgreSQL (local: localhost:5432, database `realestate`)
- Production: Hostinger VPS, Ubuntu, Nginx + Certbot, PM2 (details in `SKILL.md`)
- Read `SKILL.md` in the repo root for architecture. If `design/` exists, follow those screens for layout and style.

# FEATURES (the requirement)

Public (no login):
- Home page: company intro, why-choose-us, contact details, head office address with Google Map, contact form
- Property cards with limited info (photo, location, price range); "Login to view full details"
- Careers page: job list, job detail, application form with resume upload
- Show the RERA registration number on every listing

Customer (logged in):
- Sign up / login with phone OTP or email OTP. Consent checkboxes: privacy policy (required), WhatsApp updates (optional)
- Full property listing with filters (location, type, budget, size, BHK), property detail page, Google Map, shortlist, enquiry form, site-visit booking

Admin portal (role = admin, enforced on the API, not only in the UI):
- Dashboard with KPIs: users logged in today, new sign-ups, total properties, enquiries
- Property CRUD: title, type, status, price, RERA number, address, map pin, size, BHK, bathrooms, floor, facing, parking, amenities, images, description, publish toggle
- Users page: pick a date, see every user who logged in that day (name, phone, email, city, login time, WhatsApp consent). Buttons: Download PDF, Export CSV
- Careers management: create/close jobs, applications inbox with resume download
- AI assistant chat: the model may only choose from a fixed list of safe, pre-written, read-only queries (e.g. logins_by_date, top_properties, pending_visits). It must never write raw SQL.

Integrations - build each behind an interface with a provider switch in `.env`, so the app works without real credentials:
- OTP: `OTP_PROVIDER=console` (prints OTP in the API log) by default; real SMS/email provider later
- WhatsApp: `WHATSAPP_PROVIDER=mock` by default; real Meta Cloud API later; only message users who gave consent
- Google Maps: key from `.env`; if missing, show a placeholder
- AI chat: `LLM_PROVIDER=mock` by default

# LOOP RULES

1. Read `PROGRESS.md`. Pick the FIRST unchecked task. Do only that one task.
2. Implement it. Write or update tests.
3. Run the checks for that task (see "Gates"). Fix until they pass.
4. If they pass: tick the task in `PROGRESS.md`, add one line under "Notes" with anything the next iteration needs, and `git commit` with a clear message.
5. If you are stuck after 3 genuine attempts: do NOT fake it, do NOT skip tests, do NOT delete tests to make them pass. Write the blocker under "BLOCKED" in `PROGRESS.md` with the exact error, then move to the next independent task.
6. If `PROGRESS.md` does not exist, create it from the PHASES below as a checkbox list first, commit it, then stop that iteration.
7. When every task is ticked and every gate passes, create an empty file named `DONE` in the repo root and stop.

# GATES (a task is only done when these pass)

- `pnpm -r typecheck` and `pnpm -r lint` pass
- `pnpm -r test` passes (API: Vitest + Supertest against a separate `realestate_test` database; web: component tests for the main flows)
- API tasks: Prisma migration applies on an empty database; endpoints verified with real requests, including a failing case (wrong role -> 403, no token -> 401, bad input -> 400)
- Web/mobile tasks: app builds (`pnpm --filter web build`, `npx expo export`), and the main flow works against the running local API
- UI tasks: start the dev server, open it in a browser (Playwright), and confirm the page renders with no console errors. Report what you actually saw, not what you expect

# PHASES (turn into the checklist)

1. Scaffold monorepo, tooling, `.env.example`, `.gitignore` (excludes `.env`), README with run instructions
2. Database schema (Prisma): users, otp_codes, properties, property_images, shortlists, enquiries, site_visits, jobs, job_applications, login_events, consents. Migration + seed data (an admin user, 12 sample properties, 3 jobs)
3. API: auth (OTP, JWT access + refresh), roles, rate limiting (OTP: 3 per number per 10 min), helmet, CORS limited to known origins, Zod validation on every endpoint
4. API: properties, filters, shortlist, enquiries, site visits, jobs, applications (upload: size and type limits, stored outside the public folder)
5. API: admin endpoints, login_events logging, users-by-date, daily PDF (pdfkit) and CSV export, scheduled daily report job, AI assistant with the fixed query list
6. Web: public pages, login/OTP, listings, detail, shortlist, enquiry, site visit, careers
7. Web: admin portal (all admin features above)
8. Mobile: login, listings, detail, shortlist, enquiry, maps, using the same API and `packages/shared`
9. Security pass: no secrets in git, role checks verified by tests, dependency audit, upload limits
10. Deployment files (see below), then a full end-to-end test on a clean database

# DEPLOYMENT RULES

Prepare, do not blindly execute:
- Create `deploy/` with: `nginx.conf` (from SKILL.md), `ecosystem.config.js` (PM2), `deploy.sh` (build, upload, migrate, `pm2 reload`), `backup.sh` (nightly `pg_dump` copied off-server), `server-setup.md` (firewall, SSH keys only, fail2ban, certbot)
- Deploy to the STAGING subdomain first. Only if `deploy/.deploy-target` exists and contains the SSH host, run the deploy over SSH using the key at the path given there. If that file does not exist, STOP at "deployment files ready" and write the exact commands for the human to run
- Never deploy to production. Production is a human decision
- After a staging deploy: run a smoke test (home page 200, API health 200, login flow works) and write the results to `deploy/SMOKE-RESULT.md`

# HARD LIMITS

- Never commit secrets: `.env`, keys, tokens, passwords, `.pem` files
- Never print secrets into logs or `PROGRESS.md`
- Never run destructive commands outside this repository folder (`rm -rf`, `DROP DATABASE`) except on the local `realestate_test` database
- Never use root on the VPS; use the deploy user and key from `deploy/.deploy-target`
- Never disable tests, loosen type checks, or hardcode expected outputs to turn a gate green
- Never claim something works unless you ran it in this iteration and saw it work. If you could not run it, say so in `PROGRESS.md`
- Do not invent credentials, API keys or phone numbers. Use the mock providers
- Do not change the stack, and do not add services that cost money

# FINAL OUTPUT (when DONE is created)

Update `README.md` with: how to run locally, environment variables, how to run tests, how to deploy, and a list of what still needs human action (real SMS provider, Meta WhatsApp verification, Google Maps key, Play Store account, domain/DNS, privacy policy text).