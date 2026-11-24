import { redirect } from "next/navigation";
import { requireContributor } from "@/lib/auth";
import { env } from "@/lib/env";
import { getPaymentProvider } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const contributor = await requireContributor();

  if (!contributor.stripeCustomerId) {
    redirect("/account?notice=no-payment-method");
  }

  try {
    const provider = getPaymentProvider();
    const url = await provider.createBillingPortalUrl(
      contributor.stripeCustomerId,
      `${env.appUrl}/account`,
    );
    redirect(url);
  } catch (error) {
    console.error("[billing-portal] failed", error);
    redirect("/account?notice=portal-unavailable");
  }
}
