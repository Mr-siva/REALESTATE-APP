#!/usr/bin/env bash
# Nightly PostgreSQL backup with an off-server copy. Runs ON THE VPS as the deploy user.
#
# Install (as deploy user):
#   cp deploy/backup.sh /home/deploy/srinivasa/shared/backup.sh && chmod 700 /home/deploy/srinivasa/shared/backup.sh
#   crontab -e   →   30 2 * * * /home/deploy/srinivasa/shared/backup.sh >> /home/deploy/srinivasa/shared/logs/backup.log 2>&1
#
# Off-server copy: set BACKUP_REMOTE in /home/deploy/srinivasa/shared/backup.env, e.g.
#   BACKUP_REMOTE=backup@backup-host.example.com:/backups/srinivasa   (scp, key-based)
# or an rclone remote:  BACKUP_RCLONE=b2:srinivasa-backups
set -euo pipefail

BASE=/home/deploy/srinivasa/shared
DIR="$BASE/backups"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$DIR"
# shellcheck disable=SC1091
[[ -f "$BASE/backup.env" ]] && . "$BASE/backup.env"
# DATABASE_URL comes from the API env file
# shellcheck disable=SC1091
set -a; . "$BASE/api.env"; set +a

STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$DIR/srinivasa-$STAMP.dump"

# Custom format: compressed, restorable with pg_restore
pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" --file="$FILE"
chmod 600 "$FILE"
echo "$(date -u) backup written: $FILE ($(du -h "$FILE" | cut -f1))"

# Uploaded resumes and property photos live on disk, not in the DB — archive them too
tar -czf "$DIR/uploads-$STAMP.tgz" -C "$BASE" storage 2>/dev/null || true

if [[ -n "${BACKUP_REMOTE:-}" ]]; then
  scp -q "$FILE" "$DIR/uploads-$STAMP.tgz" "$BACKUP_REMOTE/"
  echo "$(date -u) copied off-server to $BACKUP_REMOTE"
elif [[ -n "${BACKUP_RCLONE:-}" ]]; then
  rclone copy "$FILE" "$BACKUP_RCLONE"
  rclone copy "$DIR/uploads-$STAMP.tgz" "$BACKUP_RCLONE"
  echo "$(date -u) copied off-server to $BACKUP_RCLONE"
else
  echo "$(date -u) WARNING: no BACKUP_REMOTE/BACKUP_RCLONE set — backup is only on this server" >&2
fi

find "$DIR" -type f -mtime +"$KEEP_DAYS" -delete

# Restore (manual, deliberate):
#   pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" srinivasa-YYYYMMDD-HHMMSS.dump
