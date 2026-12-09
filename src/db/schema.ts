import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const now = () => new Date();
const uuid = () => crypto.randomUUID();

/* ------------------------------------------------------------------------- */
/* Contributors                                                              */
/* ------------------------------------------------------------------------- */

export const contributors = sqliteTable(
  "contributors",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    // Always stored lowercase.
    email: text("email").notNull(),
    businessName: text("business_name"),
    repName: text("rep_name").notNull(),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull().default("US"),
    phone: text("phone").notNull(),
    isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
    role: text("role", { enum: ["contributor", "admin", "master"] })
      .notNull()
      .default("contributor"),
    status: text("status", { enum: ["pending", "active", "disabled"] })
      .notNull()
      .default("active"),
    emailVerifiedAt: integer("email_verified_at", { mode: "timestamp_ms" }),
    totpSecret: text("totp_secret"),
    totpEnabledAt: integer("totp_enabled_at", { mode: "timestamp_ms" }),
    stripeCustomerId: text("stripe_customer_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
    lastLoginAt: integer("last_login_at", { mode: "timestamp_ms" }),
  },
  (table) => [uniqueIndex("contributors_email_unique").on(table.email)],
);

/* ------------------------------------------------------------------------- */
/* Contribution types (admin-editable dropdown)                              */
/* ------------------------------------------------------------------------- */

export const contributionTypes = sqliteTable(
  "contribution_types",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    name: text("name").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
  },
  (table) => [uniqueIndex("contribution_types_name_unique").on(table.name)],
);

/* ------------------------------------------------------------------------- */
/* Contributions                                                             */
/* ------------------------------------------------------------------------- */

export const contributions = sqliteTable(
  "contributions",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    contributorId: text("contributor_id")
      .notNull()
      .references(() => contributors.id, { onDelete: "cascade" }),
    typeId: text("type_id").references(() => contributionTypes.id, {
      onDelete: "set null",
    }),
    // Snapshots: editing a type or page later must never rewrite history.
    typeName: text("type_name").notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("usd"),
    // The contribution date the contributor selected, as YYYY-MM-DD.
    occurredOn: text("occurred_on").notNull(),
    frequency: text("frequency", { enum: ["one_time", "monthly", "annual"] })
      .notNull()
      .default("one_time"),
    status: text("status", {
      enum: ["pending", "succeeded", "failed", "refunded", "canceled"],
    })
      .notNull()
      .default("pending"),
    method: text("method", { enum: ["card", "ach", "other"] })
      .notNull()
      .default("card"),
    provider: text("provider").notNull().default("stripe"),
    providerRef: text("provider_ref"),
    providerPaymentRef: text("provider_payment_ref"),
    providerCustomerId: text("provider_customer_id"),
    receiptNumber: text("receipt_number"),
    note: text("note"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
  },
  (table) => [
    index("contributions_contributor_idx").on(table.contributorId),
    index("contributions_occurred_idx").on(table.occurredOn),
    uniqueIndex("contributions_receipt_number_unique").on(
      table.receiptNumber,
    ),
  ],
);

/* ------------------------------------------------------------------------- */
/* Subscriptions (recurring contributions — reserved for phase 2)             */
/* ------------------------------------------------------------------------- */

export const subscriptions = sqliteTable(
  "subscriptions",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    contributorId: text("contributor_id")
      .notNull()
      .references(() => contributors.id, { onDelete: "cascade" }),
    stripeSubscriptionId: text("stripe_subscription_id").notNull(),
    status: text("status").notNull(),
    amountCents: integer("amount_cents").notNull(),
    interval: text("interval").notNull().default("month"),
    currentPeriodEnd: integer("current_period_end", { mode: "timestamp_ms" }),
    canceledAt: integer("canceled_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
  },
  (table) => [
    uniqueIndex("subscriptions_stripe_id_unique").on(
      table.stripeSubscriptionId,
    ),
  ],
);

/* ------------------------------------------------------------------------- */
/* Auth: single-use magic-link tokens                                        */
/* ------------------------------------------------------------------------- */

export const magicTokens = sqliteTable(
  "magic_tokens",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    purpose: text("purpose", { enum: ["login", "signup"] })
      .notNull()
      .default("login"),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    usedAt: integer("used_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
  },
  (table) => [
    uniqueIndex("magic_tokens_hash_unique").on(table.tokenHash),
    index("magic_tokens_email_idx").on(table.email),
  ],
);

/* ------------------------------------------------------------------------- */
/* Webhook idempotency                                                       */
/* ------------------------------------------------------------------------- */

export const paymentEvents = sqliteTable("payment_events", {
  stripeEventId: text("stripe_event_id").primaryKey(),
  type: text("type").notNull(),
  payload: text("payload").notNull(),
  processedAt: integer("processed_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(now),
});

/* ------------------------------------------------------------------------- */
/* Email log                                                                 */
/* ------------------------------------------------------------------------- */

export const emailLog = sqliteTable("email_log", {
  id: text("id").primaryKey().$defaultFn(uuid),
  kind: text("kind").notNull(),
  recipients: text("recipients").notNull(),
  subject: text("subject").notNull(),
  status: text("status", { enum: ["sent", "failed", "logged"] }).notNull(),
  error: text("error"),
  contributionId: text("contribution_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(now),
});

/* ------------------------------------------------------------------------- */
/* Invitations                                                               */
/* ------------------------------------------------------------------------- */

export const invitations = sqliteTable(
  "invitations",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    role: text("role", { enum: ["contributor", "admin"] })
      .notNull()
      .default("contributor"),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    usedAt: integer("used_at", { mode: "timestamp_ms" }),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    createdBy: text("created_by").references(() => contributors.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
  },
  (table) => [
    uniqueIndex("invitations_token_hash_unique").on(table.tokenHash),
    index("invitations_email_idx").on(table.email),
    index("invitations_created_idx").on(table.createdAt),
  ],
);

/* ------------------------------------------------------------------------- */
/* Admin audit log                                                           */
/* ------------------------------------------------------------------------- */

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    actorId: text("actor_id").references(() => contributors.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    meta: text("meta"),
    ip: text("ip"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(now),
  },
  (table) => [index("audit_log_created_idx").on(table.createdAt)],
);

/* ------------------------------------------------------------------------- */
/* Key/value settings                                                        */
/* ------------------------------------------------------------------------- */

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(now),
});

export type Contributor = typeof contributors.$inferSelect;
export type NewContributor = typeof contributors.$inferInsert;
export type Contribution = typeof contributions.$inferSelect;
export type NewContribution = typeof contributions.$inferInsert;
export type ContributionType = typeof contributionTypes.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;
export type AuditLog = typeof auditLog.$inferSelect;
