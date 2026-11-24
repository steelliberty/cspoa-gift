#!/usr/bin/env bash
#
# CSPOA Contributions — first-run setup.
#
#   sudo bash setup.sh            # auto: Docker if available, else Node
#   sudo bash setup.sh docker     # force Docker
#   sudo bash setup.sh native     # force Node/npm
#
# Safe to re-run: an existing .env is never overwritten.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

mode="${1:-auto}"

say()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\n\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mxx  %s\033[0m\n' "$*" >&2; exit 1; }

case "$mode" in
  auto|docker|native) ;;
  -h|--help|help)
    sed -n '2,12p' "$0"
    exit 0
    ;;
  *)
    die "Unknown mode '$mode'. Use auto, docker, or native."
    ;;
esac

# ---------------------------------------------------------------------------
# 1. .env — create once, generate secrets, never overwrite
# ---------------------------------------------------------------------------
if [ ! -f .env ]; then
  cp .env.example .env

  if command -v openssl >/dev/null 2>&1; then
    session_secret="$(openssl rand -base64 48 | tr -d '\n')"
    cron_secret="$(openssl rand -hex 32)"
    sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=${session_secret}|" .env
    sed -i "s|^CRON_SECRET=.*|CRON_SECRET=${cron_secret}|" .env
    say "Created .env with generated SESSION_SECRET and CRON_SECRET."
  else
    warn "openssl not found. Edit SESSION_SECRET and CRON_SECRET in .env manually."
  fi

  if [ -t 0 ]; then
    read -r -p "Admin email for /admin (leave blank to set later): " admin_email || true
    if [ -n "${admin_email:-}" ]; then
      sed -i "s|^ADMIN_EMAILS=.*|ADMIN_EMAILS=${admin_email}|" .env
    fi
  fi
else
  say ".env already exists; leaving it untouched."
fi

chmod 600 .env 2>/dev/null || true
mkdir -p data
chmod +x deploy/monthly-report.sh 2>/dev/null || true

# ---------------------------------------------------------------------------
# 2. Pick a runtime
# ---------------------------------------------------------------------------
if [ "$mode" = "auto" ]; then
  if command -v docker >/dev/null 2>&1; then
    if docker info >/dev/null 2>&1; then
      mode=docker
    else
      warn "Docker is installed, but this user cannot reach the Docker daemon."
      warn "Run 'sudo bash setup.sh docker' (or add this user to the docker group)."
      mode=native
    fi
  else
    mode=native
  fi
fi

# ---------------------------------------------------------------------------
# 3a. Docker
# ---------------------------------------------------------------------------
if [ "$mode" = "docker" ]; then
  command -v docker >/dev/null 2>&1 || die "Docker is not installed."
  docker info >/dev/null 2>&1 || die "Cannot talk to the Docker daemon. Run as root or add this user to the docker group."

  say "Building and starting the container (this can take several minutes)..."
  docker compose up -d --build

  say "Waiting for the health check..."
  healthy=0
  for _ in $(seq 1 90); do
    if curl -fsS --max-time 3 http://127.0.0.1:3888/api/health >/dev/null 2>&1; then
      healthy=1
      break
    fi
    sleep 2
  done

  if [ "$healthy" = "1" ]; then
    say "App is healthy at http://127.0.0.1:3888"
  else
    warn "Health check did not pass yet. Inspect logs with: docker compose logs -f app"
  fi

  docker compose ps || true

  cat <<'EOF'

Next steps:
  1. Edit .env:
       APP_URL          temporary tunnel/SSH URL now; https://give.cspoa.org later
       ADMIN_EMAILS     your email (if you did not enter it above)
       STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET / PAYMENTS_MOCK=0
       SMTP_* / EMAIL_FROM
  2. Apply changed env:  docker compose up -d
  3. Test:               curl http://127.0.0.1:3888/api/health
  4. For DNS-free remote testing, see INSTALL.md ("Test without DNS").
  5. When DNS is ready, install deploy/nginx-give.conf and a TLS certificate.

EOF
  exit 0
fi

# ---------------------------------------------------------------------------
# 3b. Native Node
# ---------------------------------------------------------------------------
command -v node >/dev/null 2>&1 || {
  cat >&2 <<'EOF'

Node.js was not found.

Choose one runtime:

A. Docker (recommended; no Node.js needed on the host)
   Install Docker Engine + the Compose plugin, then:
     sudo bash setup.sh docker

B. Node.js 22.9+
   Install Node 22 and the native build tools, then:
     sudo apt-get install -y python3 make g++
     bash setup.sh native

   On Debian/Ubuntu, NodeSource is one option:
     curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
     sudo apt-get install -y nodejs python3 make g++

EOF
  exit 1
}
command -v npm >/dev/null 2>&1 || die "npm is required."

node_major="$(node -p "process.versions.node.split('.')[0]")"
node_minor="$(node -p "process.versions.node.split('.')[1]")"
if [ "$node_major" -lt 22 ] || { [ "$node_major" -eq 22 ] && [ "$node_minor" -lt 9 ]; }; then
  die "Node >= 22.9 is required. Found $(node --version)."
fi

if ! command -v python3 >/dev/null 2>&1 || ! command -v make >/dev/null 2>&1 || ! command -v g++ >/dev/null 2>&1; then
  warn "Native build tools may be missing. better-sqlite3 needs python3, make, and g++."
  warn "Install them (e.g. apt install python3 make g++) or use Docker instead."
fi

say "Installing dependencies..."
npm ci

say "Applying database migrations..."
npm run db:migrate

say "Seeding default types and settings..."
npm run db:seed

say "Building for production..."
npm run build

cat <<'EOF'

Build complete.

Start it:
  npm start

Or install the systemd unit (edit User/WorkingDirectory first):
  sudo cp deploy/cspoa-give.service /etc/systemd/system/
  sudo systemctl daemon-reload
  sudo systemctl enable --now cspoa-give

Then edit .env (APP_URL, ADMIN_EMAILS, Stripe, SMTP) and restart.

EOF
