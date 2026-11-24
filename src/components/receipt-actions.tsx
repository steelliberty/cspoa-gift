"use client";

import { useState } from "react";

export function ReceiptActions({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" className="btn-secondary" onClick={copy}>
        {copied ? "Copied" : "Copy receipt text"}
      </button>
      <button type="button" className="btn-secondary" onClick={() => window.print()}>
        Print
      </button>
    </div>
  );
}
