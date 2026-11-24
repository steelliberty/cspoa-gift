import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getAllContributions } from "@/lib/contributions";
import { formatCents } from "@/lib/money";
import { methodLabel, statusLabel } from "@/lib/receipt";
import { sendReportNow } from "../actions";

export const metadata = { title: "Contributions" };

export default async function AdminContributionsPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const rows = getAllContributions();

  const now = new Date();
  const previous = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const defaultMonth = `${previous.getUTCFullYear()}-${String(
    previous.getUTCMonth() + 1,
  ).padStart(2, "0")}`;

  const settled = rows.filter((row) => row.contribution.status === "succeeded");
  const total = settled.reduce(
    (sum, row) => sum + row.contribution.amountCents,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Contributions
          </h1>
          <p className="muted mt-1">
            {rows.length} records · {formatCents(total)} settled
          </p>
        </div>
        <a href="/admin/contributions.csv" className="btn-secondary">
          Download CSV
        </a>
      </div>

      {params.report === "sent" ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
          Monthly report sent.
        </div>
      ) : null}
      {params.report === "error" ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          The monthly report could not be sent. Check the email configuration and
          the monthly recipients setting.
        </div>
      ) : null}
      {params.report === "invalid" ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          Choose a valid month.
        </div>
      ) : null}

      <section className="card p-5">
        <h2 className="section-title">Send the monthly activity report now</h2>
        <p className="muted mt-1">
          Emails the selected month&apos;s settled contributions, with a CSV
          attachment, to the monthly recipients in Settings. The scheduled job
          sends the previous month on the 1st.
        </p>
        <form action={sendReportNow} className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="month">
              Month
            </label>
            <input
              id="month"
              name="month"
              type="month"
              className="input"
              defaultValue={defaultMonth}
              required
            />
          </div>
          <button type="submit" className="btn-primary">
            Send report
          </button>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Contributor</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
                <th className="px-4 py-3 text-right font-semibold">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map(({ contribution, contributor }) => (
                <tr key={contribution.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700 dark:text-slate-300">
                    {contribution.occurredOn}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{contributor.repName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{contributor.email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{contribution.description}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{contribution.typeName}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{methodLabel(contribution.method)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{statusLabel(contribution.status)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900 dark:text-slate-100">
                    {formatCents(contribution.amountCents)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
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
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                    No contributions recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
