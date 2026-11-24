import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptActions } from "@/components/receipt-actions";
import { requireContributor } from "@/lib/auth";
import {
  buildReceiptData,
  getContributionWithContributor,
} from "@/lib/contributions";
import { formatCents } from "@/lib/money";
import {
  methodLabel,
  receiptText,
  statusLabel,
} from "@/lib/receipt";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Receipt" };

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await requireContributor();
  const row = getContributionWithContributor(id);

  if (!row) notFound();
  if (row.contributor.id !== viewer.id && !viewer.isAdmin) notFound();
  if (!row.contribution.receiptNumber) notFound();

  const settings = getSettings();
  const data = buildReceiptData(row.contribution, row.contributor);
  const text = receiptText(data, settings.org_name, settings.disclaimer);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/account" className="text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
          ← Back to my account
        </Link>
        <ReceiptActions text={text} />
      </div>

      <article className="card p-8 print:border-0 print:shadow-none">
        <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {settings.org_name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Contribution Receipt</p>
        </header>

        <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Receipt number</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100">{data.receiptNumber}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Date of contribution</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{data.contributedOn}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Payment method</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{methodLabel(data.method)}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Status</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{statusLabel(data.status)}</dd>
          </div>
        </dl>

        <section className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
            Contributor
          </h2>
          <address className="mt-2 text-sm not-italic leading-relaxed text-slate-900 dark:text-slate-100">
            {row.contributor.businessName ? (
              <>
                <div className="font-semibold">{row.contributor.businessName}</div>
              </>
            ) : null}
            <div>{row.contributor.repName}</div>
            <div>{row.contributor.addressLine1}</div>
            {row.contributor.addressLine2 ? (
              <div>{row.contributor.addressLine2}</div>
            ) : null}
            <div>
              {row.contributor.city}, {row.contributor.state}{" "}
              {row.contributor.postalCode}
            </div>
            <div>{row.contributor.country}</div>
            <div>{row.contributor.email}</div>
            <div>{row.contributor.phone}</div>
          </address>
        </section>

        <section className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
            Contribution
          </h2>
          <p className="mt-2 text-sm text-slate-900 dark:text-slate-100">{data.description}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Type: {data.typeName}
            {data.providerRef ? (
              <span className="ml-3 font-mono text-xs">Ref: {data.providerRef}</span>
            ) : null}
          </p>
          <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {formatCents(data.amountCents, data.currency)}
          </p>
        </section>

        <footer className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {settings.disclaimer}
        </footer>
      </article>

      <p className="text-xs text-slate-500 dark:text-slate-400 print:hidden">
        A PDF copy was also emailed to the address above.
      </p>
    </div>
  );
}
