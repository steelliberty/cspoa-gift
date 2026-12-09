import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import {
  consumeMagicLink,
  activateContributor,
  findContributorForLogin,
  getContributorByEmail,
  markContributorLogin,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isAdminRole } from "@/lib/roles";
import {
  createSession,
  createTwoFactorChallenge,
} from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const result = await consumeMagicLink(token);

  if (!result) redirect("/login?error=expired");

  const { email, purpose } = result;

  if (purpose === "signup") {
    activateContributor(email);
  }

  const contributor =
    purpose === "signup"
      ? getContributorByEmail(email)
      : findContributorForLogin(email);

  if (!contributor) redirect("/login?error=noaccount");
  if (contributor.status === "disabled") redirect("/login?error=disabled");

  markContributorLogin(contributor.id);
  logAudit({
    actorId: contributor.id,
    action: purpose === "signup" ? "signup_verify" : "login",
    entity: "contributor",
    entityId: contributor.id,
  });

  if (isAdminRole(contributor.role)) {
    if (contributor.totpEnabledAt) {
      await createTwoFactorChallenge(contributor.id);
      redirect("/login/2fa");
    }

    await createSession({
      contributorId: contributor.id,
      email: contributor.email,
      role: contributor.role,
      totpVerified: false,
    });
    redirect("/admin/security");
  }

  await createSession({
    contributorId: contributor.id,
    email: contributor.email,
    role: "contributor",
    totpVerified: false,
  });

  redirect(purpose === "signup" ? "/contribute" : "/account");
}
