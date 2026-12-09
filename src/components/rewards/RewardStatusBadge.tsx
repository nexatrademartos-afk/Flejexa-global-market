import { classifyRewardStatus, rewardStatusLabel } from "@/lib/q-points";

const STYLES = {
  pending: "border-gold/50 bg-gold-soft text-gold",
  approved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-500",
  cancelled: "border-destructive/40 bg-destructive/10 text-destructive",
  other: "border-border bg-muted text-muted-foreground",
} as const;

/** Readable reward status pill: pending (gold), approved (green), cancelled/rejected/reversed/expired (red). */
export function RewardStatusBadge({ status }: { status: string }) {
  const kind = classifyRewardStatus(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STYLES[kind]}`}
    >
      {rewardStatusLabel(status)}
    </span>
  );
}
