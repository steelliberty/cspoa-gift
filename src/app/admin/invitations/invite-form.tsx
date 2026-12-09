"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function InviteForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"contributor" | "admin">("contributor");
  const [days, setDays] = useState("3");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLink(null);
    setSending(true);

    try {
      const response = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          role,
          days: Number(days) || 3,
          note,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        url?: string;
        emailSent?: boolean;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not create the invitation.");
        setSending(false);
        return;
      }

      setLink(data.url ?? null);
      setEmailSent(data.emailSent === true);
      setEmail("");
      setNote("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="card p-6">
      <h2 className="section-title">Invite a contributor</h2>
      <p className="muted mt-1">
        Creates a one-time, email-bound signup link valid for the selected
        number of days.
      </p>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="invite-email">
            Email address
          </label>
          <input
            id="invite-email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="invite-role">
            Role
          </label>
          <select
            id="invite-role"
            className="input"
            value={role}
            onChange={(e) =>
              setRole(e.target.value === "admin" ? "admin" : "contributor")
            }
          >
            <option value="contributor">Contributor</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="invite-days">
            Valid for (days)
          </label>
          <input
            id="invite-days"
            type="number"
            className="input"
            min={1}
            max={30}
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="invite-note">
            Note <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="invite-note"
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <button type="submit" className="btn-primary" disabled={sending}>
            {sending ? "Creating…" : "Create invitation"}
          </button>
        </div>
      </form>

      {link ? (
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {emailSent
              ? "Invitation email sent. You can also copy the link:"
              : "Email could not be sent. Copy this link and deliver it securely:"}
          </p>
          <code className="mt-2 block break-all rounded bg-white p-2 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
            {link}
          </code>
          <button type="button" className="btn-secondary mt-3" onClick={copyLink}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
