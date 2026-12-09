import { NextResponse, type NextRequest } from "next/server";
import { getContributorById } from "@/lib/auth";
import {
  attachCheckout,
  createContribution,
  finalizeContribution,
  setStripeCustomer,
  updateContributorProfile,
} from "@/lib/contributions";
import { env } from "@/lib/env";
import { parseAmountToCents } from "@/lib/money";
import { getPaymentProvider, isMockPayments } from "@/lib/payments";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { contributionInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in before making a contribution." },
      { status: 401 },
    );
  }

  const contributorRecord = getContributorById(session.contributorId);
  if (!contributorRecord || contributorRecord.status !== "active") {
    return NextResponse.json(
      { error: "Your account is not active. Please sign in again or contact us." },
      { status: 403 },
    );
  }

  const ip = clientIp(req.headers);
  if (!rateLimit(`checkout:${ip}`, 15, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = contributionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const amountCents = parseAmountToCents(input.amount);
  if (!amountCents) {
    return NextResponse.json({ error: "Invalid amount." }, { status: 400 });
  }

  let contributionId: string | null = null;

  try {
    const contributor = updateContributorProfile(contributorRecord.id, {
      businessName: input.businessName,
      repName: input.repName,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      phone: input.phone,
    });

    const contribution = createContribution(
      { ...input, email: contributor.email },
      contributor.id,
    );
    contributionId = contribution.id;

    const base = env.appUrl;
    const mock = isMockPayments();
    const successUrl = mock
      ? `${base}/api/checkout/complete?cid=${contribution.id}`
      : `${base}/api/checkout/complete?cid=${contribution.id}&session_id={CHECKOUT_SESSION_ID}`;

    const provider = getPaymentProvider();
    const result = await provider.createCheckout({
      contributionId: contribution.id,
      contributorId: contributor.id,
      amountCents,
      currency: contribution.currency,
      description: contribution.description,
      email: contributor.email,
      name: contributor.businessName || contributor.repName,
      address: {
        line1: contributor.addressLine1,
        line2: contributor.addressLine2 ?? undefined,
        city: contributor.city,
        state: contributor.state,
        postalCode: contributor.postalCode,
        country: contributor.country,
      },
      customerId: contributor.stripeCustomerId,
      methods: input.methods,
      successUrl,
      cancelUrl: `${base}/contribute?canceled=1`,
    });

    attachCheckout(contribution.id, {
      providerRef: result.providerRef,
      providerCustomerId: result.customerId,
    });

    if (result.customerId && result.customerId !== contributor.stripeCustomerId) {
      setStripeCustomer(contributor.id, result.customerId);
    }

    if (mock) {
      // Local/test mode: settle immediately so the full flow is exercisable.
      await finalizeContribution(contribution.id, {
        status: "succeeded",
        method: input.methods[0] === "ach" ? "ach" : "card",
        providerRef: result.providerRef,
      });
    }

    return NextResponse.json({ redirectUrl: result.redirectUrl });
  } catch (error) {
    console.error("[checkout] failed", error);
    if (contributionId) {
      try {
        await finalizeContribution(contributionId, { status: "failed" });
      } catch {
        // ignore secondary failure
      }
    }
    return NextResponse.json(
      {
        error:
          "We could not start the payment. Please try again, or contact us if the problem continues.",
      },
      { status: 502 },
    );
  }
}
