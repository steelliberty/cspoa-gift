#!/usr/bin/env bash
# Apply origin hardening to the gift.cspoa.org vhost only.
# Run as root from the repo root:
#   sudo bash deploy/apply-nginx-hardening.sh
#
# It backs up the current vhost, installs rate limits + token-log redaction,
# tests nginx, and reloads. If nginx -t fails, the previous vhost is restored.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root." >&2
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
VHOST="/etc/nginx/sites-available/gift.cspoa.org"
BACKUP="/root/gift.cspoa.org.vhost.${STAMP}.bak"

echo "Backing up $VHOST to $BACKUP"
cp "$VHOST" "$BACKUP"

install -m 644 "$ROOT/deploy/nginx-hardening.conf" /etc/nginx/conf.d/cspoa-limits.conf
install -d -m 755 /etc/nginx/snippets
install -m 644 "$ROOT/deploy/nginx-proxy.conf" /etc/nginx/snippets/cspoa-proxy.conf
install -m 644 "$ROOT/deploy/nginx-gift-hardened.conf" "$VHOST"

if ! nginx -t; then
  echo "nginx -t failed; restoring the previous vhost." >&2
  cp "$BACKUP" "$VHOST"
  nginx -t || true
  exit 1
fi

systemctl reload nginx
echo "nginx reloaded with gift-only rate limits and token-log redaction."

if command -v fail2ban-client >/dev/null 2>&1; then
  install -m 644 "$ROOT/deploy/fail2ban-filter-cspoa-gift.conf" /etc/fail2ban/filter.d/cspoa-gift.conf
  install -m 644 "$ROOT/deploy/fail2ban-cspoa-gift.conf" /etc/fail2ban/jail.d/cspoa-gift.local
  if fail2ban-client -t; then
    systemctl reload fail2ban
    echo "fail2ban reloaded with the cspoa-gift jail."
  else
    echo "fail2ban config test failed; jail not reloaded." >&2
  fi
else
  echo "fail2ban-client not found; skipping jail."
fi

echo "Done. Verify: curl -s https://gift.cspoa.org/api/health; curl -I https://gift.cspoa.org/"
