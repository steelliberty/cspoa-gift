import Link from "next/link";
import { redirect } from "next/navigation";
import { getContributorById } from "@/lib/auth";
import { getTwoFactorChallenge } from "@/lib/session";
import { verifyTwoFactor } from "./actions";

export const metadata = { title: "Two-factor authentication" };

export default async function TwoFactorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const contributorId = await getTwoFactorChallenge();
  if (!contributorId) redirect("/login");

  const contributor = getContributorById(contributorId);
  if (!contributor || !contributor.totpEnabledAt) redirect("/login");

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Two-factor authentication
        </h1>
        <p className="muted mt-2">
          Enter the 6-digit code from your authenticator app for{" "}
          <strong>{contributor.email}</strong>.
        </p>

        {params.error === "code" ? (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            That code was not valid. Try the current code.
          </div>
        ) : null}
        {params.error === "locked" ? (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            Too many attempts. Wait a few minutes and try again.
          </div>
        ) : null}

        <form action={verifyTwoFactor} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="code">
              Authenticator code
            </label>
            <input
              id="code"
              name="code"
              className="input font-mono text-lg tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            Verify and continue
          </button>
        </form>

        <p className="mt-5 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Lost your authenticator? Ask the master admin to reset TOTP for your
          account.{" "}
          <Link href="/login" className="font-semibold text-blue-900 hover:underline dark:text-blue-400">
            Use a different account
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
