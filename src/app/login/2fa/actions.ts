"use server";

import { redirect } from "next/navigation";
import { logAudit } from "@/lib/audit";
import { getContributorById, markContributorLogin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  clearTwoFactorChallenge,
  createSession,
  getTwoFactorChallenge,
} from "@/lib/session";
import { decryptTotpSecret, verifyTotpCode } from "@/lib/totp";

export async function verifyTwoFactor(formData: FormData) {
  const contributorId = await getTwoFactorChallenge();
  if (!contributorId) redirect("/login");

  if (!rateLimit(`2fa:${contributorId}`, 8, 10 * 60_000)) {
    redirect("/login/2fa?error=locked");
  }

  const contributor = getContributorById(contributorId);
  if (!contributor || !contributor.totpEnabledAt) redirect("/login");

  const code = String(formData.get("code") ?? "");
  let valid = false;
  try {
    valid = await verifyTotpCode(decryptTotpSecret(contributor.totpSecret ?? ""), code);
  } catch {
    valid = false;
  }

  if (!valid) {
    logAudit({
      actorId: contributor.id,
      action: "2fa_failed",
      entity: "contributor",
      entityId: contributor.id,
    });
    redirect("/login/2fa?error=code");
  }

  await clearTwoFactorChallenge();
  await createSession({
    contributorId: contributor.id,
    email: contributor.email,
    role: contributor.role,
    totpVerified: true,
  });
  markContributorLogin(contributor.id);
  logAudit({
    actorId: contributor.id,
    action: "2fa_success",
    entity: "contributor",
    entityId: contributor.id,
  });

  redirect("/admin");
}
