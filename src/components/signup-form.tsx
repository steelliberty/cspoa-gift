"use client";

import { useState } from "react";

type Props = {
  invite: string;
  email: string;
  role: "contributor" | "admin";
};

type FormState = {
  businessName: string;
  repName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
};

const initial: FormState = {
  businessName: "",
  repName: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "US",
  phone: "",
};

export function SignupForm({ invite, email, role }: Props) {
  const [values, setValues] = useState<FormState>(initial);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setSending(true);

    try {
      const response = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite, ...values }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string[] | undefined>;
        devUrl?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not create the account.");
        setFieldErrors(data.fieldErrors ?? {});
        setSending(false);
        return;
      }

      setDevUrl(data.devUrl ?? null);
      setSent(true);
      setSending(false);
    } catch {
      setError("Network error. Please try again.");
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="card p-8">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Check your email
        </h1>
        <p className="muted mt-2">
          We sent a verification link to <strong>{email}</strong>. Open it to
          finish creating your account.
        </p>
        {devUrl ? (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="font-semibold">Development mode — email is not configured.</p>
            <a className="mt-2 inline-block break-all font-medium underline" href={devUrl}>
              Open the verification link
            </a>
          </div>
        ) : null}
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          The link expires in 15 minutes and can be used once.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <section className="card p-6">
        <h2 className="section-title">Account</h2>
        <p className="muted mt-1">
          Your email is set by the invitation. Complete the details that will
          appear on receipts.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="email">
              Invited email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              value={email}
              readOnly
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              This address is locked to the invitation. Role: {role}.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="businessName">
              Business / organization name{" "}
              <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="businessName"
              className="input"
              value={values.businessName}
              onChange={(e) => update("businessName", e.target.value)}
              autoComplete="organization"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="repName">
              Contributor or responsible / authorized representative
            </label>
            <input
              id="repName"
              className="input"
              value={values.repName}
              onChange={(e) => update("repName", e.target.value)}
              autoComplete="name"
              required
            />
            {fieldErrors.repName?.[0] ? (
              <p className="mt-1 text-xs font-medium text-red-600">
                {fieldErrors.repName[0]}
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="addressLine1">
              Street address
            </label>
            <input
              id="addressLine1"
              className="input"
              value={values.addressLine1}
              onChange={(e) => update("addressLine1", e.target.value)}
              autoComplete="address-line1"
              required
            />
            {fieldErrors.addressLine1?.[0] ? (
              <p className="mt-1 text-xs font-medium text-red-600">
                {fieldErrors.addressLine1[0]}
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="addressLine2">
              Address line 2 <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="addressLine2"
              className="input"
              value={values.addressLine2}
              onChange={(e) => update("addressLine2", e.target.value)}
              autoComplete="address-line2"
            />
          </div>

          <div>
            <label className="label" htmlFor="city">
              City
            </label>
            <input
              id="city"
              className="input"
              value={values.city}
              onChange={(e) => update("city", e.target.value)}
              autoComplete="address-level2"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="state">
                State
              </label>
              <input
                id="state"
                className="input"
                value={values.state}
                onChange={(e) => update("state", e.target.value)}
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
                className="input"
                value={values.postalCode}
                onChange={(e) => update("postalCode", e.target.value)}
                autoComplete="postal-code"
                required
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="country">
              Country (2-letter)
            </label>
            <input
              id="country"
              className="input"
              value={values.country}
              onChange={(e) => update("country", e.target.value.toUpperCase())}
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
              className="input"
              type="tel"
              value={values.phone}
              onChange={(e) => update("phone", e.target.value)}
              autoComplete="tel"
              required
            />
            {fieldErrors.phone?.[0] ? (
              <p className="mt-1 text-xs font-medium text-red-600">
                {fieldErrors.phone[0]}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={sending}>
          {sending ? "Creating account…" : "Create account and verify email"}
        </button>
      </div>
    </form>
  );
}
