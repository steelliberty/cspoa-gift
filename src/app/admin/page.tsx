import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getAllContributions } from "@/lib/contributions";
import { formatCents } from "@/lib/money";
import { statusLabel } from "@/lib/receipt";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const actor = await requireAdmin();
  const all = getAllContributions();
  const settled = all.filter((row) => row.contribution.status === "succeeded");

  const now = new Date();
  const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const thisMonth = settled.filter((row) =>
    row.contribution.occurredOn.startsWith(ym),
  );

  const totalAll = settled.reduce(
    (sum, row) => sum + row.contribution.amountCents,
    0,
  );
  const totalMonth = thisMonth.reduce(
    (sum, row) => sum + row.contribution.amountCents,
    0,
  );
  const contributors = new Set(all.map((row) => row.contributor.id)).size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Admin
        </h1>
        <p className="muted mt-1">
          Contribution operations for CSPOA. Records are mirrored from Stripe;
          Stripe remains the system of record for money.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            This month
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatCents(totalMonth)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{thisMonth.length} contributions</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            All time
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatCents(totalAll)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{settled.length} contributions</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Contributors
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{contributors}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Pending
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {all.filter((row) => row.contribution.status === "pending").length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Awaiting settlement</p>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/invitations" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Invitations</h2>
          <p className="muted mt-1">Invite contributors and manage one-time signup links.</p>
        </Link>
        <Link href="/admin/contributions" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Contributions</h2>
          <p className="muted mt-1">Review activity, export CSV, send the monthly report.</p>
        </Link>
        <Link href="/admin/types" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Contribution types</h2>
          <p className="muted mt-1">Edit the dropdown options shown on the contribution page.</p>
        </Link>
        <Link href="/admin/settings" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Settings</h2>
          <p className="muted mt-1">Receipt recipients, monthly report recipients, page copy.</p>
        </Link>
        {actor.role === "master" ? (
          <Link href="/admin/contributors" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">Contributors</h2>
            <p className="muted mt-1">Master-only search across accounts; promote with typed-email confirmation.</p>
          </Link>
        ) : null}
        {actor.role === "master" ? (
          <Link href="/admin/admins" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">Admins</h2>
            <p className="muted mt-1">Add or remove admins, reset TOTP, manage master access.</p>
          </Link>
        ) : null}
        <Link href="/admin/audit" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Audit log</h2>
          <p className="muted mt-1">Recent admin, invitation, signup, and authentication events.</p>
        </Link>
        <Link href="/admin/security" className="card p-5 transition hover:border-blue-300 dark:hover:border-blue-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Security &amp; 2FA</h2>
          <p className="muted mt-1">Manage TOTP enrollment for this admin account.</p>
        </Link>
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h2 className="section-title">Recent contributions</h2>
          <Link href="/admin/contributions" className="text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
            View all →
          </Link>
        </div>
        {all.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400">No contributions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Contributor</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {all.slice(0, 8).map(({ contribution, contributor }) => (
                  <tr key={contribution.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700 dark:text-slate-300">
                      {contribution.occurredOn}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{contributor.repName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{contributor.email}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">{contribution.description}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">{statusLabel(contribution.status)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-medium text-slate-900 dark:text-slate-100">
                      {formatCents(contribution.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
