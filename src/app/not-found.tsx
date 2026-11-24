import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl">
      <div className="card p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-900 dark:text-blue-400">
          Not found
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          We couldn&apos;t find that page
        </h1>
        <p className="muted mt-2">
          The link may be incorrect, or the record may belong to a different
          account. Sign in to review your own contributions.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/account" className="btn-primary">
            My account
          </Link>
          <Link href="/contribute" className="btn-secondary">
            Make a contribution
          </Link>
        </div>
      </div>
    </div>
  );
}
