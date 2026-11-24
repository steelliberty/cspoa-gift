import Link from "next/link";
import { requireContributor } from "@/lib/auth";
import {
  getContributorContributions,
  type ContributionWithContributor,
} from "@/lib/contributions";
import { formatCents } from "@/lib/money";
import { methodLabel, statusLabel } from "@/lib/receipt";

export const metadata = { title: "My account" };

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    succeeded: "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200",
    pending: "bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200",
    failed: "bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300",
    refunded: "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300",
    canceled: "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400",
  };
  return (
    <span className={`badge ${styles[status] ?? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>
      {statusLabel(status)}
    </span>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 px-4 py-3 text-sm text-blue-800 dark:text-blue-200">
      {children}
    </div>
  );
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; updated?: string }>;
}) {
  const params = await searchParams;
  const contributor = await requireContributor();
  const rows = getContributorContributions(contributor.id);

  const settled = rows.filter((row) => row.contribution.status === "succeeded");
  const totalCents = settled.reduce(
    (sum, row) => sum + row.contribution.amountCents,
    0,
  );
  const latest = settled[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            My account
          </h1>
          <p className="muted mt-1">
            Signed in as <span className="font-medium text-slate-700 dark:text-slate-300">{contributor.email}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/contribute" className="btn-primary">
            New contribution
          </Link>
          <Link href="/account/profile" className="btn-secondary">
            Edit profile
          </Link>
        </div>
      </div>

      {params.updated === "1" ? <Notice>Your profile was updated.</Notice> : null}
      {params.notice === "no-payment-method" ? (
        <Notice>
          No saved payment method is available yet. Make a contribution first,
          then you can manage a card or bank account here.
        </Notice>
      ) : null}
      {params.notice === "portal-unavailable" ? (
        <Notice>
          The payment portal is temporarily unavailable. Please try again later.
        </Notice>
      ) : null}

      {!contributor.addressLine1 || !contributor.phone ? (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          Your profile is incomplete.{" "}
          <Link href="/account/profile" className="font-semibold underline">
            Add your contact details
          </Link>{" "}
          so receipts are complete.
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total contributed
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatCents(totalCents)}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Contributions
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{settled.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Most recent
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {latest ? latest.contribution.occurredOn : "—"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {latest ? formatCents(latest.contribution.amountCents) : "No contributions yet"}
          </p>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 className="section-title">Contribution history</h2>
            <p className="muted mt-0.5">
              Date, description and amount — like a bank statement.
            </p>
          </div>
          <a href="/account/contributions.csv" className="btn-secondary">
            Download CSV
          </a>
        </div>

        {rows.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No contributions yet.{" "}
            <Link href="/contribute" className="font-semibold text-blue-900 dark:text-blue-400 hover:underline">
              Make your first contribution
            </Link>
            .
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold">Type</th>
                  <th className="px-5 py-3 font-semibold">Method</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Amount</th>
                  <th className="px-5 py-3 text-right font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map(({ contribution }: ContributionWithContributor) => (
                  <tr key={contribution.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700 dark:text-slate-300">
                      {contribution.occurredOn}
                    </td>
                    <td className="px-5 py-3 text-slate-900 dark:text-slate-100">
                      {contribution.description}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                      {contribution.typeName}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                      {methodLabel(contribution.method)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={contribution.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-medium text-slate-900 dark:text-slate-100">
                      {formatCents(contribution.amountCents, contribution.currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {contribution.receiptNumber ? (
                        <Link
                          href={`/receipt/${contribution.id}`}
                          className="font-semibold text-blue-900 dark:text-blue-400 hover:underline"
                        >
                          View
                        </Link>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="section-title">Payment methods and subscriptions</h2>
        <p className="muted mt-1">
          Use the secure Stripe portal to update a card or bank account, download
          invoices, or end a recurring contribution.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/api/billing-portal" className="btn-secondary">
            Manage payment methods
          </a>
          <form action="/auth/logout" method="post">
            <button type="submit" className="btn-danger">
              Sign out
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
