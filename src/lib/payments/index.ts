import { env } from "../env";
import { MockProvider } from "./mock";
import { StripeProvider } from "./stripe";
import type { PaymentProvider } from "./types";

let instance: PaymentProvider | null = null;

/**
 * Payment providers are resolved in one place so Square/PayPal can be added
 * later without touching the contribution flow.
 */
export function getPaymentProvider(): PaymentProvider {
  if (!instance) {
    instance = env.paymentsMock ? new MockProvider() : new StripeProvider();
  }
  return instance;
}

export function isMockPayments(): boolean {
  return getPaymentProvider().name === "mock";
}

export type { PaymentProvider, PaymentChoice } from "./types";
