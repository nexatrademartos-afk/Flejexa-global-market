import type { ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export function SectionHeader({
  title,
  description,
  onRefresh,
  refreshing,
}: {
  title: string;
  description?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-xl font-bold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold hover:border-gold/50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      )}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="break-words">{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-2 min-h-10 font-semibold underline">
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function SuccessBox({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
    >
      {children}
    </p>
  );
}

export function CardSkeleton({ count = 2, label = "Loading" }: { count?: number; label?: string }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}

export function EmptyCard({
  icon,
  title,
  body,
  children,
}: {
  icon?: ReactNode;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="surface rounded-2xl border border-dashed p-8 text-center">
      {icon && <div className="mx-auto flex justify-center text-gold">{icon}</div>}
      <h3 className="mt-3 font-bold">{title}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}

export function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="surface rounded-2xl border p-4">
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        {icon} {label}
      </p>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

const STATUS_TONES: Record<string, string> = {
  active: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  approved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  verified: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  credited: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  pending: "border-gold/40 bg-gold/10 text-gold",
  rejected: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400",
  suspended: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400",
};

export function StatusPill({ value }: { value: string | null | undefined }) {
  const key = (value || "").toLowerCase();
  const label = value
    ? value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
    : "Not available";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_TONES[key] ?? "border-border text-muted-foreground"}`}
    >
      {label}
    </span>
  );
}
