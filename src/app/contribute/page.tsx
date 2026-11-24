import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ContributeForm } from "@/components/contribute-form";
import { db } from "@/db";
import { contributionTypes } from "@/db/schema";
import { getCurrentContributor } from "@/lib/auth";
import { todayIso } from "@/lib/money";
import { isMockPayments } from "@/lib/payments";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Make a contribution" };

export default async function ContributePage({
  searchParams,
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  const params = await searchParams;
  const settings = getSettings();

  const types = db
    .select({ id: contributionTypes.id, name: contributionTypes.name })
    .from(contributionTypes)
    .where(eq(contributionTypes.active, true))
    .orderBy(asc(contributionTypes.sortOrder), asc(contributionTypes.name))
    .all();

  const contributor = await getCurrentContributor();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Make a contribution
          </h1>
          <p className="muted mt-1 max-w-2xl">
            Complete the form below. An account is created automatically so you
            can review this contribution and download your receipt later.
          </p>
        </div>
        <Link href="/account" className="text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
          My account →
        </Link>
      </div>

      <ContributeForm
        types={types}
        allowOther={settings.allow_other_type === "1"}
        defaultDescription={settings.default_description}
        defaultDate={todayIso()}
        disclaimer={settings.disclaimer}
        contributor={
          contributor
            ? {
                email: contributor.email,
                businessName: contributor.businessName,
                repName: contributor.repName,
                addressLine1: contributor.addressLine1,
                addressLine2: contributor.addressLine2,
                city: contributor.city,
                state: contributor.state,
                postalCode: contributor.postalCode,
                country: contributor.country,
                phone: contributor.phone,
              }
            : null
        }
        mock={isMockPayments()}
        canceled={params.canceled === "1"}
      />
    </div>
  );
}
