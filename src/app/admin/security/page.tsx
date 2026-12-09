import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { requireAdminEnrollment } from "@/lib/auth";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  totpKeyUri,
  totpQrDataUrl,
} from "@/lib/totp";
import { enableTotp } from "./actions";

export const metadata = { title: "Admin security" };

export default async function AdminSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  let contributor = await requireAdminEnrollment();

  if (contributor.totpEnabledAt) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Two-factor authentication is on
          </h1>
          <p className="muted mt-2">
            This admin account requires a 6-digit authenticator code after the
            email sign-in link.
          </p>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
            If you lose your authenticator, the master admin can reset TOTP for
            your account from Admin → Admins.
          </p>
        </div>
      </div>
    );
  }

  if (!contributor.totpSecret) {
    const secret = generateTotpSecret();
    const encrypted = encryptTotpSecret(secret);
    db.update(contributors)
      .set({ totpSecret: encrypted, updatedAt: new Date() })
      .where(eq(contributors.id, contributor.id))
      .run();
    contributor = {
      ...contributor,
      totpSecret: encrypted,
    };
  }

  const encryptedSecret = contributor.totpSecret;
  if (!encryptedSecret) {
    throw new Error("TOTP secret missing");
  }
  const secret = decryptTotpSecret(encryptedSecret);
  const uri = totpKeyUri(contributor.email, secret);
  const qr = await totpQrDataUrl(uri);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Set up two-factor authentication
        </h1>
        <p className="muted mt-1">
          Admin accounts require TOTP. Scan the QR code with an authenticator
          app, then enter the current 6-digit code.
        </p>
      </div>

      {params.error === "code" ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          That code was not valid. Check the time on your device and try again.
        </div>
      ) : null}

      <div className="card p-6">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt="Authenticator QR code"
            width={240}
            height={240}
            className="rounded-lg bg-white p-2"
          />
          <div className="min-w-0 text-sm text-slate-600 dark:text-slate-400">
            <p className="font-medium text-slate-900 dark:text-slate-100">
              Can&apos;t scan the code?
            </p>
            <p className="mt-1">Enter this secret manually:</p>
            <code className="mt-2 block break-all rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              {secret}
            </code>
            <p className="mt-3 text-xs">
              Keep this secret private. The code changes every 30 seconds.
            </p>
          </div>
        </div>

        <form action={enableTotp} className="mt-6 flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="code">
              6-digit code
            </label>
            <input
              id="code"
              name="code"
              className="input w-40 font-mono tracking-widest"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
            />
          </div>
          <button type="submit" className="btn-primary">
            Enable 2FA
          </button>
        </form>
      </div>
    </div>
  );
}
