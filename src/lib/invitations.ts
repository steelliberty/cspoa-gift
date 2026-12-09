import crypto from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { invitations, type Invitation } from "@/db/schema";
import { sendEmail } from "./email";
import { emailLogoHtml } from "./email-brand";
import { env } from "./env";
import { escapeHtml } from "./html";
import { getSetting } from "./settings";

export type InvitationRole = "contributor" | "admin";
export type InvitationStatus = "pending" | "used" | "expired" | "revoked";

const DEFAULT_TTL_DAYS = 3;

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function invitationStatus(invitation: Invitation): InvitationStatus {
  if (invitation.revokedAt) return "revoked";
  if (invitation.usedAt) return "used";
  if (invitation.expiresAt.getTime() < Date.now()) return "expired";
  return "pending";
}

export async function createInvitation(input: {
  email: string;
  role: InvitationRole;
  createdBy: string;
  days?: number;
  note?: string;
}): Promise<{ invitation: Invitation; url: string; emailSent: boolean }> {
  const email = normalizeEmail(input.email);
  if (email === env.masterAdminEmail) {
    throw new Error("The master admin is bootstrapped, not invited.");
  }

  const raw = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(raw);
  const expiresAt = new Date(
    Date.now() + (input.days ?? DEFAULT_TTL_DAYS) * 24 * 60 * 60 * 1000,
  );

  // Invalidate older unused links for the same address.
  db.update(invitations)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(invitations.email, email),
        isNull(invitations.usedAt),
        isNull(invitations.revokedAt),
      ),
    )
    .run();

  const invitation = db
    .insert(invitations)
    .values({
      email,
      tokenHash,
      role: input.role,
      expiresAt,
      createdBy: input.createdBy,
      note: input.note?.trim() || null,
    })
    .returning()
    .all()[0];

  const url = `${env.appUrl}/signup?invite=${encodeURIComponent(raw)}`;
  const org = getSetting("org_name");
  const logo = input.role === "admin" ? emailLogoHtml() : "";
  let emailSent = false;

  try {
    await sendEmail({
      to: [email],
      kind: "invitation",
      subject: `Your ${org} contribution account invitation`,
      text: [
        `You have been invited to create a ${org} contribution account.`,
        "",
        url,
        "",
        `This one-time link expires in ${input.days ?? DEFAULT_TTL_DAYS} days.`,
        "If you were not expecting this, you can ignore this email.",
      ].join("\n"),
      html: `
        ${logo}
        <p>You have been invited to create a <strong>${escapeHtml(org)}</strong> contribution account.</p>
        <p><a href="${escapeHtml(url)}">Create your account</a></p>
        <p>This one-time link expires in ${input.days ?? DEFAULT_TTL_DAYS} days.</p>
        <p>If you were not expecting this, you can ignore this email.</p>
      `,
    });
    emailSent = true;
  } catch (error) {
    console.error("[invitation] email failed", error);
  }

  return { invitation, url, emailSent };
}

export function validateInvitation(
  rawToken: string,
):
  | { ok: true; invitation: Invitation }
  | { ok: false; reason: InvitationStatus | "invalid" } {
  if (!rawToken) return { ok: false, reason: "invalid" };
  const rows = db
    .select()
    .from(invitations)
    .where(eq(invitations.tokenHash, hashToken(rawToken)))
    .limit(1)
    .all();
  const invitation = rows[0];
  if (!invitation) return { ok: false, reason: "invalid" };
  const status = invitationStatus(invitation);
  if (status !== "pending") return { ok: false, reason: status };
  return { ok: true, invitation };
}

export function markInvitationUsed(id: string): void {
  db.update(invitations)
    .set({ usedAt: new Date() })
    .where(eq(invitations.id, id))
    .run();
}

export function revokeInvitation(id: string): void {
  db.update(invitations)
    .set({ revokedAt: new Date() })
    .where(eq(invitations.id, id))
    .run();
}

export async function resendInvitation(
  id: string,
): Promise<{ url: string; emailSent: boolean }> {
  const rows = db
    .select()
    .from(invitations)
    .where(eq(invitations.id, id))
    .limit(1)
    .all();
  const invitation = rows[0];
  if (!invitation) throw new Error("Invitation not found");
  if (invitation.usedAt) throw new Error("Invitation already used");

  const raw = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(raw);
  const expiresAt = new Date(
    Date.now() + DEFAULT_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  db.update(invitations)
    .set({ tokenHash, expiresAt, revokedAt: null, usedAt: null })
    .where(eq(invitations.id, id))
    .run();

  const url = `${env.appUrl}/signup?invite=${encodeURIComponent(raw)}`;
  const org = getSetting("org_name");
  const logo = invitation.role === "admin" ? emailLogoHtml() : "";
  let emailSent = false;
  try {
    await sendEmail({
      to: [invitation.email],
      kind: "invitation",
      subject: `Your ${org} contribution account invitation`,
      text: [
        `You have been invited to create a ${org} contribution account.`,
        "",
        url,
        "",
        `This one-time link expires in ${DEFAULT_TTL_DAYS} days.`,
      ].join("\n"),
      html: `
        ${logo}
        <p>You have been invited to create a <strong>${escapeHtml(org)}</strong> contribution account.</p>
        <p><a href="${escapeHtml(url)}">Create your account</a></p>
        <p>This one-time link expires in ${DEFAULT_TTL_DAYS} days.</p>
      `,
    });
    emailSent = true;
  } catch (error) {
    console.error("[invitation] resend failed", error);
  }

  return { url, emailSent };
}

export function listInvitations(): Invitation[] {
  return db
    .select()
    .from(invitations)
    .orderBy(desc(invitations.createdAt))
    .all();
}
