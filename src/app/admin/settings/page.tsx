import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { saveSettings } from "../actions";

export const metadata = { title: "Settings" };

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const settings = getSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="muted mt-1">
          These values are stored in the app database and can be changed at any
          time.
        </p>
      </div>

      {params.saved === "1" ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
          Settings saved.
        </div>
      ) : null}

      <form action={saveSettings} className="card space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="org_name">
              Display name
            </label>
            <input
              id="org_name"
              name="org_name"
              className="input"
              defaultValue={settings.org_name}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="org_legal_name">
              Legal name (footer)
            </label>
            <input
              id="org_legal_name"
              name="org_legal_name"
              className="input"
              defaultValue={settings.org_legal_name}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="page_intro">
            Contribution page intro
          </label>
          <textarea
            id="page_intro"
            name="page_intro"
            className="input min-h-24"
            defaultValue={settings.page_intro}
          />
        </div>

        <div>
          <label className="label" htmlFor="default_description">
            Default contribution description
          </label>
          <input
            id="default_description"
            name="default_description"
            className="input"
            defaultValue={settings.default_description}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Prefills the description field. Contributors can edit it; the value
            is snapshotted on each contribution.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="disclaimer">
            Contribution statement / disclaimer
          </label>
          <textarea
            id="disclaimer"
            name="disclaimer"
            className="input min-h-24"
            defaultValue={settings.disclaimer}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Shown on the site, the contribution form, receipts and reports.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="receipt_recipients">
              Receipt email recipients
            </label>
            <textarea
              id="receipt_recipients"
              name="receipt_recipients"
              className="input min-h-24"
              defaultValue={settings.receipt_recipients}
              placeholder="office@cspoa.org, treasurer@cspoa.org"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              One per line or comma separated. The contributor always receives a
              copy.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="monthly_recipients">
              Monthly report recipients
            </label>
            <textarea
              id="monthly_recipients"
              name="monthly_recipients"
              className="input min-h-24"
              defaultValue={settings.monthly_recipients}
              placeholder="owner@cspoa.org, bookkeeper@cspoa.org"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Receives the previous month&apos;s activity with a CSV attachment.
            </p>
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            name="allow_other_type"
            defaultChecked={settings.allow_other_type === "1"}
            className="mt-1"
          />
          <span>
            Allow an <strong>Other…</strong> contribution type so contributors
            can free-type a type not in the list.
          </span>
        </label>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary">
            Save settings
          </button>
        </div>
      </form>
    </div>
  );
}
