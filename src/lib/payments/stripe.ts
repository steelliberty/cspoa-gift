import Stripe from "stripe";
import { env } from "../env";
import type {
  CheckoutDetails,
  CheckoutInput,
  CheckoutResult,
  PaymentProvider,
} from "./types";

let client: Stripe | null = null;

function stripe(): Stripe {
  if (!client) {
    client = new Stripe(env.stripeSecretKey);
  }
  return client;
}

/** Used by the webhook route to verify signatures. */
export function getStripeClient(): Stripe {
  return stripe();
}

export class StripeProvider implements PaymentProvider {
  readonly name = "stripe";

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    const api = stripe();

    let customerId = input.customerId ?? undefined;
    if (!customerId) {
      const customer = await api.customers.create({
        email: input.email,
        name: input.name,
        description: `CSPOA contributor ${input.contributorId}`,
        address: {
          line1: input.address.line1,
          line2: input.address.line2 || undefined,
          city: input.address.city,
          state: input.address.state,
          postal_code: input.address.postalCode,
          country: input.address.country,
        },
        metadata: { contributorId: input.contributorId },
      });
      customerId = customer.id;
    }

    const methods = input.methods;
    const allowedPaymentMethodTypes =
      methods.includes("ach") && methods.includes("card")
        ? ["card", "us_bank_account"]
        : methods.includes("ach")
          ? ["us_bank_account"]
          : ["card"];

    const session = await api.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      client_reference_id: input.contributionId,
      line_items: [
        {
          quantity: 1,
          price_data: env.stripeProductId
            ? {
                currency: input.currency,
                unit_amount: input.amountCents,
                product: env.stripeProductId,
              }
            : {
                currency: input.currency,
                unit_amount: input.amountCents,
                product_data: {
                  name: "CSPOA Contribution",
                  description: `${input.description} — Not a tax-deductible donation.`.slice(
                    0,
                    500,
                  ),
                },
              },
        },
      ],
      allowed_payment_method_types: allowedPaymentMethodTypes,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      metadata: {
        contributionId: input.contributionId,
        contributorId: input.contributorId,
      },
      payment_intent_data: {
        metadata: {
          contributionId: input.contributionId,
          contributorId: input.contributorId,
        },
        description: input.description.slice(0, 250),
      },
      custom_text: {
        submit: {
          message:
            "This is a contribution, not a tax-deductible donation.",
        },
      },
    });

    if (!session.url) {
      throw new Error("Stripe did not return a checkout URL");
    }

    return {
      redirectUrl: session.url,
      providerRef: session.id,
      customerId,
    };
  }

  async retrieveCheckout(providerRef: string): Promise<CheckoutDetails> {
    const session = await stripe().checkout.sessions.retrieve(providerRef);
    const status =
      session.payment_status === "paid"
        ? "paid"
        : session.status === "expired"
          ? "failed"
          : "pending";

    return {
      status,
      contributionId:
        session.metadata?.contributionId ??
        session.client_reference_id ??
        null,
    };
  }

  async createBillingPortalUrl(
    customerId: string,
    returnUrl: string,
  ): Promise<string> {
    const session = await stripe().billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return session.url;
  }
}
