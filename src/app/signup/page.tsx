import Link from "next/link";
import { SignupForm } from "@/components/signup-form";
import { validateInvitation } from "@/lib/invitations";

export const metadata = {
  title: "Create your account",
  robots: { index: false, follow: false },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const params = await searchParams;
  const invite = typeof params.invite === "string" ? params.invite : "";

  if (!invite) {
    return (
      <div className="mx-auto max-w-md">
        <div className="card p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Redeem your invitation
          </h1>
          <p className="muted mt-2">
            Enter the invitation token from your email. If you do not have one,
            contact the CSPOA office.
          </p>
          <form action="/signup" method="get" className="mt-5 space-y-3">
            <div>
              <label className="label" htmlFor="invite">
                Invitation token
              </label>
              <input
                id="invite"
                name="invite"
                className="input"
                autoComplete="off"
                required
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Continue
            </button>
          </form>
          <p className="mt-5 border-t border-slate-200 pt-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-blue-900 hover:underline dark:text-blue-400">
              Sign in
            </Link>
            .
          </p>
        </div>
      </div>
    );
  }

  const result = validateInvitation(invite);
  if (!result.ok) {
    return (
      <div className="mx-auto max-w-md">
        <div className="card p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Invitation unavailable
          </h1>
          <p className="muted mt-2">
            {result.reason === "used"
              ? "This invitation has already been used. If you already created an account, sign in instead."
              : result.reason === "expired"
                ? "This invitation has expired. Ask CSPOA to send a new one."
                : result.reason === "revoked"
                  ? "This invitation was revoked. Ask CSPOA to send a new one."
                  : "This invitation link is not valid. Ask CSPOA to send a new one."}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link href="/login" className="btn-primary">
              Sign in
            </Link>
            <Link href="/" className="btn-secondary">
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Create your contribution account
        </h1>
        <p className="muted mt-1 max-w-2xl">
          Your invitation is tied to <strong>{result.invitation.email}</strong>.
          After you verify by email, you will be signed in and can contribute.
        </p>
      </div>
      <SignupForm
        invite={invite}
        email={result.invitation.email}
        role={result.invitation.role}
      />
    </div>
  );
}
