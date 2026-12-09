import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import {
  finalizeContribution,
  getContributionWithContributor,
} from "@/lib/contributions";
import { getPaymentProvider } from "@/lib/payments";
import { createSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe (or the mock provider) redirects here after checkout. We verify the
 * payment server-side, confirm the checkout belongs to this contribution,
 * finalize idempotently, sign the contributor in, and send them to the receipt.
 */
export async function GET(req: NextRequest) {
  const cid = req.nextUrl.searchParams.get("cid");
  const sessionId = req.nextUrl.searchParams.get("session_id");

  if (!cid) redirect("/contribute?error=missing");

  const row = getContributionWithContributor(cid);
  if (!row) redirect("/contribute?error=notfound");

  const provider = getPaymentProvider();
  const ref = sessionId || row.contribution.providerRef;

  if (!ref) {
    return new Response("Invalid checkout", { status: 400 });
  }

  try {
    const details = await provider.retrieveCheckout(ref);

    // Never mint a session from a checkout that belongs to another contribution.
    if (details.contributionId && details.contributionId !== cid) {
      console.warn("[checkout/complete] contribution mismatch", {
        cid,
        details: details.contributionId,
      });
      return new Response("Invalid checkout", { status: 400 });
    }

    if (row.contribution.status === "pending") {
      if (details.status === "paid") {
        await finalizeContribution(cid, {
          status: "succeeded",
          providerRef: ref,
          providerCustomerId: row.contribution.providerCustomerId,
        });
      } else if (details.status === "failed") {
        await finalizeContribution(cid, { status: "failed" });
      }
    }
  } catch (error) {
    console.error("[checkout/complete] status check failed", error);
    // Fall through to the success page, which shows the pending/failed state.
  }

  await createSession({
    contributorId: row.contributor.id,
    email: row.contributor.email,
    role: row.contributor.role,
    totpVerified: false,
  });

  redirect(`/contribute/success?cid=${cid}`);
}
