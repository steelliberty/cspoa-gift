"use client";

import { useState } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setState("sending");

    try {
      const response = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        devUrl?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not send the sign-in link.");
        setState("idle");
        return;
      }

      setDevUrl(data.devUrl ?? null);
      setState("sent");
    } catch {
      setError("Network error. Please try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
          If an account can be used with <strong>{email}</strong>, a sign-in
          link is on its way. The link expires in 15 minutes.
        </div>

        {devUrl ? (
          <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-900 dark:text-amber-200">
            <p className="font-semibold">Development mode — email is not configured.</p>
            <a className="mt-2 inline-block break-all font-medium underline" href={devUrl}>
              Open the sign-in link
            </a>
          </div>
        ) : null}

        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setState("idle");
            setDevUrl(null);
          }}
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <div>
        <label className="label" htmlFor="email">
          Email address
        </label>
        <input
          id="email"
          type="email"
          className="input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
      </div>

      <button type="submit" className="btn-primary w-full" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        We use a one-time link instead of a password. No password to remember or
        reset.
      </p>
    </form>
  );
}
