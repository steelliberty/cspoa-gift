# Final hardening and handoff

The application-side work is live: HTTPS, invite-only onboarding, TOTP admin
2FA, master/admin roles, audit log, CSP, server-side contribution gating, and the
restricted deploy pipeline. The remaining steps require **root on the VPS, DNS
access, or the Stripe/SendGrid account owners**.

## 1. Apply origin rate limits, log redaction, and fail2ban

Run once as root from `/opt/cspoa-give`:

```bash
sudo bash deploy/apply-nginx-hardening.sh
```

This:

- backs up `/etc/nginx/sites-available/gift.cspoa.org`
- applies rate limits only to the `gift.cspoa.org` vhost
- stops writing `/auth/verify?token=…` and `/signup?invite=…` query strings to
  the access log
- adds `cspoa-gift` fail2ban filter/jail
- runs `nginx -t` and restores the previous vhost if the test fails

WordPress is not touched. If `nginx -t` fails, the script restores the old vhost;
send me the output.

## 2. Offsite production backups

The app has a local `backup` action. Offsite is not configured yet because the
contentflux SSH key has not been authorized.

On the app server (as root):

```bash
apt-get install -y restic
ssh-keygen -t ed25519 -N "" -f /root/.ssh/cspoa-backup -C cspoa-backup-server
cat /root/.ssh/cspoa-backup.pub
```

Add that public key to the `cspoa-backup` user on `mail.contentflux.io`
(`/home/cspoa-backup/.ssh/authorized_keys`), and create
`/srv/backups/cspoa-give` owned by that user.

Then:

```bash
openssl rand -base64 48 > /etc/cspoa-restic.pass
chmod 600 /etc/cspoa-restic.pass
RESTIC_REPOSITORY='sftp:cspoa-backup@mail.contentflux.io:/srv/backups/cspoa-give' \
RESTIC_PASSWORD_FILE=/etc/cspoa-restic.pass restic init
```

Schedule `deploy/backup-offsite.sh` nightly, e.g.:

```cron
15 3 * * * root cd /opt/cspoa-give && RESTIC_REPOSITORY='sftp:cspoa-backup@mail.contentflux.io:/srv/backups/cspoa-give' RESTIC_PASSWORD_FILE=/etc/cspoa-restic.pass ./deploy/backup-offsite.sh >> /var/log/cspoa-backup.log 2>&1
```

Save the restic password in the CSPOA password manager. Do a test restore into a
temporary directory before calling this complete.

## 3. GitHub

The repo is currently **public**: `github.com/steelliberty/cspoa-gift`.
No secrets are tracked, but make it private in **Settings → General → Danger
Zone → Change visibility**. This machine pushes as `steelliberty`.

## 4. CSPOA SendGrid sender and DMARC

The app currently sends from `jm@statelessnation.com` using the temporary
contentflux key. The CSPOA SendGrid account already has the correct DKIM records
(`s1`/`s2`) and return-path (`em6873.cspoa.org`).

To switch:

1. In the CSPOA SendGrid account, create a **Mail Send-only** key for this app.
2. Put it in `/opt/cspoa-give/.env` as `SENDGRID_API_KEY` (root edit).
3. Set:
   ```ini
   EMAIL_FROM="CSPOA Contributions <no-reply@cspoa.org>"
   EMAIL_REPLY_TO=info@cspoa.org
   ```
4. `docker compose up -d` (or the deploy action `restart`).
5. Send a test and verify `dkim=pass`, `spf=pass`, `dmarc=pass`.

DNS owner adds:

```
_dmarc.cspoa.org TXT "v=DMARC1; p=none; rua=mailto:info@cspoa.org"
```

or the `rua` address supplied by a free DMARC reader. Do not change MX, SPF, or
the existing `s1`/`s2`/`em6873` records. Start at `p=none`; only tighten after
every legitimate sender is verified.

## 5. Stripe live mode

The app is on Stripe **test** mode. Before live:

1. Complete Stripe account onboarding (`charges_enabled` and `payouts_enabled`).
2. Enable only the payment methods you want (Card/ACH; disable Klarna/Link if
   not desired).
3. Add Stripe Radar rules / velocity limits for card testing.
4. Replace the test keys with live keys in `.env`.
5. Create the live webhook endpoint:
   `https://gift.cspoa.org/api/webhooks/stripe` with the five events used in
   test.
6. Run a small live test, then monitor the first week.

Do not switch to live keys until steps 1–4 are complete.

## 6. Optional WAF / bot layer

The baseline is invite-only onboarding, TOTP, server-side gating, app rate
limits, nginx rate limits, and fail2ban. Cloudflare is not used.

CrowdSec + AppSec and Altcha are **not installed**. They are optional and need
root-level maintenance/testing. If you want them:

- Install CrowdSec and its nginx bouncer from the official repository.
- Enable AppSec in **detection mode**, scoped to the gift vhost, and test the
  WordPress admin and the app before enabling blocking.
- Add a self-hosted Altcha proof-of-work challenge on `/signup` only.
- Keep the WordPress vhost out of the AppSec acquisition until tested.

Given the invite-only model, these are defense-in-depth, not blockers.

## 7. Monitoring and dependency hygiene

- Add an uptime monitor for `https://gift.cspoa.org/api/health`.
- Alert on: repeated 429/401s, webhook failures, backup failures, and disk space.
- `npm audit` reports a high PostCSS advisory through Next 15; the fix requires
  Next 16 (breaking). Plan a tested upgrade in a branch, not a blind
  `npm audit fix --force`.
- Keep the GitHub repo private and rotate the `cspoa-deploy` keys if exposed.

## 8. Admin first login

The live master is `jm@statelessnation.com` (from `MASTER_ADMIN_EMAIL`, falling
back to the first `ADMIN_EMAILS` entry). The second admin is
`atruerag@thegovernmentrag.com`.

1. Go to `https://gift.cspoa.org/login`, enter the admin email, and open the
   emailed link.
2. On first admin login you will be sent to `/admin/security`.
3. Scan the QR code with an authenticator app, enter the 6-digit code, and
   enable 2FA.
4. After that, every admin login requires both the email link and the TOTP code.
5. The master can add/remove admins and reset another admin's TOTP at
   `/admin/admins`.

## 9. Invite flow

After admin 2FA is enrolled:

1. Go to `/admin/invitations`.
2. Enter the contributor's email, choose Contributor or Admin, and set the
   expiry (default 3 days).
3. The app emails a one-time link bound to that address. You can also copy the
   link from the success panel.
4. The recipient completes the full profile, verifies their email, and is signed
   in.
5. Contributions are blocked until that account is signed in and active.
