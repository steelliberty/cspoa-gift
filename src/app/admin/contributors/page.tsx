import { desc, like, or, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { requireMaster } from "@/lib/auth";
import { promoteContributor } from "./actions";

export const metadata = { title: "Contributors" };

export default async function AdminContributorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    error?: string;
    promoted?: string;
    notified?: string;
    found?: string;
  }>;
}) {
  await requireMaster();
  const params = await searchParams;
  const qRaw = typeof params.q === "string" ? params.q.trim() : "";
  const q = qRaw.slice(0, 100);
  const likeQ = `%${q}%`;

  const rows = db
    .select()
    .from(contributors)
    .where(
      q
        ? or(
            like(contributors.email, likeQ),
            like(contributors.repName, likeQ),
            like(contributors.businessName, likeQ),
          )
        : sql`1 = 1`,
    )
    .orderBy(desc(contributors.createdAt))
    .limit(50)
    .all();

  const all = db.select().from(contributors).all();
  const counts = {
    total: all.length,
    admins: all.filter((c) => c.role === "admin" || c.role === "master").length,
    pending: all.filter((c) => c.status === "pending").length,
    disabled: all.filter((c) => c.status === "disabled").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Contributors
          </h1>
          <p className="muted mt-1">
            Master-only directory. Search by email, name, or business. Promotion
            requires typing the exact email and is written to the audit log.
          </p>
        </div>
        <Link href="/admin/admins" className="btn-secondary">
          Manage admins
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.total}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Admins
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.admins}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Pending
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.pending}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Disabled
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.disabled}
          </p>
        </div>
      </section>

      {params.promoted === "1" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Contributor promoted to admin.
          {params.notified === "sent"
            ? " A notification email was sent to them."
            : params.notified === "failed"
              ? " The promotion succeeded, but the notification email could not be sent."
              : ""}
        </div>
      ) : null}
      {params.found === "1" ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          That email already has an active contributor account. Review the
          matching record below and promote it with confirmation.
        </div>
      ) : null}
      {params.error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {params.error === "confirm"
            ? "The confirmation email did not match. Nothing was changed."
            : params.error === "inactive"
              ? "That account is not active, so it cannot be promoted."
              : params.error === "already"
                ? "That account is already an admin."
                : "No matching contributor was found."}
        </div>
      ) : null}

      <form action="/admin/contributors" method="get" className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-64 flex-1">
          <label className="label" htmlFor="q">
            Search
          </label>
          <input
            id="q"
            name="q"
            className="input"
            defaultValue={q}
            placeholder="Email, name, or business"
            autoComplete="off"
          />
        </div>
        <button type="submit" className="btn-primary">
          Search
        </button>
        {q ? (
          <Link href="/admin/contributors" className="btn-secondary">
            Clear
          </Link>
        ) : null}
      </form>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="section-title">
            {q ? `Results for “${q}”` : "Recent accounts"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing {rows.length} of {counts.total} accounts
          </p>
        </div>
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400">
            No matching accounts.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Name / business</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Verified</th>
                  <th className="px-4 py-3 font-semibold">2FA</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((contributor) => (
                  <tr key={contributor.id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {contributor.email}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      <div>{contributor.repName || "—"}</div>
                      {contributor.businessName ? (
                        <div className="text-xs">{contributor.businessName}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`badge ${
                          contributor.role === "master"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200"
                            : contributor.role === "admin"
                              ? "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {contributor.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {contributor.status}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {contributor.emailVerifiedAt ? "Yes" : "No"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {contributor.totpEnabledAt ? "On" : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {contributor.role === "contributor" &&
                      contributor.status === "active" ? (
                        <details className="text-left">
                          <summary className="cursor-pointer text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400">
                            Promote…
                          </summary>
                          <form
                            action={promoteContributor}
                            className="mt-2 w-64 space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                          >
                            <input type="hidden" name="id" value={contributor.id} />
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              Type <strong>{contributor.email}</strong> to confirm.
                            </p>
                            <input
                              name="confirmEmail"
                              className="input"
                              placeholder={contributor.email}
                              autoComplete="off"
                              required
                            />
                            <button type="submit" className="btn-primary w-full">
                              Promote to admin
                            </button>
                          </form>
                        </details>
                      ) : contributor.role === "admin" ||
                        contributor.role === "master" ? (
                        <Link
                          href="/admin/admins"
                          className="text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400"
                        >
                          Manage admin
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {contributor.status === "pending"
                            ? "Awaiting verification"
                            : "Not promotable"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        This page is master-only. Administrators cannot see the full directory or
        promote accounts. Every promotion is recorded in the audit log.
      </p>
    </div>
  );
}
