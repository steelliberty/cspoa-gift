import { getSettings } from "@/lib/settings";

export function SiteFooter() {
  const settings = getSettings();

  return (
    <footer className="mt-16 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 print:hidden">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        <p className="font-medium text-slate-600 dark:text-slate-400">{settings.org_legal_name}</p>
        <p className="mt-2 max-w-3xl">{settings.disclaimer}</p>
        <p className="mt-3">
          Need help? Contact the CSPOA office. Payments are processed by Stripe;
          card and bank details are never stored on this site.
        </p>
      </div>
    </footer>
  );
}
