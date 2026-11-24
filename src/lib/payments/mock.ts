import type {
  CheckoutDetails,
  CheckoutInput,
  CheckoutResult,
  PaymentProvider,
} from "./types";

/**
 * Local/test provider. No network calls and no money moves; the checkout route
 * marks the contribution paid and continues to the success page.
 */
export class MockProvider implements PaymentProvider {
  readonly name = "mock";

  async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    return {
      redirectUrl: input.successUrl,
      providerRef: `mock_${input.contributionId}`,
    };
  }

  async retrieveCheckout(providerRef: string): Promise<CheckoutDetails> {
    return {
      status: "paid",
      contributionId: providerRef.startsWith("mock_")
        ? providerRef.slice("mock_".length)
        : null,
    };
  }

  async createBillingPortalUrl(
    _customerId: string,
    returnUrl: string,
  ): Promise<string> {
    return returnUrl;
  }
}
