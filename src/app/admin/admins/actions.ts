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
    db.update(contributors)
      .set({ role: "admin", isAdmin: true, updatedAt: new Date() })
      .where(eq(contributors.id, existing.id))
      .run();
    logAudit({
      actorId: actor.id,
      action: "admin_promoted",
      entity: "contributor",
      entityId: existing.id,
      meta: { email },
    });
    revalidatePath("/admin/admins");
    redirect("/admin/admins?promoted=1");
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

export async function promoteAdmin(formData: FormData) {
  const actor = await requireMaster();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const target = getContributorByEmail(email);
  if (!target || target.status !== "active") {
    redirect("/admin/admins?error=not-found");
  }
  if (target.role === "master") {
    redirect("/admin/admins?error=master");
  }
  if (target.role === "admin") {
    redirect("/admin/admins?error=already-admin");
  }

  db.update(contributors)
    .set({ role: "admin", isAdmin: true, updatedAt: new Date() })
    .where(eq(contributors.id, target.id))
    .run();
  logAudit({
    actorId: actor.id,
    action: "admin_promoted",
    entity: "contributor",
    entityId: target.id,
    meta: { email },
  });
  revalidatePath("/admin/admins");
  redirect("/admin/admins?promoted=1");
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
  logAudit({
    actorId: actor.id,
    action: "admin_demoted",
    entity: "contributor",
    entityId: target.id,
    meta: { email: target.email },
  });
  revalidatePath("/admin/admins");
  redirect("/admin/admins?demoted=1");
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
  logAudit({
    actorId: actor.id,
    action: "admin_totp_reset",
    entity: "contributor",
    entityId: target.id,
    meta: { email: target.email },
  });
  revalidatePath("/admin/admins");
  redirect("/admin/admins?reset=1");
}
