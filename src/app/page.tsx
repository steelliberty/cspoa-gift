import Image from "next/image";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export default async function HomePage() {
  const settings = getSettings();
  const session = await getSession();

  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <Image
          src="/cspoa-banner.png"
          alt="CSPOA — Uphold, Defend, Protect, Serve"
          width={1920}
          height={300}
          sizes="(max-width: 1152px) 100vw, 1152px"
          className="h-auto w-full"
          priority
        />
        <div className="grid gap-8 p-8 sm:p-12 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-900 dark:text-blue-400">
              {settings.org_name}
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
              Contribute securely. Keep your own record.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              {settings.page_intro}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {session ? (
                <>
                  <Link href="/contribute" className="btn-primary">
                    Make a contribution
                  </Link>
                  <Link href="/account" className="btn-secondary">
                    Go to my account
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-primary">
                    Sign in to contribute
                  </Link>
                  <Link href="/signup" className="btn-secondary">
                    Redeem invitation
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-6 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            <p className="font-semibold text-slate-900 dark:text-slate-100">What you can do here</p>
            <ul className="mt-3 space-y-2">
              <li>• Make a one-time contribution by card or ACH.</li>
              <li>• Download or copy a receipt immediately.</li>
              <li>• Review your contribution history and export it as CSV.</li>
              <li>• Update your payment method or end a subscription.</li>
            </ul>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Card and bank details are handled by Stripe and are never stored
              on this site.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">New contribution</h2>
          <p className="muted mt-2">
            Enter your contributor information, choose a type and amount, and pay
            by card or ACH on one page.
          </p>
          <Link href={session ? "/contribute" : "/login"} className="mt-4 inline-block text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
            {session ? "Start a contribution →" : "Sign in to contribute →"}
          </Link>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Your history</h2>
          <p className="muted mt-2">
            See every contribution as a bank-style statement: date, description,
            amount and status. Download the same view as CSV.
          </p>
          <Link href={session ? "/account" : "/login"} className="mt-4 inline-block text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
            {session ? "Open my account →" : "Sign in →"}
          </Link>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Manage payment</h2>
          <p className="muted mt-2">
            Update a card or bank account, download invoices, or cancel a
            recurring contribution through the secure Stripe portal.
          </p>
          <Link href={session ? "/account" : "/login"} className="mt-4 inline-block text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
            Manage payments →
          </Link>
        </div>
      </section>

      <section className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-5 text-sm leading-relaxed text-amber-900 dark:text-amber-200">
        <strong>Please note:</strong> {settings.disclaimer}
      </section>
    </div>
  );
}
