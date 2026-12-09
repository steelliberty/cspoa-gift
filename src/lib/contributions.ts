import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import {
  contributionTypes,
  contributions,
  contributors,
  type Contribution,
  type Contributor,
} from "@/db/schema";
import { isAdminEmail } from "./admins";
import { toCsv } from "./csv";
import { sendEmail } from "./email";
import { parseAmountToCents } from "./money";
import {
  buildReceiptPdf,
  receiptHtml,
  receiptText,
  type ReceiptData,
} from "./receipt";
import { getListSetting, getSettings } from "./settings";
import type { ContributionInput } from "./validation";

export type ContributionWithContributor = {
  contribution: Contribution;
  contributor: Contributor;
};

export type ContributorFields = {
  email: string;
  businessName?: string | null;
  repName: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  phone: string;
};

export function upsertContributor(fields: ContributorFields): Contributor {
  const email = fields.email.trim().toLowerCase();
  const values = {
    email,
    businessName: fields.businessName?.trim() || null,
    repName: fields.repName.trim(),
    addressLine1: fields.addressLine1.trim(),
    addressLine2: fields.addressLine2?.trim() || null,
    city: fields.city.trim(),
    state: fields.state.trim(),
    postalCode: fields.postalCode.trim(),
    country: (fields.country ?? "US").trim().toUpperCase().slice(0, 2) || "US",
    phone: fields.phone.trim(),
    updatedAt: new Date(),
  };

  const existing = db
    .select()
    .from(contributors)
    .where(eq(contributors.email, email))
    .limit(1)
    .all()[0];

  if (existing) {
    db.update(contributors)
      .set(values)
      .where(eq(contributors.id, existing.id))
      .run();
    return { ...existing, ...values };
  }

  return db
    .insert(contributors)
    .values({ ...values, isAdmin: isAdminEmail(email) })
    .returning()
    .all()[0];
}

function resolveType(input: ContributionInput): {
  typeId: string | null;
  typeName: string;
} {
  if (input.typeId === "other") {
    return { typeId: null, typeName: input.typeOther.trim() || "Other" };
  }

  const type = db
    .select()
    .from(contributionTypes)
    .where(eq(contributionTypes.id, input.typeId))
    .limit(1)
    .all()[0];

  if (!type || !type.active) {
    throw new Error("Invalid contribution type");
  }

  return { typeId: type.id, typeName: type.name };
}

export function createContribution(
  input: ContributionInput,
  contributorId: string,
): Contribution {
  const amountCents = parseAmountToCents(input.amount);
  if (!amountCents) throw new Error("Invalid contribution amount");

  const { typeId, typeName } = resolveType(input);
  const method =
    input.methods.length === 1 && input.methods[0] === "ach" ? "ach" : "card";

  return db
    .insert(contributions)
    .values({
      contributorId,
      typeId,
      typeName,
      description: input.description.trim(),
      amountCents,
      occurredOn: input.occurredOn,
      method,
      status: "pending",
    })
    .returning()
    .all()[0];
}

export function updateContributorProfile(
  contributorId: string,
  fields: {
    businessName?: string | null;
    repName: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    postalCode: string;
    country?: string;
    phone: string;
  },
): Contributor {
  db.update(contributors)
    .set({
      businessName: fields.businessName?.trim() || null,
      repName: fields.repName.trim(),
      addressLine1: fields.addressLine1.trim(),
      addressLine2: fields.addressLine2?.trim() || null,
      city: fields.city.trim(),
      state: fields.state.trim(),
      postalCode: fields.postalCode.trim(),
      country:
        (fields.country ?? "US").trim().toUpperCase().slice(0, 2) || "US",
      phone: fields.phone.trim(),
      updatedAt: new Date(),
    })
    .where(eq(contributors.id, contributorId))
    .run();

  return db
    .select()
    .from(contributors)
    .where(eq(contributors.id, contributorId))
    .limit(1)
    .all()[0];
}

export function attachCheckout(
  contributionId: string,
  data: { providerRef: string; providerCustomerId?: string },
) {
  db.update(contributions)
    .set({
      providerRef: data.providerRef,
      providerCustomerId: data.providerCustomerId ?? null,
      updatedAt: new Date(),
    })
    .where(eq(contributions.id, contributionId))
    .run();
}

export function setStripeCustomer(contributorId: string, customerId: string) {
  db.update(contributors)
    .set({ stripeCustomerId: customerId, updatedAt: new Date() })
    .where(eq(contributors.id, contributorId))
    .run();
}

function makeReceiptNumber(id: string): string {
  const now = new Date();
  const ymd = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0"),
  ].join("");
  return `CSPOA-${ymd}-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function buildReceiptData(
  contribution: Contribution,
  contributor: Contributor,
): ReceiptData {
  return {
    receiptNumber: contribution.receiptNumber ?? "",
    contributedOn: contribution.occurredOn,
    issuedOn: new Date().toISOString().slice(0, 10),
    contributor: {
      businessName: contributor.businessName,
      repName: contributor.repName,
      email: contributor.email,
      phone: contributor.phone,
      addressLine1: contributor.addressLine1,
      addressLine2: contributor.addressLine2,
      city: contributor.city,
      state: contributor.state,
      postalCode: contributor.postalCode,
      country: contributor.country,
    },
    typeName: contribution.typeName,
    description: contribution.description,
    amountCents: contribution.amountCents,
    currency: contribution.currency,
    method: contribution.method,
    status: contribution.status,
    providerRef: contribution.providerRef,
  };
}

async function emailReceipt(
  contribution: Contribution,
  contributor: Contributor,
): Promise<void> {
  const settings = getSettings();
  const data = buildReceiptData(contribution, contributor);
  const pdf = await buildReceiptPdf(
    data,
    settings.org_name,
    settings.disclaimer,
  );
  const recipients = [
    contributor.email,
    ...getListSetting("receipt_recipients"),
  ];

  await sendEmail({
    to: recipients,
    kind: "receipt",
    subject: `Contribution receipt ${data.receiptNumber} — ${settings.org_name}`,
    text: receiptText(data, settings.org_name, settings.disclaimer),
    html: receiptHtml(data, settings.org_name, settings.disclaimer),
    attachments: [
      {
        filename: `${data.receiptNumber}.pdf`,
        content: pdf,
        contentType: "application/pdf",
      },
    ],
    contributionId: contribution.id,
  });
}

/**
 * Idempotent: safe to call from both the success redirect and the webhook.
 * Only the first successful call sends the receipt email.
 */
export async function finalizeContribution(
  contributionId: string,
  opts: {
    status: "succeeded" | "failed" | "refunded" | "canceled";
    method?: "card" | "ach";
    providerRef?: string | null;
    providerPaymentRef?: string | null;
    providerCustomerId?: string | null;
  },
): Promise<Contribution | null> {
  const existing = db
    .select()
    .from(contributions)
    .where(eq(contributions.id, contributionId))
    .limit(1)
    .all()[0];

  if (!existing) return null;

  const wasSucceeded = existing.status === "succeeded";
  if (wasSucceeded && existing.receiptNumber && opts.status === "succeeded") {
    return existing;
  }

  const receiptNumber =
    existing.receiptNumber ??
    (opts.status === "succeeded" ? makeReceiptNumber(existing.id) : null);

  db.update(contributions)
    .set({
      status: opts.status,
      method: opts.method ?? existing.method,
      providerRef: opts.providerRef ?? existing.providerRef,
      providerPaymentRef:
        opts.providerPaymentRef ?? existing.providerPaymentRef,
      providerCustomerId:
        opts.providerCustomerId ?? existing.providerCustomerId,
      receiptNumber,
      updatedAt: new Date(),
    })
    .where(eq(contributions.id, contributionId))
    .run();

  const updated: Contribution = {
    ...existing,
    status: opts.status,
    method: opts.method ?? existing.method,
    providerRef: opts.providerRef ?? existing.providerRef,
    providerPaymentRef:
      opts.providerPaymentRef ?? existing.providerPaymentRef,
    providerCustomerId:
      opts.providerCustomerId ?? existing.providerCustomerId,
    receiptNumber,
  };

  if (opts.status === "succeeded" && !wasSucceeded) {
    const contributor = db
      .select()
      .from(contributors)
      .where(eq(contributors.id, existing.contributorId))
      .limit(1)
      .all()[0];

    if (contributor) {
      try {
        await emailReceipt(updated, contributor);
      } catch (error) {
        // Payment must not fail because mail failed; the receipt stays
        // downloadable from the account page.
        console.error("[receipt] email failed", error);
      }
    }
  }

  return updated;
}

export function getContributionById(id: string): Contribution | null {
  return (
    db
      .select()
      .from(contributions)
      .where(eq(contributions.id, id))
      .limit(1)
      .all()[0] ?? null
  );
}

export function getContributionByPaymentRef(
  paymentRef: string,
): Contribution | null {
  return (
    db
      .select()
      .from(contributions)
      .where(eq(contributions.providerPaymentRef, paymentRef))
      .limit(1)
      .all()[0] ?? null
  );
}

export function getContributionWithContributor(
  id: string,
): ContributionWithContributor | null {
  return (
    db
      .select({ contribution: contributions, contributor: contributors })
      .from(contributions)
      .innerJoin(
        contributors,
        eq(contributions.contributorId, contributors.id),
      )
      .where(eq(contributions.id, id))
      .limit(1)
      .all()[0] ?? null
  );
}

export function getContributorContributions(
  contributorId: string,
): ContributionWithContributor[] {
  return db
    .select({ contribution: contributions, contributor: contributors })
    .from(contributions)
    .innerJoin(contributors, eq(contributions.contributorId, contributors.id))
    .where(eq(contributions.contributorId, contributorId))
    .orderBy(desc(contributions.occurredOn), desc(contributions.createdAt))
    .all();
}

export function getAllContributions(): ContributionWithContributor[] {
  return db
    .select({ contribution: contributions, contributor: contributors })
    .from(contributions)
    .innerJoin(contributors, eq(contributions.contributorId, contributors.id))
    .orderBy(desc(contributions.occurredOn), desc(contributions.createdAt))
    .all();
}

export function getContributionsForMonth(
  year: number,
  month: number,
): ContributionWithContributor[] {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);

  return db
    .select({ contribution: contributions, contributor: contributors })
    .from(contributions)
    .innerJoin(contributors, eq(contributions.contributorId, contributors.id))
    .where(
      and(
        gte(contributions.occurredOn, start),
        lt(contributions.occurredOn, next),
        eq(contributions.status, "succeeded"),
      ),
    )
    .orderBy(asc(contributions.occurredOn), asc(contributions.createdAt))
    .all();
}

export function contributionsCsv(rows: ContributionWithContributor[]): string {
  const header = [
    "Date",
    "Contributor",
    "Business",
    "Email",
    "Description",
    "Contribution Type",
    "Method",
    "Status",
    "Amount",
    "Receipt Number",
    "Reference",
  ];

  return toCsv([
    header,
    ...rows.map(({ contribution, contributor }) => [
      contribution.occurredOn,
      contributor.repName,
      contributor.businessName ?? "",
      contributor.email,
      contribution.description,
      contribution.typeName,
      contribution.method,
      contribution.status,
      (contribution.amountCents / 100).toFixed(2),
      contribution.receiptNumber ?? "",
      contribution.providerRef ?? "",
    ]),
  ]);
}
