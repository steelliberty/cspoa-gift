import { asc, inArray } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { requireMaster } from "@/lib/auth";
import {
  demoteAdmin,
  inviteAdmin,
  resetAdminTotp,
  resendAdminNotice,
} from "./actions";

export const metadata = { title: "Admins" };

export default async function AdminAdminsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    invited?: string;
    promoted?: string;
    demoted?: string;
    reset?: string;
    notified?: string;
    noticed?: string;
  }>;
}) {
  const actor = await requireMaster();
  const params = await searchParams;

  const admins = db
    .select()
    .from(contributors)
    .where(inArray(contributors.role, ["admin", "master"]))
    .orderBy(asc(contributors.role), asc(contributors.email))
    .all();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Admins
          </h1>
          <p className="muted mt-1">
            Master admin: <strong>{actor.email}</strong>. Admins can manage
            contributions, invitations, and settings; only the master can add or
            remove admins.
          </p>
        </div>
        <Link href="/admin/invitations" className="btn-secondary">
          Invitations
        </Link>
      </div>

      {params.invited === "sent" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Admin invitation sent.
        </div>
      ) : null}
      {params.invited === "email-failed" ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          The invitation exists, but email could not be sent. Create it again
          from the Invitations page to copy the link.
        </div>
      ) : null}
      {params.promoted === "1" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Admin access granted.
        </div>
      ) : null}
      {params.demoted === "1" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Admin access removed and TOTP cleared.
          {params.notified === "sent"
            ? " A notification email was sent to them."
            : params.notified === "failed"
              ? " The change succeeded, but the notification email could not be sent."
              : ""}
        </div>
      ) : null}
      {params.reset === "1" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          TOTP was reset. The admin must re-enroll on next sign-in.
          {params.notified === "sent"
            ? " A notification email was sent to them."
            : params.notified === "failed"
              ? " The reset succeeded, but the notification email could not be sent."
              : ""}
        </div>
      ) : null}
      {params.noticed === "sent" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Admin notice sent.
        </div>
      ) : null}
      {params.noticed === "failed" ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          The notice could not be sent. Check the email configuration and the
          server log.
        </div>
      ) : null}
      {params.error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {params.error === "already-admin"
            ? "That account is already an admin."
            : params.error === "inactive"
              ? "That account is not active."
              : params.error === "not-found"
                ? "No active contributor found with that email."
                : params.error === "master"
                  ? "The master admin cannot be removed or reset here."
                  : "That action could not be completed."}
        </div>
      ) : null}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="section-title">Current admins</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-5 py-3 font-semibold">Email</th>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">2FA</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {admins.map((admin) => {
                const isMaster = admin.role === "master";
                const isSelf = admin.id === actor.id;
                return (
                  <tr key={admin.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3 text-slate-900 dark:text-slate-100">
                      {admin.email}
                      {isSelf ? (
                        <span className="ml-2 text-xs text-slate-500">(you)</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`badge ${
                          isMaster
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {admin.role}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                      {admin.totpEnabledAt ? "Enabled" : "Not enrolled"}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                      {admin.status}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {!isMaster ? (
                        <div className="flex justify-end gap-3">
                          {!isSelf ? (
                            <form action={resendAdminNotice}>
                              <input type="hidden" name="id" value={admin.id} />
                              <button
                                type="submit"
                                className="text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400"
                              >
                                Send notice
                              </button>
                            </form>
                          ) : null}
                          <form action={resetAdminTotp}>
                            <input type="hidden" name="id" value={admin.id} />
                            <button
                              type="submit"
                              className="text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400"
                            >
                              Reset 2FA
                            </button>
                          </form>
                          <form action={demoteAdmin}>
                            <input type="hidden" name="id" value={admin.id} />
                            <button
                              type="submit"
                              className="text-sm font-semibold text-red-700 hover:underline dark:text-red-300"
                            >
                              Remove admin
                            </button>
                          </form>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          Bootstrap master
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="section-title">Invite an admin</h2>
          <p className="muted mt-1">
            Creates an emailed invitation; the recipient signs up and enrolls
            TOTP.
          </p>
          <form action={inviteAdmin} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
              <label className="label" htmlFor="invite-admin-email">
                Email
              </label>
              <input
                id="invite-admin-email"
                name="email"
                type="email"
                className="input"
                required
              />
            </div>
            <button type="submit" className="btn-primary">
              Invite admin
            </button>
          </form>
        </section>

        <section className="card p-6">
          <h2 className="section-title">Promote an existing contributor</h2>
          <p className="muted mt-1">
            Use the master-only contributor search. You will see the exact
            account and must type its email to confirm the promotion.
          </p>
          <Link href="/admin/contributors" className="btn-secondary mt-4">
            Find a contributor
          </Link>
        </section>
      </div>
    </div>
  );
}
