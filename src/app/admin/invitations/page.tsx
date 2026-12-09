import { requireAdmin } from "@/lib/auth";
import { invitationStatus, listInvitations } from "@/lib/invitations";
import { InviteForm } from "./invite-form";
import {
  resendInvitationAction,
  revokeInvitationAction,
} from "./actions";

export const metadata = { title: "Invitations" };

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
    used: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
    expired: "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
    revoked: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300",
  };
  return (
    <span className={`badge ${styles[status] ?? "bg-slate-100 text-slate-600"}`}>
      {status}
    </span>
  );
}

export default async function AdminInvitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ revoked?: string; resent?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const rows = listInvitations();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Invitations
        </h1>
        <p className="muted mt-1">
          Invite-only onboarding. Each link is bound to one email, single-use,
          and expires.
        </p>
      </div>

      {params.revoked === "1" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Invitation revoked.
        </div>
      ) : null}
      {params.resent === "sent" ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          Invitation resent.
        </div>
      ) : null}
      {params.resent === "email-failed" ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          The new link was created, but the email could not be sent. Create a new
          invitation to copy the link.
        </div>
      ) : null}
      {params.resent === "error" ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          That invitation could not be resent.
        </div>
      ) : null}

      <InviteForm />

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="section-title">Invitation history</h2>
        </div>
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500">
            No invitations yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Expires</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((invitation) => {
                  const status = invitationStatus(invitation);
                  return (
                    <tr key={invitation.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3 text-slate-900 dark:text-slate-100">
                        {invitation.email}
                        {invitation.note ? (
                          <div className="text-xs text-slate-500">
                            {invitation.note}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                        {invitation.role}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400">
                        {invitation.expiresAt.toISOString().slice(0, 10)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <div className="flex justify-end gap-3">
                          {status === "pending" ? (
                            <form action={revokeInvitationAction}>
                              <input type="hidden" name="id" value={invitation.id} />
                              <button
                                type="submit"
                                className="text-sm font-semibold text-red-700 hover:underline dark:text-red-300"
                              >
                                Revoke
                              </button>
                            </form>
                          ) : null}
                          {status !== "used" ? (
                            <form action={resendInvitationAction}>
                              <input type="hidden" name="id" value={invitation.id} />
                              <button
                                type="submit"
                                className="text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400"
                              >
                                Resend
                              </button>
                            </form>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
