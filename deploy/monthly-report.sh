#!/usr/bin/env bash
# Emails the previous month's contribution activity to the configured owners.
# Intended for cron on the 1st of each month.
#
#   chmod +x deploy/monthly-report.sh
#   crontab -e
#   15 6 1 * * cd /opt/cspoa-give && set -a && . ./.env && set +a && ./deploy/monthly-report.sh >> /var/log/cspoa-monthly.log 2>&1
set -euo pipefail

: "${APP_URL:?APP_URL is required}"
: "${CRON_SECRET:?CRON_SECRET is required}"

curl -fsS -X POST "${APP_URL%/}/api/cron/monthly" \
  -H "Authorization: Bearer ${CRON_SECRET}" \
  -H "Content-Type: application/json"
echo
