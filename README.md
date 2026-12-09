# CSPOA Contributions

A standalone contributor portal for **gift.cspoa.org**. It handles contributor
accounts, one-time contributions by card or ACH, receipts (PDF + copyable text),
a bank-style contribution history with CSV export, an admin area, and a monthly
activity email to the office.

It is intentionally **not** a WordPress plugin. WordPress stays the marketing
site; this app runs as a separate container behind nginx on the same VPS, with
its own SQLite database, auth, and Stripe integration.

> **Status — v1 scope.** One-time contributions, accounts, receipts, history,
> CSV, admin, and the monthly report are implemented and tested end-to-end in
> mock mode. Recurring subscriptions are modeled in the schema and the Stripe
> Billing Portal link is live, but creating recurring contributions and
> recording renewals is the next milestone. See [Next steps](#next-steps).

---

## Quick start (local)

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:3888>. With the included `.env.local`:

- Payments are simulated (`PAYMENTS_MOCK=1`); no card or bank details are collected.
- `ADMIN_EMAILS=admin@example.com` — change this to your email.
- No SMTP is configured, so magic-link emails are logged to the terminal **and**
  the login page shows the sign-in link directly.

Useful commands:

```bash
npm run db:generate   # generate a migration after editing src/db/schema.ts
npm run db:migrate    # apply migrations
npm run db:seed       # idempotent defaults (types + settings)
npm run db:studio     # Drizzle Studio
npm run build         # production build
npm start             # production server
```

`next dev` uses `.next-dev` and production builds use `.next`, so running
`npm run build` will not corrupt a dev server that is already running.

---

## Theme

The header has a light/dark switch. It follows the operating system preference
on a first visit, then stores the explicit choice in `localStorage`. The theme is
applied by a small inline script in the root layout before first paint, so there
is no flash of the wrong theme. Both the landing page and the contribution form
are styled for both modes.

---

## How the flow works

1. An admin creates an invitation at `/admin/invitations`. The link is bound to
   one email, single-use, and expires (3 days by default).
2. The recipient opens `/signup`, confirms the locked invited email, and
   completes their profile.
3. The app emails a verification link. After verification the account is active
   and signed in. Admin accounts must then enroll TOTP at `/admin/security`.
4. A signed-in, active contributor opens `/contribute`; their profile is
   prefilled and the email is locked.
5. `POST /api/checkout` requires the session, validates with Zod, creates a
   `pending` contribution, and asks the payment provider for a checkout session.
6. The browser is sent to Stripe Checkout (card or ACH).
7. Stripe redirects back to `/api/checkout/complete`, which verifies the session
   server-side, finalizes the contribution idempotently, signs the contributor
   in, and redirects to `/contribute/success`.
8. The Stripe webhook (`/api/webhooks/stripe`) is the durable source of updates:
   ACH settlement, failures, expirations, and refunds.
9. On the first successful finalize, a receipt is emailed to the contributor and
   to the configured office recipients, with a PDF attached.
10. `/account` shows the statement, profile, CSV export, and the Stripe Billing
    Portal link.

There is **no guest checkout**: `/contribute` and `/api/checkout` require a
signed-in, active, invited account.

The **description and type name are snapshotted onto each contribution**. Editing
the page or a type later never rewrites history.

---

## Environment

Copy `.env.example` to `.env` (or `.env.local` for development) and set:

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Public base URL, e.g. `https://gift.cspoa.org`. Used in emails and redirects. |
| `DATABASE_URL` | SQLite path. Docker: `/app/data/cspoa.db`. |
| `SESSION_SECRET` | 32+ random chars. `openssl rand -base64 48`. |
| `ADMIN_EMAILS` | Comma-separated bootstrap admins for `/admin`. |
| `MASTER_ADMIN_EMAIL` | Master admin who can add/remove admins. Defaults to the first `ADMIN_EMAILS` entry. |
| `SENDGRID_API_KEY` | Preferred email transport (Mail Send-only key, HTTPS API). |
| `STRIPE_SECRET_KEY` | Stripe secret key. Empty → mock mode. |
| `STRIPE_WEBHOOK_SECRET` | From the webhook endpoint (`whsec_…`). |
| `PAYMENTS_MOCK` | `1` to force simulated payments. |
| `SMTP_URL` / `SMTP_*` | Mail transport. Without it, email is logged and not sent. |
| `EMAIL_FROM` | From address. |
| `CRON_SECRET` | Bearer token protecting `/api/cron/monthly`. |

---

## Stripe setup

1. Create the Stripe account and copy the **secret key** to `STRIPE_SECRET_KEY`.
2. **Enable ACH Direct Debit** in Dashboard → Settings → Payments → Payment
   methods. The app passes `allowed_payment_method_types` (`card`,
   `us_bank_account`); methods must be enabled on the account or Checkout will
   not offer them.
3. Add a webhook endpoint at `https://gift.cspoa.org/api/webhooks/stripe` with
   these events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`
4. Copy the signing secret to `STRIPE_WEBHOOK_SECRET`.
5. In Dashboard → Billing → **Customer portal**, enable payment-method updates,
   cancellation, and invoice history. The `/api/billing-portal` route creates a
   portal session for the contributor.

Local webhook testing:

```bash
stripe login
stripe listen --forward-to localhost:3888/api/webhooks/stripe
# put the printed whsec_… into STRIPE_WEBHOOK_SECRET
```

> **Note on the Stripe SDK.** This project uses Stripe SDK v23 / the current
> Checkout API, which replaced `payment_method_types` with
> `allowed_payment_method_types` (a filter over dynamically eligible methods).
> ACH must be enabled in the Dashboard for it to appear.

### ACH behavior

ACH is cheaper than cards but settles in several business days and can be
returned. Stripe shows the payment as unpaid at `checkout.session.completed`;
the app keeps the contribution `pending` until
`checkout.session.async_payment_succeeded` (or marks it failed). The success page
explains that the receipt follows once the payment clears.

---

## Email

Preferred: `SENDGRID_API_KEY` (Mail Send-only) via the SendGrid HTTPS API.
Fallback: `SMTP_URL` or the individual `SMTP_*` variables. Use a provider with
SPF/DKIM aligned to `cspoa.org` so receipts reach the inbox.

Without email configured, `sendEmail` logs the message and records it in
`email_log`, and the login page surfaces the magic link. This makes local
development and the first deployment testable before mail is configured.

The app owns sender configuration (SendGrid domain auth, From/Reply-To, app send
logs). CSPOA owns the domain's SPF/DKIM/DMARC policy and the DMARC report
mailbox/service. Start DMARC at `p=none`, and do not tighten it until every
legitimate sender is verified. See `INSTALL.md` for the full responsibility
split.

Recipients are admin-editable in **Admin → Settings**:

- **Receipt email recipients** — office/treasurer addresses that receive a copy
  of every receipt.
- **Monthly report recipients** — owner/bookkeeper addresses for the monthly CSV.

---

## Admin

Set `MASTER_ADMIN_EMAIL` (or let it default to the first `ADMIN_EMAILS` entry).
The first admin sign-in creates the bootstrap admin record and sends the admin to
`/admin/security` to enroll TOTP. Every later admin login requires both the email
link and the authenticator code.

`/admin` provides:

- Monthly and all-time totals, contributor count, pending ACH.
- **Invitations** — create, revoke, and resend one-time, email-bound signup links.
- **Admins** (master only) — invite or promote admins, remove admin access, reset
  another admin's TOTP.
- **Audit log** — admin, invitation, signup, and authentication events.
- **Contributions** — full list, CSV export, send the monthly report on demand.
- **Types** — add, activate, or deactivate the contribution-type dropdown.
- **Settings** — org names, page intro, default description, disclaimer,
  receipt recipients, monthly recipients, allow "Other…" type.
- **Security & 2FA** — TOTP status for the signed-in admin.

See `deploy/SECURITY-HARDENING.md` for first-login and invitation instructions.

---

## Monthly activity email

The report emails the **previous month's settled contributions** to the
`monthly_recipients`, with a CSV attachment. A manual send is available at
Admin → Contributions.

Schedule it on the VPS:

```bash
chmod +x deploy/monthly-report.sh

# /etc/cron.d/cspoa-monthly
15 6 1 * * root cd /opt/cspoa-give && set -a && . ./.env && set +a && ./deploy/monthly-report.sh >> /var/log/cspoa-monthly.log 2>&1
```

Or hit the endpoint directly:

```bash
curl -X POST https://gift.cspoa.org/api/cron/monthly \
  -H "Authorization: Bearer $CRON_SECRET"
```

Pass `?year=2026&month=11` to re-send a specific month.

---

## Deployment on the same VPS as WordPress

The WordPress box already runs nginx (WordOps). Do **not** run Caddy on the same
host; it would fight for ports 80/443. Run the Next.js app in Docker on
`127.0.0.1:3888` and let nginx terminate TLS.

### 1. DNS

In Cloudflare (recommended), add:

```
Type: A    Name: gift    Content: <VPS public IP>    Proxy: Proxied (orange cloud)
```

The apex/`www` stays on WordPress. `gift.cspoa.org` is still your domain; only
the DNS record points at the same server.

### 2. Environment

```bash
cd /opt/cspoa-give
cp .env.example .env
# edit .env:
#   APP_URL=https://gift.cspoa.org
#   DATABASE_URL=/app/data/cspoa.db
#   SESSION_SECRET=...
#   ADMIN_EMAILS=...
#   STRIPE_SECRET_KEY=...
#   STRIPE_WEBHOOK_SECRET=...
#   SMTP_URL=...
#   CRON_SECRET=...
```

### 3. Start the container

```bash
docker compose up -d --build
docker compose logs -f app
curl http://127.0.0.1:3888/api/health
```

The container applies migrations and seeds defaults on startup. Data lives in
`./data/cspoa.db` on the host.

### 4. nginx + TLS

Install the vhost as `/etc/nginx/sites-available/gift.cspoa.org` and symlink it
into `/etc/nginx/sites-enabled/`.

For the first certificate, keep an HTTP-only proxy block active (with
`location /.well-known/acme-challenge/ { root /var/www/html; }`). Then issue it
with acme.sh:

```bash
/opt/acme.sh/acme.sh --register-account -m you@cspoa.org --server letsencrypt
/opt/acme.sh/acme.sh --issue -d gift.cspoa.org --webroot /var/www/html --server letsencrypt
mkdir -p /etc/letsencrypt/live/gift.cspoa.org
/opt/acme.sh/acme.sh --install-cert -d gift.cspoa.org \
  --key-file       /etc/letsencrypt/live/gift.cspoa.org/key.pem \
  --fullchain-file /etc/letsencrypt/live/gift.cspoa.org/fullchain.pem \
  --reloadcmd      "systemctl reload nginx"
```

Then install the full `deploy/nginx-gift.conf` (HTTP redirect + 443 listener)
and reload:

```bash
nginx -t && systemctl reload nginx
```

A Cloudflare Origin Certificate also works; point `ssl_certificate` and
`ssl_certificate_key` at it and keep SSL mode **Full (strict)**.

### 5. Updates

```bash
cd /opt/cspoa-give
git pull
docker compose up -d --build
docker compose logs -f app
```

### 6. Backups

SQLite is a single file. Enable Litestream for continuous offsite replication:

1. Create an S3-compatible bucket.
2. Edit `deploy/litestream.yml`.
3. Uncomment the `litestream` service in `docker-compose.yml` and set
   `LITESTREAM_ACCESS_KEY_ID` / `LITESTREAM_SECRET_ACCESS_KEY` in `.env`.
4. `docker compose up -d`.

Also keep a nightly `sqlite3 data/cspoa.db ".backup ..."` or a volume snapshot.
Stripe remains the authoritative record for money, so the DB is recoverable in
principle even from total loss.

---

## Security model

- **Invite-only onboarding**: every contributor is invited by email; magic links
  only sign in existing active accounts, and `/contribute` plus `/api/checkout`
  require a session server-side.
- **Admin TOTP 2FA**: master/admin roles, mandatory authenticator enrollment,
  and master-controlled admin add/remove/reset.
- **No card or bank data is stored.** Stripe Checkout / Billing Portal keep the
  app in the lightest PCI scope.
- **Magic-link auth**: 32-byte random tokens, stored only as SHA-256 hashes,
  single-use, 15-minute expiry. Sessions are signed JWTs in `HttpOnly`,
  `SameSite=Lax`, `Secure` (production) cookies.
- **CSP**: nonce-based `Content-Security-Policy`, `frame-ancestors 'none'`, HSTS,
  and hardened response headers. No inline script runs without the nonce.
- **No passwords** to leak or reset. Passkeys can be added later.
- **Rate limiting** on login, signup, and checkout at the app level, plus
  gift-only nginx rate limits and a fail2ban jail (see
  `deploy/SECURITY-HARDENING.md`).
- **Same-origin checks** on mutating API routes; Next server actions add their
  own origin protection.
- **Webhook signature verification** and event idempotency (`payment_events`).
- **Append-only money records**: refunds change status; amounts are never edited.
  Receipt numbers are unique.
- **CSV formula-injection guard** on exported user-controlled text.
- **No Cloudflare dependency.** Origin hardening is nginx, fail2ban, and the
  app's own controls; CrowdSec/Altcha are optional defense-in-depth.
- **Least privilege**: the app runs as the dedicated `cspoa` user in a non-root
  container; `.env` is `600`, `data/` is `700`, and the old root automation key
  was removed in favor of a restricted `cspoa-deploy` user.
- **PII**: name, address, phone, email, and contribution history. Back up
  encrypted (see `deploy/SECURITY-HARDENING.md`), restrict DB access, and define
  a retention policy.

---

## Data model

| Table | Purpose |
| --- | --- |
| `contributors` | Account + receipt identity (business, representative, address, phone, email, role, status, TOTP, Stripe customer). |
| `contribution_types` | Admin-editable dropdown values. |
| `contributions` | One row per contribution; snapshotted type/description/amount; status, method, receipt number, provider refs. |
| `subscriptions` | Reserved for recurring contributions. |
| `invitations` | Email-bound, single-use signup tokens (hashed) with role and expiry. |
| `magic_tokens` | Hashed, single-use login and signup-verification tokens. |
| `audit_log` | Admin, invitation, signup, and authentication events. |
| `payment_events` | Stripe webhook idempotency. |
| `email_log` | Every receipt/login/invitation/monthly email and its status. |
| `settings` | Runtime-editable copy and recipient lists. |

Money source of truth: **Stripe**. The SQLite database is a fast, queryable
projection used for statements, receipts, and reporting.

---

## Next steps

1. **Apply the remaining external steps** in `deploy/SECURITY-HARDENING.md`:
   nginx/fail2ban hardening, offsite restic backups, private GitHub repo, CSPOA
   SendGrid sender/DMARC, and live Stripe onboarding.
2. **Recurring contributions.** Add a frequency selector, create Stripe
   subscription-mode Checkout sessions, store the subscription id, and record
   each renewal from `invoice.paid` as a new contribution row (so the statement
   stays complete). The Billing Portal already supports cancellation.
3. **Passkeys** alongside magic links (the auth layer is ready for a credentials
   table).
4. **Optional WAF/bot layer.** CrowdSec + AppSec and a self-hosted Altcha
   challenge; see `deploy/SECURITY-HARDENING.md`.
5. **Multi-tenant / productization.** Add an `orgs` table and Stripe Connect
   Standard; `contributors` and `contributions` already carry org-scoped IDs.

---

## File map

```
src/
  app/
    contribute/            contribution form + success page
    account/               statement, profile, CSV export
    admin/                 dashboard, contributions, types, settings
    receipt/[id]/          printable receipt + PDF route
    api/checkout/          create session + completion redirect
    api/webhooks/stripe/   signed, idempotent webhook handler
    api/auth/              magic-link request
    auth/verify/           consume token, create session
    api/cron/monthly/      monthly report endpoint
  components/              header/footer, forms, receipt actions
  db/                      schema, connection, migrations, seed
  lib/                     auth, payments, receipts, email, settings, CSV
deploy/                    nginx, systemd, Litestream, cron script
drizzle/                   generated SQL migrations
```
