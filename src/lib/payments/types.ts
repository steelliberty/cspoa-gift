export type PaymentChoice = "card" | "ach";

export type CheckoutInput = {
  contributionId: string;
  contributorId: string;
  amountCents: number;
  currency: string;
  description: string;
  email: string;
  name: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  customerId?: string | null;
  methods: PaymentChoice[];
  successUrl: string;
  cancelUrl: string;
};

export type CheckoutResult = {
  redirectUrl: string;
  providerRef: string;
  customerId?: string;
};

export type CheckoutStatus = "paid" | "pending" | "failed";

export type CheckoutDetails = {
  status: CheckoutStatus;
  /** The contribution this checkout belongs to, when the provider knows it. */
  contributionId: string | null;
};

export interface PaymentProvider {
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
  retrieveCheckout(providerRef: string): Promise<CheckoutDetails>;
  createBillingPortalUrl(customerId: string, returnUrl: string): Promise<string>;
}
