# CSPOA Contributions — To Do

## Completed

- [x] White CSPOA logo on admin-facing emails: promotion, demotion, 2FA reset,
      admin invitations, and the monthly report.
- [x] Minimum contribution enforced at $1 (`MIN_CONTRIBUTION_CENTS`).
- [x] Checkout line item displays “CSPOA Contribution”.
- [x] Shared admin navigation with a back-to-admin-home link.

## Live launch

- [ ] Decide Stripe key type: restricted key (`rk_live_...`) with Checkout
      Sessions, Customers, and Customer portal write access; everything else
      None.
- [ ] Add live Stripe secret/restricted key and live webhook signing secret to
      `/opt/cspoa-give/.env`; set `PAYMENTS_MOCK=0`.
- [ ] Create the live Stripe webhook endpoint for
      `https://gift.cspoa.org/api/webhooks/stripe` with the five checked events.
- [ ] Optional: set `STRIPE_PRODUCT_ID=prod_...` for the “CSPOA Contribution”
      product.
- [ ] Run one real contribution (for example $1), verify webhook 200 and receipt
      email, then refund it and verify `charge.refunded`.
- [ ] Apply nginx/fail2ban hardening:
      `sudo bash /opt/cspoa-give/deploy/apply-nginx-hardening.sh`.
- [ ] Configure offsite restic backups to contentflux.
- [ ] Make `github.com/steelliberty/cspoa-gift` private.
- [ ] Switch to the CSPOA SendGrid Mail Send-only key and
      `no-reply@cspoa.org`; add DMARC (`p=none` first).
- [ ] Add Stripe Radar velocity/card-testing rules.
- [ ] Enable only the desired Stripe payment methods (Card + ACH).

## Deferred

- [ ] Recurring contributions.
- [ ] Admin passkeys as a TOTP alternative.
- [ ] Optional CrowdSec/Altcha bot layer.
