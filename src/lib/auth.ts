import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contributors, magicTokens } from "@/db/schema";
import { isAdminEmail } from "./admins";
import { sendEmail } from "./email";
import { env } from "./env";
import { escapeHtml } from "./html";
import { getSession } from "./session";

const TOKEN_TTL_MS = 15 * 60 * 1000;

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Creates a single-use sign-in link. The raw token is emailed; only its hash
 * is stored, so a database leak does not expose usable links.
 */
export async function createMagicLink(email: string): Promise<{ url: string }> {
  const normalized = normalizeEmail(email);
  const raw = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(raw);

  db.insert(magicTokens)
    .values({
      email: normalized,
      tokenHash,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    })
    .run();

  const url = `${env.appUrl}/auth/verify?token=${encodeURIComponent(raw)}`;

  await sendEmail({
    to: [normalized],
    kind: "magic_link",
    subject: "Your CSPOA Contributions sign-in link",
    text: [
      "Use the link below to sign in to CSPOA Contributions.",
      "",
      url,
      "",
      "This link expires in 15 minutes and can be used once.",
      "If you did not request it, you can ignore this email.",
    ].join("\n"),
    html: `
      <p>Use the link below to sign in to <strong>CSPOA Contributions</strong>.</p>
      <p><a href="${escapeHtml(url)}">Sign in to CSPOA Contributions</a></p>
      <p>This link expires in 15 minutes and can be used once.</p>
      <p>If you did not request it, you can ignore this email.</p>
    `,
  });

  return { url };
}

/** Returns the email for a valid, unused, unexpired token, else null. */
export async function consumeMagicLink(raw: string): Promise<string | null> {
  if (!raw) return null;
  const rows = db
    .select()
    .from(magicTokens)
    .where(eq(magicTokens.tokenHash, sha256(raw)))
    .limit(1)
    .all();

  const row = rows[0];
  if (!row) return null;
  if (row.usedAt) return null;
  if (row.expiresAt.getTime() < Date.now()) return null;

  db.update(magicTokens)
    .set({ usedAt: new Date() })
    .where(eq(magicTokens.id, row.id))
    .run();

  return row.email;
}

/**
 * Returns the contributor for an email, creating a placeholder profile on
 * first sign-in. The placeholder is completed on the profile page or on the
 * next contribution.
 */
export async function findOrCreateContributor(email: string) {
  const normalized = normalizeEmail(email);
  const existing = db
    .select()
    .from(contributors)
    .where(eq(contributors.email, normalized))
    .limit(1)
    .all();

  if (existing[0]) {
    const admin = isAdminEmail(normalized);
    if (admin && !existing[0].isAdmin) {
      db.update(contributors)
        .set({ isAdmin: true, updatedAt: new Date() })
        .where(eq(contributors.id, existing[0].id))
        .run();
      existing[0].isAdmin = true;
    }
    db.update(contributors)
      .set({ lastLoginAt: new Date() })
      .where(eq(contributors.id, existing[0].id))
      .run();
    return existing[0];
  }

  const localPart = normalized.split("@")[0]?.replace(/[._-]+/g, " ") ?? "Contributor";
  const created = {
    email: normalized,
    repName: localPart.slice(0, 200),
    businessName: null,
    addressLine1: "",
    addressLine2: null,
    city: "",
    state: "",
    postalCode: "",
    country: "US",
    phone: "",
    isAdmin: isAdminEmail(normalized),
    lastLoginAt: new Date(),
  };

  const inserted = db.insert(contributors).values(created).returning().all();
  return inserted[0];
}

export async function getCurrentContributor() {
  const session = await getSession();
  if (!session) return null;

  const rows = db
    .select()
    .from(contributors)
    .where(eq(contributors.id, session.contributorId))
    .limit(1)
    .all();

  return rows[0] ?? null;
}

export async function requireContributor() {
  const contributor = await getCurrentContributor();
  if (!contributor) redirect("/login");
  return contributor;
}

export async function requireAdmin() {
  const contributor = await requireContributor();
  // ADMIN_EMAILS is the authoritative admin list. The DB flag is a cache used
  // only for display, so removing someone from the env revokes access.
  if (!isAdminEmail(contributor.email)) {
    redirect("/account");
  }
  return contributor;
}

export function isProfileComplete(contributor: {
  repName: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
}): boolean {
  return Boolean(
    contributor.repName &&
      contributor.addressLine1 &&
      contributor.city &&
      contributor.state &&
      contributor.postalCode &&
      contributor.phone,
  );
}
