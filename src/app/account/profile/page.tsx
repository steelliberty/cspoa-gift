import Link from "next/link";
import { requireContributor } from "@/lib/auth";
import { updateProfile } from "../actions";

export const metadata = { title: "Edit profile" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; welcome?: string }>;
}) {
  const params = await searchParams;
  const contributor = await requireContributor();

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link href="/account" className="text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
          ← Back to my account
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Contributor profile
        </h1>
        <p className="muted mt-1">
          These details appear on your receipts. Your sign-in email cannot be
          changed here.
        </p>
      </div>

      {params.welcome === "1" ? (
        <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 px-4 py-3 text-sm text-blue-800 dark:text-blue-200">
          Welcome. Please complete your profile so future receipts are accurate.
        </div>
      ) : null}

      {params.error === "invalid" ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          Please complete all required fields.
        </div>
      ) : null}

      <form action={updateProfile} className="card space-y-4 p-6">
        <div>
          <label className="label" htmlFor="email">
            Sign-in email
          </label>
          <input id="email" className="input" value={contributor.email} disabled />
        </div>

        <div>
          <label className="label" htmlFor="businessName">
            Business / organization name <span className="text-slate-400 dark:text-slate-500">(optional)</span>
          </label>
          <input
            id="businessName"
            name="businessName"
            className="input"
            defaultValue={contributor.businessName ?? ""}
            autoComplete="organization"
          />
        </div>

        <div>
          <label className="label" htmlFor="repName">
            Contributor or responsible / authorized representative
          </label>
          <input
            id="repName"
            name="repName"
            className="input"
            defaultValue={contributor.repName}
            autoComplete="name"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="addressLine1">
            Street address
          </label>
          <input
            id="addressLine1"
            name="addressLine1"
            className="input"
            defaultValue={contributor.addressLine1}
            autoComplete="address-line1"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="addressLine2">
            Address line 2 <span className="text-slate-400 dark:text-slate-500">(optional)</span>
          </label>
          <input
            id="addressLine2"
            name="addressLine2"
            className="input"
            defaultValue={contributor.addressLine2 ?? ""}
            autoComplete="address-line2"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="city">
              City
            </label>
            <input
              id="city"
              name="city"
              className="input"
              defaultValue={contributor.city}
              autoComplete="address-level2"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="state">
              State
            </label>
            <input
              id="state"
              name="state"
              className="input"
              defaultValue={contributor.state}
              autoComplete="address-level1"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="postalCode">
              ZIP
            </label>
            <input
              id="postalCode"
              name="postalCode"
              className="input"
              defaultValue={contributor.postalCode}
              autoComplete="postal-code"
              required
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="country">
              Country (2-letter)
            </label>
            <input
              id="country"
              name="country"
              className="input"
              defaultValue={contributor.country}
              autoComplete="country"
              maxLength={2}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              Business contact phone
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              className="input"
              defaultValue={contributor.phone}
              autoComplete="tel"
              required
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Link href="/account" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn-primary">
            Save profile
          </button>
        </div>
      </form>
    </div>
  );
}
