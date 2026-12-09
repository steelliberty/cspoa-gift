"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type AdminNavProps = {
  role: "contributor" | "admin" | "master";
  totpEnabled: boolean;
};

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/invitations", label: "Invitations" },
  { href: "/admin/contributions", label: "Contributions" },
  { href: "/admin/types", label: "Types" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit" },
  { href: "/admin/security", label: "Security" },
];

export function AdminNav({ role, totpEnabled }: AdminNavProps) {
  const pathname = usePathname();
  const isDashboard = pathname === "/admin";
  const isSecurity = pathname === "/admin/security";

  // Before 2FA is enabled the only reachable admin page is the setup page.
  // Keep the shell minimal there so links do not bounce the admin back.
  if (!totpEnabled || isSecurity) {
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {!isDashboard ? (
            <Link href="/admin" className="btn-secondary">
              ← Admin home
            </Link>
          ) : null}
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Admin
          </span>
        </div>
        <Link
          href="/"
          className="text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400"
        >
          View site →
        </Link>
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-3 border-b border-slate-200 pb-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!isDashboard ? (
            <Link href="/admin" className="btn-secondary">
              ← Admin home
            </Link>
          ) : null}
          <span className="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100">
            Admin
          </span>
        </div>
        <Link
          href="/"
          className="text-sm font-semibold text-blue-900 hover:underline dark:text-blue-400"
        >
          View site →
        </Link>
      </div>

      <nav
        aria-label="Admin"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
      >
        {links.map((link) => {
          const active =
            link.href === "/admin"
              ? isDashboard
              : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "font-semibold text-blue-900 dark:text-blue-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
              }
            >
              {link.label}
            </Link>
          );
        })}
        {role === "master" ? (
          <>
            <Link
              href="/admin/contributors"
              aria-current={
                pathname === "/admin/contributors" ? "page" : undefined
              }
              className={
                pathname === "/admin/contributors"
                  ? "font-semibold text-blue-900 dark:text-blue-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
              }
            >
              Contributors
            </Link>
            <Link
              href="/admin/admins"
              aria-current={pathname === "/admin/admins" ? "page" : undefined}
              className={
                pathname === "/admin/admins"
                  ? "font-semibold text-blue-900 dark:text-blue-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
              }
            >
              Admins
            </Link>
          </>
        ) : null}
      </nav>
    </div>
  );
}
