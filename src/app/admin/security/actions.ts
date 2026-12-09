"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { requireAdminEnrollment } from "@/lib/auth";
import { createSession } from "@/lib/session";
import { decryptTotpSecret, verifyTotpCode } from "@/lib/totp";

export async function enableTotp(formData: FormData) {
  const contributor = await requireAdminEnrollment();
  const code = String(formData.get("code") ?? "");

  if (!contributor.totpSecret) {
    redirect("/admin/security?error=missing");
  }

  let valid = false;
  try {
    valid = await verifyTotpCode(
      decryptTotpSecret(contributor.totpSecret),
      code,
    );
  } catch {
    valid = false;
  }

  if (!valid) {
    logAudit({
      actorId: contributor.id,
      action: "totp_enable_failed",
      entity: "contributor",
      entityId: contributor.id,
    });
    redirect("/admin/security?error=code");
  }

  db.update(contributors)
    .set({ totpEnabledAt: new Date(), updatedAt: new Date() })
    .where(eq(contributors.id, contributor.id))
    .run();

  await createSession({
    contributorId: contributor.id,
    email: contributor.email,
    role: contributor.role,
    totpVerified: true,
  });

  logAudit({
    actorId: contributor.id,
    action: "totp_enabled",
    entity: "contributor",
    entityId: contributor.id,
  });

  redirect("/admin");
}
