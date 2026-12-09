const bool = (value: string | undefined, fallback = false) => {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
};

const list = (value: string | undefined) =>
  (value ?? "")
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

const positiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : fallback;
};

const adminEmails = list(process.env.ADMIN_EMAILS).map((email) =>
  email.toLowerCase(),
);

const masterAdminEmail = (
  process.env.MASTER_ADMIN_EMAIL ||
  adminEmails[0] ||
  ""
).toLowerCase();

export const env = {
  appUrl: (process.env.APP_URL ?? "http://localhost:3888").replace(/\/$/, ""),
  databaseUrl: process.env.DATABASE_URL ?? "./data/cspoa.db",
  sessionSecret:
    process.env.SESSION_SECRET ?? "dev-only-insecure-secret-change-me-please",
  adminEmails,
  masterAdminEmail,
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  stripeProductId: (process.env.STRIPE_PRODUCT_ID ?? "").trim(),
  minContributionCents: positiveInt(process.env.MIN_CONTRIBUTION_CENTS, 10_000),
  sendgridApiKey: process.env.SENDGRID_API_KEY ?? "",
  paymentsMock: bool(process.env.PAYMENTS_MOCK, false) || !process.env.STRIPE_SECRET_KEY,
  email: {
    smtpUrl: process.env.SMTP_URL ?? "",
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.EMAIL_FROM ?? "CSPOA Contributions <no-reply@cspoa.org>",
    replyTo: process.env.EMAIL_REPLY_TO ?? "",
  },
  cronSecret: process.env.CRON_SECRET ?? "",
  isProduction: process.env.NODE_ENV === "production",
};
