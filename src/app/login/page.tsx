import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Sign in
        </h1>
        <p className="muted mt-2">
          Enter the email address associated with your contribution and we will
          send a one-time sign-in link.
        </p>

        {params.error === "expired" ? (
          <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            That sign-in link has expired or was already used. Request a new one
            below.
          </div>
        ) : null}
        {params.error === "noaccount" ? (
          <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            No contributor account was found for that email. Accounts are
            invitation-only; ask CSPOA for an invitation.
          </div>
        ) : null}
        {params.error === "disabled" ? (
          <div className="mt-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            This account is disabled. Please contact CSPOA.
          </div>
        ) : null}
        {params.error === "unverified" ? (
          <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            This account is waiting for email verification. Use the verification
            link from your invitation email.
          </div>
        ) : null}

        <div className="mt-6">
          <LoginForm />
        </div>

        <p className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-4 text-sm text-slate-600 dark:text-slate-400">
          Have an invitation?{" "}
          <Link href="/signup" className="font-semibold text-blue-900 dark:text-blue-400 hover:underline">
            Create your account
          </Link>
          . Accounts are invite-only.
        </p>
      </div>
    </div>
  );
}
