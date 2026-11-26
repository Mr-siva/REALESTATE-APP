# Srinivasa Properties — Web & Mobile Platform Spec

## 1. Brand & Design System Identity
- **Brand:** Srinivasa Properties (luxury real estate & monograph architecture)
- **Market:** Mumbai, India (BKC, Worli, Marine Drive, Juhu, Alibaug)
- **Audience:** UHNWIs, institutional family offices, sovereign wealth funds, luxury homebuyers
- **Design system:** Architectural Elegance
- **Colors:**
  - Deep Sovereign Navy `#0F2A44` / `#0A1C2E`
  - Architectural Gold / Ochre `#C9A24D` / `#D4AF37`
  - Light surfaces `#F7F9FF`, `#EDF4FF`, `#FFFFFF`
  - Trust accents: Emerald `#10B981`; WhatsApp `#25D366` (also MahaRERA verified status)
- **Typography:** editorial serif for display (Playfair Display / Outfit); clean geometric sans for UI/tables with tabular numerals
- **Signifiers:** prominent MahaRERA label on every card & screen (Reg No: PRM/KA/RERA/...); high-density admin telemetry; floating advisory concierge / WhatsApp triggers

## 2. Screen Architecture

### A. Public Desktop Website
**Home Page**
- Sticky nav: wordmark, Home, About, Properties, Careers, Contact, Login/Sign-Up CTA
- Hero: "Find Your Dream Property with Srinivasa Properties" + search filter (Location, Property Type, Budget)
- Trust strip: 15+ Years Legacy, 2,000+ Families, 50+ Projects, 100% RERA Registered
- Curated property grid (Srinivasa Seaface, Juhu Pavilion, Pali Crest, One BKC, etc.) with ₹ Cr price brackets and carpet areas
- Founder statement & heritage (Chairman Vikramaditya Mehta)
- 4 value pillars: Legal Transparency, Prime Locations, On-Time Delivery, Easy Financing
- Testimonial slider, interactive BKC HQ map, private inquiry form

**Careers Page**
- Hero: "Build Your Career With Us"
- Culture & values: 18+ Years Legacy, 94% Retention, 12 Landmark Developments
- Open roles filterable by department (Architecture & Design, Project Management, Advisory & Sales)
- Role spec + application form (Full Name, Email, Phone, Resume/Portfolio upload, Cover Note)

**Client Login / Sign-Up**
- Split layout: architectural imagery + brand metrics left; white auth card right
- Tabs: Phone OTP, Email, Sign-Up

### B. Client Mobile Experience
**Home Showcase**
- Header with Srinivasa emblem, search, patron avatar
- Curated enclaves slider (photography, possession countdowns, quick dossiers)
- Sunlight & Vista Simulator
- Bottom nav: Home, Developments, Projects, Legacy, Portal

**Properties & Developments Catalog**
- Metrics: 18+ Properties, 4 Cities, 100% RERA Verified
- Filter chips: All Status, Ready Possession, New Launch, Penthouse Suites
- Vertical cards: price (₹ Cr), config (BHK, sq.ft), amenity badges, dossier download CTA

**Flagship Property Detail**
- 360° virtual tour & walkthrough video
- MahaRERA escrow & legal title certification badge
- Metrics grid: 180° Sea Panorama, 12.5 ft Glass Heights, Private Sky Decks, LEED Platinum
- Interactive floor plans & spatial flow schematic
- Amenities; neighborhood transit distances (Airport, BKC, Marina)
- Sticky footer: Schedule Private Site Visit + WhatsApp concierge

**Client Portal / Inquiries**
- Welcome header with tier badge (Srinivasa Privé • Black Tier)
- Private Wealth Advisory card (Senior VP, call + WhatsApp)
- Saved properties, scheduled site visits (chauffeur confirmation status), dossier downloads

**About & Legacy**
- Heritage timeline: 32+ Years, 28 Landmark Projects, 14.2M sq.ft built
- Chairman message, corporate monograph PDF download

### C. Mobile Authentication & Security Sub-Flow
1. **Login / Sign Up** — segmented control Phone OTP / Email / Sign Up; 6-digit input, countdown timer, fallbacks
2. **Forgot Password – Request Code** — mobile/email input, instant OTP dispatch advisory
3. **OTP Verification** — step 2 of 3, masked input, SMS auto-detect, fraud warning
4. **Reset Password** — step 3 of 3, entropy meter, security checklist, revoke-active-sessions toggle
5. **Password Reset Success** — verified card with timestamp, IP audit, link to Client Portal

### D. Enterprise Admin Portal
**Admin Login** — centered terminal, 2FA TOTP cells, hardware token support, ISO 27001 / MahaRERA node verification

**Dashboard**
- Navy left sidebar: Dashboard, Properties, Leads & Enquiries, Users & Patrons, Careers, AI Assistant
- 6 KPIs: Patrons Logged In (142), New Sign-ups (28), Total Assets (54), Active Enquiries (86), Site Visits (34), Open Roles (8)
- Charts: daily login line (30-day), property inquiry velocity bar, acquisition channel donut
- Timestamped activity audit stream

**Properties Management**
- Filters: Asset Type, Location, Status
- Table: thumbnail, carpet area, price bracket, MahaRERA ID
- "+ Add New Property" multi-step drawer/modal

**Users Management**
- Date filter (default 23 Nov 2026) + quick ranges
- Telemetry bar: 142 logged in (94 OTP, 48 Email SSO, 32 Tier-1 HNIs)
- Patron registry: contact, metro city, investment segment; automated 9 PM daily PDF/CSV executive dispatch

**Leads & Enquiries**
- 5-stage Kanban: New Enquiries, Contacted & Vetted, Site Visit Booked, Negotiation, Closed & Booked
- Inspection drawer: 98/100 intent score, assigned Senior VP, chauffeured fleet dispatch (Maybach S-680 / Range Rover)

**Careers Management**
- Requisitions across studios (Mumbai, Bengaluru)
- Applicant dossiers: experience, RIBA/COA verification, portfolio download, interview scheduler

**AI Assistant (Executive Intelligence)**
- Conversational console; suggested prompts ("How many users logged in today?", "Top 5 most viewed properties this week", "Pending site visits")
- Multi-modal output: inline tables, hourly surge charts, live telemetry side inspector

## 3. Next-Step Prompts
- **Backend:** PostgreSQL schema (Prisma/SQL) + REST/GraphQL API for properties, patron auth, chauffeured site visits, leads pipeline
- **Frontend:** Next.js + Tailwind components using the design tokens (Admin Dashboard, Flagship Property Detail)
- **AI:** system prompt + function-calling tools for daily logins, top properties, chauffeured visits
