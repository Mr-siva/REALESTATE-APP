# Server setup — Hostinger VPS (Ubuntu 24.04 LTS)

One-time preparation of a **staging** server. Production is set up the same way, but only on a human's decision.
Replace `example.com` / `api.example.com` with the real hostnames (staging: `staging.example.com` / `api-staging.example.com`).

## 0. DNS (in the client's name)

Create A records pointing to the VPS IP: `staging`, `api-staging` (and later `@`, `www`, `api` for production). Wait until `dig +short api-staging.example.com` returns the IP.

## 1. Deploy user + SSH keys only

```bash
# as root, first login only
adduser --disabled-password --gecos "" deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh && chmod 700 /home/deploy/.ssh
# paste the PUBLIC key of the deploy key pair (generated on your PC: ssh-keygen -t ed25519 -f ~/.ssh/srinivasa_deploy)
nano /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys && chown -R deploy:deploy /home/deploy/.ssh
passwd deploy            # set a sudo password (used for sudo only, not for SSH)
```

Disable password and root SSH logins — **test `ssh -i ~/.ssh/srinivasa_deploy deploy@IP` in a second terminal first**:

```bash
sudo sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/; s/^#\?PermitRootLogin.*/PermitRootLogin no/; s/^#\?KbdInteractiveAuthentication.*/KbdInteractiveAuthentication no/' /etc/ssh/sshd_config
sudo systemctl restart ssh
```

From here on, work as `deploy` (never root).

## 2. Firewall, fail2ban, automatic security updates

```bash
sudo apt update && sudo apt -y upgrade
sudo apt install -y ufw fail2ban unattended-upgrades
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo systemctl enable --now fail2ban
sudo dpkg-reconfigure -plow unattended-upgrades     # choose "Yes"
```

PostgreSQL (5432) and the API (4000) are **not** opened — they listen on localhost only.

## 3. Node.js 22 LTS + PM2

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
node -v && pm2 -v
```

## 4. PostgreSQL (localhost only)

```bash
sudo apt install -y postgresql
sudo -u postgres psql -c "CREATE USER srinivasa WITH PASSWORD '<generate-a-long-random-password>';"
sudo -u postgres psql -c "CREATE DATABASE srinivasa OWNER srinivasa;"
# confirm it only listens locally (default): listen_addresses = 'localhost'
sudo grep -E "^#?listen_addresses" /etc/postgresql/*/main/postgresql.conf
```

## 5. Folders and the API environment file

```bash
mkdir -p /home/deploy/srinivasa/{releases,shared/logs,shared/storage,shared/backups}
sudo mkdir -p /var/www/srinivasa-web && sudo chown deploy:deploy /var/www/srinivasa-web
nano /home/deploy/srinivasa/shared/api.env
chmod 600 /home/deploy/srinivasa/shared/api.env
```

`api.env` (values are examples — generate real secrets with `openssl rand -hex 48`):

```
NODE_ENV=production
PORT=4000
CORS_ORIGINS=https://staging.example.com
PUBLIC_API_URL=https://api-staging.example.com
DATABASE_URL=postgresql://srinivasa:<password-url-encoded>@localhost:5432/srinivasa
JWT_ACCESS_SECRET=<openssl rand -hex 48>
JWT_REFRESH_SECRET=<a different openssl rand -hex 48>
UPLOAD_DIR=/home/deploy/srinivasa/shared/storage
OTP_PROVIDER=console
WHATSAPP_PROVIDER=mock
LLM_PROVIDER=mock
DAILY_REPORT_CRON=0 21 * * *
DAILY_REPORT_TZ=Asia/Kolkata
```

`OTP_PROVIDER=console` is acceptable on **staging only** (codes appear in `~/srinivasa/shared/logs/api.out.log`). Production needs a real SMS/email provider first.

## 6. Nginx + HTTPS (Certbot)

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
# copy deploy/nginx.conf from the repo, then edit the hostnames
sudo nano /etc/nginx/sites-available/srinivasa
sudo ln -s /etc/nginx/sites-available/srinivasa /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d staging.example.com -d api-staging.example.com --redirect
sudo certbot renew --dry-run
```

## 7. First deploy (from your PC)

```bash
cp deploy/.deploy-target.example deploy/.deploy-target     # fill in HOST, SSH_KEY, staging domains
./deploy/deploy.sh                                          # builds, uploads, migrates, starts PM2, runs smoke test
```

Then on the server, once:

```bash
pm2 startup        # run the sudo command it prints, so the API starts after reboots
pm2 save
```

Create the first admin (there is no public admin sign-up): on the server

```bash
sudo -u postgres psql srinivasa -c "INSERT INTO users (id, name, email, role, \"whatsappConsent\", \"createdAt\", \"updatedAt\") VALUES ('admin1', 'Srinivasa Admin', 'admin@yourcompany.in', 'ADMIN', false, now(), now());"
```

(Do **not** run the development seed on staging/production — it creates demo data.)

## 8. Nightly backups

```bash
cp deploy/backup.sh /home/deploy/srinivasa/shared/backup.sh && chmod 700 /home/deploy/srinivasa/shared/backup.sh
echo 'BACKUP_REMOTE=backup@backup-host.example.com:/backups/srinivasa' > /home/deploy/srinivasa/shared/backup.env
crontab -e      # add:  30 2 * * * /home/deploy/srinivasa/shared/backup.sh >> /home/deploy/srinivasa/shared/logs/backup.log 2>&1
```

Test a restore into a scratch database at least once.

## Daily operations

| Task | Command |
|---|---|
| API status / logs | `pm2 status` · `pm2 logs srinivasa-api` |
| Reload after config change | `pm2 reload srinivasa-api --update-env` |
| Nginx test + reload | `sudo nginx -t && sudo systemctl reload nginx` |
| Certificates | `sudo certbot certificates` |
| Firewall | `sudo ufw status verbose` |
| Banned IPs | `sudo fail2ban-client status sshd` |
| Roll back | `ln -sfn ~/srinivasa/releases/<previous> ~/srinivasa/current && pm2 reload srinivasa-api` |
