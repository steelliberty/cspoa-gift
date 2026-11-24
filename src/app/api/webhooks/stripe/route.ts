import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paymentEvents } from "@/db/schema";
import {
  finalizeContribution,
  getContributionByPaymentRef,
} from "@/lib/contributions";
import { env } from "@/lib/env";
import { getStripeClient } from "@/lib/payments/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!env.stripeWebhookSecret) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET is not configured");
    return new Response("Webhook not configured", { status: 500 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const payload = await req.text();
  let event: Stripe.Event;

  try {
    event = getStripeClient().webhooks.constructEvent(
      payload,
      signature,
      env.stripeWebhookSecret,
    );
  } catch (error) {
    console.error("[webhook] signature verification failed", error);
    return new Response("Invalid signature", { status: 400 });
  }

  // Idempotency: Stripe retries, and the success redirect may have already
  // finalized the same contribution.
  const inserted = db
    .insert(paymentEvents)
    .values({
      stripeEventId: event.id,
      type: event.type,
      payload,
    })
    .onConflictDoNothing()
    .returning()
    .all();

  if (inserted.length === 0) return new Response("ok", { status: 200 });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const cid = session.metadata?.contributionId;
        if (!cid) break;
        if (session.payment_status === "paid") {
          const paymentIntent =
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : session.payment_intent?.id;
          await finalizeContribution(cid, {
            status: "succeeded",
            providerRef: session.id,
            providerPaymentRef: paymentIntent ?? null,
            providerCustomerId:
              typeof session.customer === "string"
                ? session.customer
                : session.customer?.id ?? null,
          });
        }
        // Unpaid at this point means ACH is still processing; wait for
        // checkout.session.async_payment_succeeded.
        break;
      }

      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        const cid = session.metadata?.contributionId;
        if (!cid) break;
        const paymentIntent =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id;
        await finalizeContribution(cid, {
          status: "succeeded",
          providerRef: session.id,
          providerPaymentRef: paymentIntent ?? null,
          providerCustomerId:
            typeof session.customer === "string"
              ? session.customer
              : session.customer?.id ?? null,
        });
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const cid = session.metadata?.contributionId;
        if (cid) await finalizeContribution(cid, { status: "failed" });
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        const cid = session.metadata?.contributionId;
        if (cid) await finalizeContribution(cid, { status: "canceled" });
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntent =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : charge.payment_intent?.id;
        if (!paymentIntent) break;
        const contribution = getContributionByPaymentRef(paymentIntent);
        if (contribution) {
          await finalizeContribution(contribution.id, { status: "refunded" });
        }
        break;
      }

      default:
        break;
    }
  } catch (error) {
    console.error(`[webhook] failed handling ${event.type}`, error);
    // Returning 500 tells Stripe to retry. The event row remains, so the next
    // delivery is treated as a duplicate and skipped — remove it first.
    db.delete(paymentEvents)
      .where(eq(paymentEvents.stripeEventId, event.id))
      .run();
    return new Response("Handler error", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
