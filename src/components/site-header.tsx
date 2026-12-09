import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSession } from "@/lib/session";

export async function SiteHeader() {
  const session = await getSession();

  return (
    <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 print:hidden">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="flex items-center gap-3">
          <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg ring-1 ring-slate-200/70 dark:ring-slate-700/70">
            <Image
              src="/cspoa-logo-light.png"
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 object-contain dark:hidden"
              priority
            />
            <Image
              src="/cspoa-logo-dark.png"
              alt=""
              width={44}
              height={44}
              className="hidden h-11 w-11 object-contain dark:block"
              priority
            />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100">
              CSPOA
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">Contributions</span>
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/contribute"
            className="rounded-lg px-3 py-2 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Contribute
          </Link>
          {session ? (
            <>
              <Link
                href="/account"
                className="rounded-lg px-3 py-2 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                My account
              </Link>
              {session.isAdmin ? (
                <Link
                  href="/admin"
                  className="rounded-lg px-3 py-2 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Admin
                </Link>
              ) : null}
              <form action="/auth/logout" method="post">
                <button
                  type="submit"
                  className="rounded-lg px-3 py-2 font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-blue-900 dark:bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-800 dark:hover:bg-blue-500"
            >
              Sign in
            </Link>
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
