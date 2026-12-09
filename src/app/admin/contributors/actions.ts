"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import {
  getContributorById,
  normalizeEmail,
  requireMaster,
} from "@/lib/auth";
import { notifyAdminPromoted } from "@/lib/role-notify";

export async function promoteContributor(formData: FormData) {
  const actor = await requireMaster();
  const id = String(formData.get("id") ?? "");
  const confirmEmail = String(formData.get("confirmEmail") ?? "");

  const target = getContributorById(id);
  if (!target) redirect("/admin/contributors?error=notfound");

  const back = `/admin/contributors?q=${encodeURIComponent(target.email)}`;

  if (normalizeEmail(confirmEmail) !== target.email) {
    redirect(`${back}&error=confirm`);
  }
  if (target.status !== "active") {
    redirect(`${back}&error=inactive`);
  }
  if (target.role !== "contributor") {
    redirect(`${back}&error=already`);
  }

  db.update(contributors)
    .set({ role: "admin", isAdmin: true, updatedAt: new Date() })
    .where(eq(contributors.id, target.id))
    .run();

  const notified = await notifyAdminPromoted({
    email: target.email,
    name: target.repName,
    actorEmail: actor.email,
  });

  logAudit({
    actorId: actor.id,
    action: "admin_promoted",
    entity: "contributor",
    entityId: target.id,
    meta: { email: target.email, via: "contributors_search", notified },
  });

  revalidatePath("/admin/admins");
  revalidatePath("/admin/contributors");
  redirect(`${back}&promoted=1&notified=${notified ? "sent" : "failed"}`);
}
