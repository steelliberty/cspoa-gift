import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import {
  consumeMagicLink,
  findOrCreateContributor,
  isProfileComplete,
} from "@/lib/auth";
import { createSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const email = await consumeMagicLink(token);

  if (!email) redirect("/login?error=expired");

  const contributor = await findOrCreateContributor(email);
  await createSession({
    contributorId: contributor.id,
    email: contributor.email,
    isAdmin: contributor.isAdmin,
  });

  if (contributor.isAdmin) redirect("/admin");
  if (!isProfileComplete(contributor)) redirect("/account/profile?welcome=1");
  redirect("/account");
}
