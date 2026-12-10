"use client";

import { useState } from "react";
import { formatCents } from "@/lib/money";

type TypeOption = { id: string; name: string };

type ContributorPrefill = {
  email: string;
  businessName: string | null;
  repName: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
} | null;

type Props = {
  types: TypeOption[];
  allowOther: boolean;
  defaultDescription: string;
  defaultDate: string;
  disclaimer: string;
  contributor: ContributorPrefill;
  emailReadOnly?: boolean;
  mock: boolean;
  canceled: boolean;
  minAmountCents: number;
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
  email: string;
  typeId: string;
  typeOther: string;
  occurredOn: string;
  amount: string;
  description: string;
  method: "card" | "ach";
  agree: boolean;
};

const PRESETS = [1, 5, 10, 25, 50, 100, 250, 500, 1000];

function FieldError({
  errors,
  name,
}: {
  errors: Record<string, string[] | undefined>;
  name: string;
}) {
  const message = errors[name]?.[0];
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{message}</p>;
}

export function ContributeForm({
  types,
  allowOther,
  defaultDescription,
  defaultDate,
  disclaimer,
  contributor,
  emailReadOnly = false,
  mock,
  canceled,
  minAmountCents,
}: Props) {
  const presets = PRESETS.filter((preset) => preset * 100 >= minAmountCents);
  const [values, setValues] = useState<FormState>({
    businessName: contributor?.businessName ?? "",
    repName: contributor?.repName ?? "",
    addressLine1: contributor?.addressLine1 ?? "",
    addressLine2: contributor?.addressLine2 ?? "",
    city: contributor?.city ?? "",
    state: contributor?.state ?? "",
    postalCode: contributor?.postalCode ?? "",
    country: contributor?.country ?? "US",
    phone: contributor?.phone ?? "",
    email: contributor?.email ?? "",
    typeId: types[0]?.id ?? (allowOther ? "other" : ""),
    typeOther: "",
    occurredOn: defaultDate,
    amount: "",
    description: defaultDescription,
    method: "card",
    agree: false,
  });
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, methods: [values.method] }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string[] | undefined>;
        redirectUrl?: string;
      };

      if (!response.ok || !data.redirectUrl) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setErrors(data.fieldErrors ?? {});
        setSubmitting(false);
        return;
      }

      window.location.assign(data.redirectUrl);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {mock ? (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <strong>Test mode.</strong> Payments are simulated. No money will
          move and no card or bank details are collected.
        </div>
      ) : null}

      {canceled ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
          Payment was canceled. Your details have been kept below so you can try
          again.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <section className="card p-6">
        <h2 className="section-title">Contributor information</h2>
        <p className="muted mt-1">
          This is the name and address that will appear on your receipt.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="businessName">
              Business / organization name <span className="text-slate-400 dark:text-slate-500">(optional)</span>
            </label>
            <input
              id="businessName"
              className="input"
              value={values.businessName}
              onChange={(e) => update("businessName", e.target.value)}
              autoComplete="organization"
            />
            <FieldError errors={errors} name="businessName" />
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
            <FieldError errors={errors} name="repName" />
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
            <FieldError errors={errors} name="addressLine1" />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="addressLine2">
              Address line 2 <span className="text-slate-400 dark:text-slate-500">(optional)</span>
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
            <FieldError errors={errors} name="city" />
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
              <FieldError errors={errors} name="state" />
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
              <FieldError errors={errors} name="postalCode" />
            </div>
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
            <FieldError errors={errors} name="phone" />
          </div>

          <div>
            <label className="label" htmlFor="email">
              Email of responsible party
            </label>
            <input
              id="email"
              className="input"
              type="email"
              value={values.email}
              onChange={(e) => update("email", e.target.value)}
              autoComplete="email"
              readOnly={emailReadOnly}
              required
            />
            {emailReadOnly ? (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                This is the verified email on your account.
              </p>
            ) : null}
            <FieldError errors={errors} name="email" />
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Contribution details</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="typeId">
              Contribution type
            </label>
            <select
              id="typeId"
              className="input"
              value={values.typeId}
              onChange={(e) => update("typeId", e.target.value)}
              required
            >
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
              {allowOther ? <option value="other">Other…</option> : null}
            </select>
            <FieldError errors={errors} name="typeId" />
          </div>

          {values.typeId === "other" ? (
            <div>
              <label className="label" htmlFor="typeOther">
                Describe the contribution type
              </label>
              <input
                id="typeOther"
                className="input"
                value={values.typeOther}
                onChange={(e) => update("typeOther", e.target.value)}
                required
              />
              <FieldError errors={errors} name="typeOther" />
            </div>
          ) : null}

          <div>
            <label className="label" htmlFor="occurredOn">
              Date of contribution
            </label>
            <input
              id="occurredOn"
              className="input"
              type="date"
              value={values.occurredOn}
              max={defaultDate}
              onChange={(e) => update("occurredOn", e.target.value)}
              required
            />
            <FieldError errors={errors} name="occurredOn" />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">
              Contribution description
            </label>
            <input
              id="description"
              className="input"
              value={values.description}
              onChange={(e) => update("description", e.target.value)}
              maxLength={500}
              required
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              This appears on your receipt and on the monthly activity report.
            </p>
            <FieldError errors={errors} name="description" />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="amount">
              Contribution amount
            </label>
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
              Minimum {formatCents(minAmountCents)}.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500 dark:text-slate-400">
                  $
                </span>
                <input
                  id="amount"
                  className="input w-40 pl-7"
                  inputMode="decimal"
                  placeholder={(minAmountCents / 100).toFixed(2)}
                  value={values.amount}
                  onChange={(e) => update("amount", e.target.value)}
                  required
                />
              </div>
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => update("amount", String(preset))}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    values.amount === String(preset)
                      ? "border-blue-900 dark:border-blue-500 bg-blue-900 dark:bg-blue-600 text-white"
                      : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  ${preset}
                </button>
              ))}
            </div>
            <FieldError errors={errors} name="amount" />
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Payment method</h2>
        <p className="muted mt-1">
          Card and bank details are entered on Stripe&apos;s secure page and are
          never stored by CSPOA.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition ${
              values.method === "card"
                ? "border-blue-900 dark:border-blue-500 ring-2 ring-blue-100 dark:ring-blue-900/50"
                : "border-slate-300 dark:border-slate-700"
            }`}
          >
            <input
              type="radio"
              name="method"
              value="card"
              checked={values.method === "card"}
              onChange={() => update("method", "card")}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Card
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Visa, Mastercard, American Express, Discover
              </span>
            </span>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition ${
              values.method === "ach"
                ? "border-blue-900 dark:border-blue-500 ring-2 ring-blue-100 dark:ring-blue-900/50"
                : "border-slate-300 dark:border-slate-700"
            }`}
          >
            <input
              type="radio"
              name="method"
              value="ach"
              checked={values.method === "ach"}
              onChange={() => update("method", "ach")}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                ACH bank transfer
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                US bank account. Settlement can take several business days.
              </span>
            </span>
          </label>
        </div>
        <FieldError errors={errors} name="methods" />

        <label className="mt-6 flex items-start gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-600 dark:text-slate-400">
          <input
            type="checkbox"
            checked={values.agree}
            onChange={(e) => update("agree", e.target.checked)}
            className="mt-1"
            required
          />
          <span>
            I understand that {disclaimer}
          </span>
        </label>
        <FieldError errors={errors} name="agree" />
      </section>

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          You will be redirected to Stripe to complete payment.
        </p>
        <button
          type="submit"
          className="btn-primary"
          disabled={submitting}
        >
          {submitting ? "Starting secure payment…" : "Continue to secure payment"}
        </button>
      </div>
    </form>
  );
}
