import { useState } from "react";
import { Check, Copy } from "lucide-react";

/**
 * Courier welcome header. Mirrors the Customer Account welcome block
 * (WELCOME BACK | name, FJX ID with copy) so Delivery feels like the same system.
 */
export function CourierWelcome({
  name,
  accountCode,
}: {
  name: string;
  accountCode: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const firstName = name.trim().split(/\s+/)[0] || "Courier";
  const parts = accountCode ? accountCode.match(/^(.*?)(\d+)$/) : null;

  async function copyId() {
    if (!accountCode) return;
    try {
      await navigator.clipboard.writeText(accountCode);
      setCopied(true);
      setCopyError("");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError("Couldn't copy. Please copy your ID manually.");
    }
  }

  return (
    <section className="w-full px-1 py-2 sm:px-2" aria-label="Courier welcome">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300 sm:text-base">
          WELCOME BACK
        </p>
        <span className="text-sm font-medium text-slate-400 sm:text-base">|</span>
        <h1 className="bg-gradient-to-r from-gold via-[#e6d6ad] to-slate-300 bg-clip-text font-display text-[15px] font-extrabold tracking-tight text-transparent sm:text-[17px]">
          {firstName}
        </h1>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border/70 pt-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 sm:text-xs">
            YOUR FJX DELIVERY ID
          </p>
          <p className="mt-1 break-all font-mono text-sm font-bold tracking-wide sm:text-base">
            {accountCode ? (
              parts ? (
                <>
                  <span className="text-slate-300">{parts[1]}</span>
                  <span className="text-gold">{parts[2]}</span>
                </>
              ) : (
                <span className="text-slate-300">{accountCode}</span>
              )
            ) : (
              <span className="text-slate-300">ID unavailable</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copyId()}
          disabled={!accountCode}
          aria-label="Copy your FJX Delivery ID"
          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            copied ? "border-gold text-gold" : "border-slate-400/50 text-slate-300"
          }`}
        >
          {copied ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {copyError && (
        <p role="alert" className="mt-2 text-xs text-red-500">
          {copyError}
        </p>
      )}
    </section>
  );
}
