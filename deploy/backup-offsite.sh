#!/usr/bin/env bash
# Nightly production database backup to the contentflux host over restic/SFTP.
#
# One-time setup on the app server (as root):
#   apt-get install -y restic
#   ssh-keygen -t ed25519 -N "" -f /root/.ssh/cspoa-backup -C cspoa-backup-server
#   cat /root/.ssh/cspoa-backup.pub
#   # add the public key to the cspoa-backup user on mail.contentflux.io
#   openssl rand -base64 48 > /etc/cspoa-restic.pass
#   chmod 600 /etc/cspoa-restic.pass
#   RESTIC_REPOSITORY='sftp:cspoa-backup@mail.contentflux.io:/srv/backups/cspoa-give' \
#   RESTIC_PASSWORD_FILE=/etc/cspoa-restic.pass restic init
#
# Then schedule this script from /etc/cron.d/cspoa-backup.
set -euo pipefail

: "${RESTIC_REPOSITORY:=sftp:cspoa-backup@mail.contentflux.io:/srv/backups/cspoa-give}"
: "${RESTIC_PASSWORD_FILE:=/etc/cspoa-restic.pass}"

DB="/opt/cspoa-give/data/cspoa.db"
DIR="/var/backups/cspoa-give"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

command -v restic >/dev/null 2>&1 || {
  echo "restic is not installed. Install it first." >&2
  exit 1
}
[ -f "$RESTIC_PASSWORD_FILE" ] || {
  echo "Missing restic password file: $RESTIC_PASSWORD_FILE" >&2
  exit 1
}

install -d -m 700 "$DIR"
sqlite3 "$DB" ".backup '$DIR/cspoa-$STAMP.db'"

restic -r "$RESTIC_REPOSITORY" --password-file "$RESTIC_PASSWORD_FILE" \
  backup "$DIR/cspoa-$STAMP.db" --tag cspoa-db

restic -r "$RESTIC_REPOSITORY" --password-file "$RESTIC_PASSWORD_FILE" \
  forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune

find "$DIR" -type f -mtime +2 -delete
echo "Offsite backup complete: $DIR/cspoa-$STAMP.db"
