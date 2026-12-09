"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import {
  resendInvitation,
  revokeInvitation,
} from "@/lib/invitations";

export async function revokeInvitationAction(formData: FormData) {
  const actor = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/invitations");

  revokeInvitation(id);
  logAudit({
    actorId: actor.id,
    action: "invitation_revoked",
    entity: "invitation",
    entityId: id,
  });
  revalidatePath("/admin/invitations");
  redirect("/admin/invitations?revoked=1");
}

export async function resendInvitationAction(formData: FormData) {
  const actor = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/invitations");

  let emailSent = false;
  try {
    const result = await resendInvitation(id);
    emailSent = result.emailSent;
  } catch (error) {
    console.error("[invitations] resend failed", error);
    redirect("/admin/invitations?resent=error");
  }

  logAudit({
    actorId: actor.id,
    action: "invitation_resent",
    entity: "invitation",
    entityId: id,
    meta: { emailSent },
  });
  revalidatePath("/admin/invitations");
  redirect(`/admin/invitations?resent=${emailSent ? "sent" : "email-failed"}`);
}
