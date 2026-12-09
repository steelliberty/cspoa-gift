"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import {
  getContributorByEmail,
  getContributorById,
  isMasterEmail,
  requireMaster,
} from "@/lib/auth";
import { createInvitation } from "@/lib/invitations";
import { notifyAdminDemoted, notifyAdminPromoted, notifyTotpReset } from "@/lib/role-notify";

export async function inviteAdmin(formData: FormData) {
  const actor = await requireMaster();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/admin/admins?error=email");

  const existing = getContributorByEmail(email);
  if (existing) {
    if (existing.role === "admin" || existing.role === "master") {
      redirect("/admin/admins?error=already-admin");
    }
    if (existing.status !== "active") {
      redirect("/admin/admins?error=inactive");
    }
    // Do not blindly promote an existing account from a free-text email.
    // Send the master to the director with the account in view.
    redirect(`/admin/contributors?q=${encodeURIComponent(email)}&found=1`);
  }

  let emailSent = false;
  try {
    const result = await createInvitation({
      email,
      role: "admin",
      createdBy: actor.id,
      days: 3,
      note: "Admin invitation",
    });
    emailSent = result.emailSent;
    logAudit({
      actorId: actor.id,
      action: "admin_invited",
      entity: "invitation",
      entityId: result.invitation.id,
      meta: { email, emailSent },
    });
  } catch (error) {
    console.error("[admin/admins] invite failed", error);
    redirect("/admin/admins?error=invite");
  }

  revalidatePath("/admin/admins");
  redirect(`/admin/admins?invited=${emailSent ? "sent" : "email-failed"}`);
}

export async function demoteAdmin(formData: FormData) {
  const actor = await requireMaster();
  const id = String(formData.get("id") ?? "");
  const target = getContributorById(id);
  if (!target) redirect("/admin/admins?error=not-found");
  if (
    target.role === "master" ||
    isMasterEmail(target.email) ||
    target.id === actor.id
  ) {
    redirect("/admin/admins?error=master");
  }

  db.update(contributors)
    .set({
      role: "contributor",
      isAdmin: false,
      totpSecret: null,
      totpEnabledAt: null,
      updatedAt: new Date(),
    })
    .where(eq(contributors.id, target.id))
    .run();

  const notified = await notifyAdminDemoted({
    email: target.email,
    name: target.repName,
    actorEmail: actor.email,
  });

  logAudit({
    actorId: actor.id,
    action: "admin_demoted",
    entity: "contributor",
    entityId: target.id,
    meta: { email: target.email, notified },
  });
  revalidatePath("/admin/admins");
  redirect(`/admin/admins?demoted=1&notified=${notified ? "sent" : "failed"}`);
}

export async function resetAdminTotp(formData: FormData) {
  const actor = await requireMaster();
  const id = String(formData.get("id") ?? "");
  const target = getContributorById(id);
  if (!target) redirect("/admin/admins?error=not-found");
  if (target.role === "master") {
    redirect("/admin/admins?error=master");
  }

  db.update(contributors)
    .set({ totpSecret: null, totpEnabledAt: null, updatedAt: new Date() })
    .where(eq(contributors.id, target.id))
    .run();

  const notified = await notifyTotpReset({
    email: target.email,
    name: target.repName,
    actorEmail: actor.email,
  });

  logAudit({
    actorId: actor.id,
    action: "admin_totp_reset",
    entity: "contributor",
    entityId: target.id,
    meta: { email: target.email, notified },
  });
  revalidatePath("/admin/admins");
  redirect(`/admin/admins?reset=1&notified=${notified ? "sent" : "failed"}`);
}

/**
 * Re-sends the "you are an admin" notice. Useful when the account was
 * promoted before role-change emails existed, or when delivery failed.
 */
export async function resendAdminNotice(formData: FormData) {
  const actor = await requireMaster();
  const id = String(formData.get("id") ?? "");
  const target = getContributorById(id);
  if (
    !target ||
    (target.role !== "admin" && target.role !== "master") ||
    target.status !== "active"
  ) {
    redirect("/admin/admins?error=not-found");
  }

  const notified = await notifyAdminPromoted({
    email: target.email,
    name: target.repName,
    actorEmail: actor.email,
  });

  logAudit({
    actorId: actor.id,
    action: "admin_notice_resent",
    entity: "contributor",
    entityId: target.id,
    meta: { email: target.email, notified },
  });

  revalidatePath("/admin/admins");
  redirect(`/admin/admins?noticed=${notified ? "sent" : "failed"}`);
}
