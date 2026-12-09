import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contributors, magicTokens } from "@/db/schema";
import { isAdminEmail } from "./admins";
import { sendEmail } from "./email";
import { env } from "./env";
import { escapeHtml } from "./html";
import { type Role, isAdminRole } from "./roles";
import { getSession } from "./session";
import { getSetting } from "./settings";

const TOKEN_TTL_MS = 15 * 60 * 1000;

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isMasterEmail(email: string): boolean {
  return normalizeEmail(email) === env.masterAdminEmail;
}

export function roleForEmail(email: string): Role {
  if (isMasterEmail(email)) return "master";
  if (isAdminEmail(email)) return "admin";
  return "contributor";
}

export function getContributorById(id: string) {
  return (
    db
      .select()
      .from(contributors)
      .where(eq(contributors.id, id))
      .limit(1)
      .all()[0] ?? null
  );
}

export function getContributorByEmail(email: string) {
  return (
    db
      .select()
      .from(contributors)
      .where(eq(contributors.email, normalizeEmail(email)))
      .limit(1)
      .all()[0] ?? null
  );
}

export async function createMagicLink(
  email: string,
  purpose: "login" | "signup" = "login",
): Promise<{ url: string }> {
  const normalized = normalizeEmail(email);
  const raw = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(raw);

  db.insert(magicTokens)
    .values({
      email: normalized,
      tokenHash,
      purpose,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    })
    .run();

  const url = `${env.appUrl}/auth/verify?token=${encodeURIComponent(raw)}`;
  const org = getSetting("org_name");
  const isSignup = purpose === "signup";
  const subject = isSignup
    ? `Verify your ${org} account`
    : `Your ${org} sign-in link`;
  const intro = isSignup
    ? `Use the link below to verify your email and finish creating your ${org} contribution account.`
    : `Use the link below to sign in to ${org} Contributions.`;

  await sendEmail({
    to: [normalized],
    kind: isSignup ? "signup_verification" : "magic_link",
    subject,
    text: [
      intro,
      "",
      url,
      "",
      "This link expires in 15 minutes and can be used once.",
      "If you did not request it, you can ignore this email.",
    ].join("\n"),
    html: `
      <p>${escapeHtml(intro)}</p>
      <p><a href="${escapeHtml(url)}">${isSignup ? "Verify and continue" : "Sign in"}</a></p>
      <p>This link expires in 15 minutes and can be used once.</p>
      <p>If you did not request it, you can ignore this email.</p>
    `,
  });

  return { url };
}

export async function consumeMagicLink(
  raw: string,
): Promise<{ email: string; purpose: "login" | "signup" } | null> {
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

  return {
    email: row.email,
    purpose: row.purpose === "signup" ? "signup" : "login",
  };
}

/**
 * Login lookup. Contributors must already exist (invite-only). Admin emails
 * are bootstrapped on first sign-in so a new admin can reach /admin and enroll
 * TOTP without a contributor invitation.
 */
export function findContributorForLogin(email: string) {
  const normalized = normalizeEmail(email);
  const existing = getContributorByEmail(normalized);
  if (existing) {
    // The env-designated master is always master. Other ADMIN_EMAILS entries
    // are bootstrap-only; the database role is authoritative after creation,
    // so removing an admin in /admin/admins is permanent.
    if (isMasterEmail(normalized) && existing.role !== "master") {
      db.update(contributors)
        .set({
          role: "master",
          isAdmin: true,
          status: "active",
          emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
          updatedAt: new Date(),
        })
        .where(eq(contributors.id, existing.id))
        .run();
      return getContributorByEmail(normalized);
    }
    return existing;
  }

  const role = roleForEmail(normalized);
  if (!isAdminRole(role)) return null;

  const localPart =
    normalized.split("@")[0]?.replace(/[._-]+/g, " ") ?? "Administrator";
  const inserted = db
    .insert(contributors)
    .values({
      email: normalized,
      businessName: null,
      repName: localPart.slice(0, 200),
      addressLine1: "",
      addressLine2: null,
      city: "",
      state: "",
      postalCode: "",
      country: "US",
      phone: "",
      isAdmin: true,
      role,
      status: "active",
      emailVerifiedAt: new Date(),
      lastLoginAt: new Date(),
    })
    .returning()
    .all()[0];
  return inserted;
}

export function markContributorLogin(id: string): void {
  db.update(contributors)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(contributors.id, id))
    .run();
}

export function activateContributor(email: string) {
  const normalized = normalizeEmail(email);
  db.update(contributors)
    .set({
      status: "active",
      emailVerifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(contributors.email, normalized))
    .run();
  return getContributorByEmail(normalized);
}

export async function getCurrentContributor() {
  const session = await getSession();
  if (!session) return null;
  return getContributorById(session.contributorId);
}

export async function requireContributor() {
  const session = await getSession();
  if (!session) redirect("/login");

  const contributor = getContributorById(session.contributorId);
  if (!contributor) redirect("/login?error=noaccount");
  if (contributor.status === "disabled") redirect("/login?error=disabled");
  if (contributor.status === "pending") redirect("/login?error=unverified");
  return contributor;
}

export async function requireAdmin() {
  const contributor = await requireContributor();
  if (!isAdminRole(contributor.role)) redirect("/account");

  const session = await getSession();
  if (!contributor.totpEnabledAt) redirect("/admin/security");
  if (!session?.totpVerified) redirect("/login/2fa");

  return contributor;
}

/**
 * Allows an admin to reach the TOTP setup page before 2FA is enabled, but
 * sends them to the challenge page if it is enabled and this session has not
 * verified it yet.
 */
export async function requireAdminEnrollment() {
  const contributor = await requireContributor();
  if (!isAdminRole(contributor.role)) redirect("/account");

  if (contributor.totpEnabledAt) {
    const session = await getSession();
    if (!session?.totpVerified) redirect("/login/2fa");
  }

  return contributor;
}

export async function requireMaster() {
  const contributor = await requireAdmin();
  if (contributor.role !== "master" && !isMasterEmail(contributor.email)) {
    redirect("/admin");
  }
  return contributor;
}

/** Non-redirecting admin context for API routes. */
export async function getAdminContext() {
  const session = await getSession();
  if (!session) return null;
  const contributor = getContributorById(session.contributorId);
  if (
    !contributor ||
    !isAdminRole(contributor.role) ||
    !contributor.totpEnabledAt ||
    !session.totpVerified
  ) {
    return null;
  }
  return { contributor, session };
}

export async function getMasterContext() {
  const context = await getAdminContext();
  if (!context) return null;
  if (
    context.contributor.role !== "master" &&
    !isMasterEmail(context.contributor.email)
  ) {
    return null;
  }
  return context;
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
