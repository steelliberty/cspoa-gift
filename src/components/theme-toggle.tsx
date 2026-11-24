"use client";

import { useEffect, useState } from "react";

/**
 * The knob position and icon follow the `.dark` class on <html> via CSS, so the
 * visual state is correct before hydration. The small amount of React state is
 * only for accessibility (role="switch" / aria-checked).
 */
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleTheme() {
    const root = document.documentElement;
    const next = root.classList.toggle("dark");
    root.style.colorScheme = next ? "dark" : "light";
    setIsDark(next);

    try {
      localStorage.setItem("cspoa-theme", next ? "dark" : "light");
    } catch {
      // Private browsing or blocked storage: the class still applies for this page.
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
      className="relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-slate-300 bg-slate-100 px-1 transition-colors hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
    >
      <span className="theme-toggle-knob relative h-6 w-6 translate-x-0 rounded-full bg-white shadow-sm transition-transform duration-200 dark:translate-x-6 dark:bg-slate-950">
        <svg
          className="absolute inset-0 m-auto h-3.5 w-3.5 text-amber-500 dark:hidden"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
        </svg>
        <svg
          className="absolute inset-0 m-auto hidden h-3.5 w-3.5 text-slate-200 dark:block"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
        </svg>
      </span>
    </button>
  );
}
