import Link from "next/link";
import { getCurrentContributor } from "@/lib/auth";
import { getContributionWithContributor } from "@/lib/contributions";
import { formatCents } from "@/lib/money";
import { methodLabel } from "@/lib/receipt";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Contribution received" };

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ cid?: string }>;
}) {
  const params = await searchParams;
  const cid = typeof params.cid === "string" ? params.cid : "";
  const row = cid ? getContributionWithContributor(cid) : null;
  const settings = getSettings();
  const viewer = await getCurrentContributor();

  const allowed =
    row !== null &&
    viewer !== null &&
    (row.contributor.id === viewer.id || viewer.isAdmin);

  if (!row || !allowed) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Contribution not available
          </h1>
          <p className="muted mt-2">
            {viewer
              ? "This contribution belongs to a different account. Sign in with the email used for the contribution, or check the receipt emailed to you."
              : "Sign in with the email used for the contribution to view its receipt and history."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/account" className="btn-primary">
              My account
            </Link>
            <Link href="/login" className="btn-secondary">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { contribution, contributor } = row;
  const succeeded = contribution.status === "succeeded";
  const pending = contribution.status === "pending";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div
        className={`rounded-xl border p-6 shadow-sm ${
          succeeded
            ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40"
            : pending
              ? "border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40"
              : "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40"
        }`}
      >
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {succeeded
            ? "Thank you — your contribution is complete."
            : pending
              ? "Your payment is processing."
              : "Your payment was not completed."}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {succeeded
            ? `A receipt has been emailed to ${contributor.email} and to the CSPOA office. You can also download or copy it below.`
            : pending
              ? "ACH bank transfers can take several business days to settle. We will email your receipt as soon as the payment clears."
              : "No money was collected. You can return to the form and try again."}
        </p>
      </div>

      <div className="card p-6">
        <h2 className="section-title">Contribution summary</h2>
        <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Date</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{contribution.occurredOn}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Amount</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">
              {formatCents(contribution.amountCents, contribution.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Type</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{contribution.typeName}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Method</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">
              {methodLabel(contribution.method)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-500 dark:text-slate-400">Description</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">{contribution.description}</dd>
          </div>
          {contribution.receiptNumber ? (
            <div className="sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">Receipt number</dt>
              <dd className="font-mono text-sm text-slate-900 dark:text-slate-100">
                {contribution.receiptNumber}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="flex flex-wrap gap-3">
        {succeeded ? (
          <>
            <Link href={`/receipt/${contribution.id}`} className="btn-primary">
              View / print receipt
            </Link>
            <a href={`/receipt/${contribution.id}/pdf`} className="btn-secondary">
              Download PDF
            </a>
          </>
        ) : null}
        <Link href="/account" className="btn-secondary">
          Go to my account
        </Link>
        <Link href="/contribute" className="btn-secondary">
          Make another contribution
        </Link>
      </div>

      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{settings.disclaimer}</p>
    </div>
  );
}
