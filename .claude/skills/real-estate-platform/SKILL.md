---
name: real-estate-platform
description: Tech stack, architecture and launch checklist for the real estate client's website + Android app (React.js, React Native, Node.js, PostgreSQL on a Hostinger VPS). Use for any design, build, deploy or infra question on this project.
---

# Real Estate Platform – Stack & Architecture

## Mind map

```mermaid
mindmap
  root((Real Estate Platform))
    Frontends
      Website
        React.js + TypeScript
        Option: Next.js for SEO
        Served as static files by Nginx
      Android app
        React Native + Expo + TypeScript
        Built with EAS Build (.aab)
        Published on Google Play
        Runs on user's phone, NOT on Hostinger
      Shared package
        TypeScript types
        API client
        Zod validation
    Backend
      Node.js + TypeScript
      Express or NestJS
      One API for web + app
      JWT auth (access + refresh tokens)
      Prisma ORM + migrations
      Kept alive by PM2
    Database
      PostgreSQL
      Localhost only, never public
      Nightly pg_dump backup off-server
    Hosting – Hostinger VPS
      Ubuntu 24.04 LTS
      Nginx
        Reverse proxy
        yourdomain.com -> React files
        api.yourdomain.com -> Node :3000
      Certbot
        Free SSL from Let's Encrypt
        Auto-renews every 90 days
      PM2
        Runs Node in background
        Auto-restart on crash
        Auto-start after reboot
        Logs + zero-downtime reload
      Security
        SSH keys only
        UFW firewall 22/80/443
        fail2ban
        unattended-upgrades
    Integrations
      Google Maps
      WhatsApp Business API
      SMS/Email OTP
      Daily users PDF (pdfkit + cron)
      AI admin bot (fixed safe queries)
    Launch checklist
      Play org account in client name
      Privacy policy + Data Safety + account deletion
      DLT registration for SMS OTP
      Meta business verification for WhatsApp
      Domain + DNS in client name
      Contract + maintenance fee
```

## Same map as a plain tree (if Mermaid doesn't render)

```
Real Estate Platform
├── Frontends
│   ├── Website ............ React.js + TypeScript (Next.js if SEO matters)
│   ├── Android app ........ React Native + Expo + TypeScript → Google Play
│   └── Shared package ..... types, API client, Zod validation
├── Backend
│   └── Node.js + TypeScript (Express/NestJS), JWT auth, Prisma, run by PM2
├── Database
│   └── PostgreSQL (localhost only, nightly off-server backup)
├── Hostinger VPS (Ubuntu 24.04)
│   ├── Nginx ............. routing (website files / API)
│   ├── Certbot ........... free SSL certificates + auto-renewal
│   ├── PM2 ............... keeps Node API alive, restarts, logs
│   └── Security .......... SSH keys, UFW, fail2ban, auto updates
├── Integrations
│   └── Google Maps, WhatsApp API, OTP, daily PDF, AI admin bot
└── Launch checklist
    └── Play account, privacy policy, DLT, Meta verification, domain, contract
```

## Request flow

```
Web browser ──► React website ─┐
                               ├──► Nginx + Certbot SSL ──► Node.js API (PM2) ──► PostgreSQL
Android phone ─► RN app ───────┘        [all on Hostinger VPS]
```

## PM2 – what and why

PM2 = process manager for Node.js. Like a shop manager who restarts a worker who collapses and makes sure they're back at the counter when the shop reopens.

| Without PM2 | With PM2 |
|---|---|
| API stops when SSH closes | Runs in background |
| Crash = downtime | Auto-restart in seconds |
| Reboot = API stays down | `pm2 startup` + `pm2 save` bring it back |
| Errors hard to find | `pm2 logs` |
| Deploy = downtime | `pm2 reload` |

```bash
npm install -g pm2
pm2 start dist/server.js --name realestate-api
pm2 startup          # run the command it prints
pm2 save
pm2 logs realestate-api
pm2 reload realestate-api   # after each deploy
```

Only the Node API needs PM2. Nginx and PostgreSQL run as Ubuntu system services.

## Nginx – what and why

Nginx is the reception desk of the server: every visitor enters through it, and it sends them to the right place.

- `yourdomain.com` → serves the React website files
- `api.yourdomain.com` → forwards to the Node.js API on `localhost:3000`
- Node and PostgreSQL stay hidden from the internet

Nginx cannot get SSL certificates by itself, so **Certbot** fetches free Let's Encrypt certificates, adds HTTPS to the Nginx config, and renews them automatically (certificates expire every 90 days).

### 1. Install

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
sudo ufw allow 'Nginx Full'
```

### 2. Config file: `/etc/nginx/sites-available/realestate`

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    root /var/www/realestate-web;
    index index.html;

    client_max_body_size 10M;

    location / {
        try_files $uri /index.html;
    }
}

server {
    listen 80;
    server_name api.yourdomain.com;

    client_max_body_size 10M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

`client_max_body_size 10M` allows property image and resume uploads (Nginx default is only 1 MB).

### 3. Enable the site

```bash
sudo ln -s /etc/nginx/sites-available/realestate /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t                 # test config — always run before reload
sudo systemctl reload nginx
```

### 4. Add HTTPS with Certbot

DNS A records for `yourdomain.com`, `www` and `api` must point to the VPS IP first.

```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com -d api.yourdomain.com
sudo certbot renew --dry-run  # confirms auto-renewal works
```

Certbot edits the config to add port 443 + HTTP→HTTPS redirect, and installs a timer that renews certificates automatically.

### Daily commands

| Task | Command |
|---|---|
| Test config | `sudo nginx -t` |
| Apply changes | `sudo systemctl reload nginx` |
| Status | `sudo systemctl status nginx` |
| Error log | `sudo tail -f /var/log/nginx/error.log` |
| Check certificates | `sudo certbot certificates` |

## Build order

1. Paperwork first (domain, Play org account, Meta/WhatsApp, SMS DLT)
2. Database schema + API (auth, properties, users)
3. Website (public → login → listings → admin)
4. Daily PDF, Google Maps, WhatsApp
5. Android app (reuses the API)
6. AI admin bot last
