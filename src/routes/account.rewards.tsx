import { BRAND } from "@/lib/brand";
import type { ReactNode } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { AccountPage, SignedOutBanner, accountHead } from "@/components/AccountPage";
import { PlannedBadge } from "@/components/states";
import { RewardStatusBadge } from "@/components/rewards/RewardStatusBadge";
import { useQPoints } from "@/hooks/use-q-points";
import {
  Q_POINT_VALUE_ZAR,
  classifyRewardStatus,
  formatPoints,
  formatZar,
  pendingTotals,
  recordCreditZar,
  type RewardRecord,
} from "@/lib/q-points";
import {
  ArrowRight,
  Clock3,
  Gift,
  History,
  Info,
  Loader2,
  Megaphone,
  PiggyBank,
  RefreshCw,
  ShieldCheck,
  TicketPercent,
  Wallet,
} from "lucide-react";

export const Route = createFileRoute("/account/rewards")({
  head: accountHead(
    "Q Points & Rewards",
    `Your ${BRAND.shortName} Q Points balance, pending rewards and reward history.`,
  ),
  component: RewardsPage,
});

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Date unavailable";
  return d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });
}

/** Customer-facing label for a reward: public order reference, never an internal UUID. */
function rewardTitle(record: RewardRecord): string {
  if (record.orderReference) return `Order ${record.orderReference}`;
  if (record.orderId) return "Order reference unavailable";
  return record.reason?.trim() || "Q Points reward";
}

function RewardsPage() {
  const { loading, refreshing, signedOut, error, data, refresh } = useQPoints();

  const v2 = data?.v2 ?? [];
  const pendingRecords = v2.filter((r) => classifyRewardStatus(r.status) === "pending");
  const pending = pendingTotals(v2);

  return (
    <AccountPage
      title="Q Points & Rewards"
      intro={`${BRAND.shortName} shopping credit earned on verified, delivered orders.`}
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={refresh}
            disabled={loading || refreshing}
            className="btn btn-outline inline-flex min-h-10 items-center gap-2 text-sm disabled:opacity-60"
            aria-label="Refresh Q Points"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {signedOut && <SignedOutBanner />}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {/* A. Available balance */}
        <section
          aria-labelledby="qp-available"
          className="rounded-2xl bg-ink p-5 text-ink-foreground sm:p-6"
          aria-busy={loading}
        >
          <div className="flex items-center justify-between">
            <h2
              id="qp-available"
              className="text-xs font-semibold uppercase tracking-widest text-gold"
            >
              Available Q Points
            </h2>
            <Gift className="h-5 w-5 text-gold" aria-hidden="true" />
          </div>

          {loading ? (
            <div className="mt-3 flex items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-gold" aria-hidden="true" />
              <span className="text-sm opacity-80">Loading your balance…</span>
            </div>
          ) : signedOut ? (
            <p className="mt-3 text-sm opacity-80">Sign in to see your Q Points.</p>
          ) : data?.summaryError || !data?.summary ? (
            <p role="alert" className="mt-3 text-sm text-ink-foreground/80">
              Your available balance couldn't be loaded right now. Please refresh to try again.
            </p>
          ) : (
            <>
              <p className="mt-3 font-display text-4xl font-bold tracking-tight">
                {data.summary.totalPoints.toLocaleString("en-ZA")}{" "}
                <span className="text-lg font-normal text-gold">Q Points</span>
              </p>
              <p className="mt-1 text-sm text-ink-foreground/80">
                Worth{" "}
                <strong className="text-ink-foreground">
                  {formatZar(data.summary.shoppingCreditZar)}
                </strong>{" "}
                in {BRAND.shortName} shopping credit
              </p>
            </>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-gold/30 bg-black/10 p-3">
              <p className="text-xs text-ink-foreground/70">Pending Q Points</p>
              <p className="mt-1 text-lg font-bold">
                {loading ? "…" : data?.v2Error ? "Unavailable" : formatPoints(pending.points)}
              </p>
              <p className="text-xs text-ink-foreground/70">
                Not included in your available balance
              </p>
            </div>
            <div className="rounded-xl border border-gold/30 bg-black/10 p-3">
              <p className="text-xs text-ink-foreground/70">Carry-forward</p>
              <p className="mt-1 text-lg font-bold">
                {loading
                  ? "…"
                  : data?.summary && !data.summaryError
                    ? formatZar(data.summary.carryForwardZar)
                    : "Unavailable"}
              </p>
              <p className="text-xs text-ink-foreground/70">
                Spending toward your next Q Point, not credit
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-ink-foreground/70">
            Only approved Q Points count toward your available balance. Q Points are shopping credit
            and can't be withdrawn as cash.
          </p>
        </section>

        {/* C. Carry-forward */}
        <Section icon={<PiggyBank className="h-4 w-4" />} title="Carry-forward" id="qp-carry">
          <p className="text-sm">
            Current approved carry-forward:{" "}
            <strong>
              {loading
                ? "Loading…"
                : data?.summary && !data.summaryError
                  ? formatZar(data.summary.carryForwardZar)
                  : "Unavailable"}
            </strong>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            When an order doesn't land exactly on a R20 step, the remainder carries forward in
            complete R10 increments and is added to your next eligible purchase. Amounts below R10
            are discarded. Carry-forward is spending progress, not shopping credit, so it isn't
            added to your available balance.
          </p>
        </Section>

        {/* B. Pending rewards */}
        <Section icon={<Clock3 className="h-4 w-4" />} title="Pending rewards" id="qp-pending">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Pending Q Points can't be spent yet. They become available once your order is delivered,
            the handover is verified, payment is confirmed and the reward is approved.
          </p>
          {loading ? (
            <LoadingLine label="Checking pending rewards…" />
          ) : data?.v2Error ? (
            <ErrorLine message="Pending rewards couldn't be loaded. Please refresh to try again." />
          ) : pendingRecords.length === 0 ? (
            <EmptyLine message="You have no pending rewards right now. Rewards from new qualifying orders appear here while they're being verified." />
          ) : (
            <ul className="mt-3 space-y-2">
              {pendingRecords.map((r) => (
                <li key={r.id} className="rounded-xl border border-gold/30 bg-gold-soft/40 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{rewardTitle(r)}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Ordered {formatDate(r.createdAt)}
                      </p>
                    </div>
                    <RewardStatusBadge status={r.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-bold">{formatPoints(r.points)}</p>
                    <p className="text-xs text-muted-foreground">
                      Estimated credit {formatZar(recordCreditZar(r))}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Not available to spend until approved.
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* D. Q Points history */}
        <Section icon={<History className="h-4 w-4" />} title="Q Points history" id="qp-history">
          {loading ? (
            <LoadingLine label="Loading history…" />
          ) : data?.v2Error ? (
            <ErrorLine message="Your Q Points history couldn't be loaded. Please refresh to try again." />
          ) : v2.length === 0 ? (
            <EmptyLine message="No Q Points activity yet. Rewards from eligible purchases will appear here." />
          ) : (
            <RewardList records={v2} />
          )}
        </Section>

        {/* F. Promotional Q Points */}
        <Section
          icon={<Megaphone className="h-4 w-4" />}
          title="Promotional Q Points"
          id="qp-promos"
        >
          <EmptyLine message="There are no active Q Points promotions right now. Genuine promotions will appear here when they're available." />
        </Section>

        {/* G. How Q Points work */}
        <Section icon={<Info className="h-4 w-4" />} title="How Q Points work" id="qp-how">
          <ul className="space-y-2 text-sm">
            <li>
              <strong>Earn:</strong> every complete R20 of eligible merchandise spending earns 1 Q
              Point.
            </li>
            <li>
              <strong>Value:</strong> 1 Q Point = {formatZar(Q_POINT_VALUE_ZAR)} shopping credit, so
              5 Q Points = {formatZar(Q_POINT_VALUE_ZAR * 5)}.
            </li>
            <li>
              <strong>Carry-forward:</strong> leftover spending carries forward only in complete R10
              steps. Anything below R10 is discarded.
            </li>
            <li>
              <strong>Pending then approved:</strong> a reward is pending when you place a
              qualifying order. It's approved after delivery is confirmed, the handover is verified
              and payment is verified.
            </li>
            <li>
              <strong>Cancelled orders:</strong> rewards on cancelled orders never become available
              credit.
            </li>
            <li>
              <strong>Not cash:</strong> Q Points are {BRAND.shortName} shopping credit and can't be
              withdrawn.
            </li>
          </ul>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[22rem] text-left text-xs">
              <caption className="mb-2 text-left text-xs font-semibold text-muted-foreground">
                Worked examples of the earning rule
              </caption>
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th scope="col" className="py-2 pr-2 font-medium">
                    Eligible spend
                  </th>
                  <th scope="col" className="py-2 pr-2 font-medium">
                    Carry-forward in
                  </th>
                  <th scope="col" className="py-2 pr-2 font-medium">
                    Q Points
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Carry-forward out
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[
                  ["R119", "R0", "5", "R10"],
                  ["R119", "R10", "6", "R0"],
                  ["R90", "R0", "4", "R10"],
                  ["R110", "R10", "6", "R0"],
                ].map((row) => (
                  <tr key={row.join("-")}>
                    {row.map((cell, i) => (
                      <td key={i} className="py-2 pr-2">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {/* H. Redemption information */}
        <Section
          icon={<ShieldCheck className="h-4 w-4" />}
          title="Using your Q Points"
          id="qp-redeem"
        >
          <p className="text-sm">
            Your available Q Points are worth {formatZar(Q_POINT_VALUE_ZAR)} each in{" "}
            {BRAND.shortName} shopping credit.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Spending Q Points at checkout isn't available in the app yet, so there's nothing to
            redeem here for now. Q Points can't be exchanged for cash.
          </p>
        </Section>

        {/* E. Legacy Rewards */}
        <Section icon={<Gift className="h-4 w-4" />} title="Legacy Rewards" id="qp-legacy">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Rewards from the earlier programme are kept here for your records. They are separate
            from Q Points and aren't included in your Q Points balance.
          </p>
          {loading ? (
            <LoadingLine label="Loading legacy rewards…" />
          ) : data?.legacyError ? (
            <ErrorLine message="Legacy rewards couldn't be loaded. Please refresh to try again." />
          ) : (data?.legacy.length ?? 0) === 0 ? (
            <EmptyLine message="You have no legacy rewards." />
          ) : (
            <RewardList records={data!.legacy} showCredit={false} />
          )}
        </Section>

        {/* Existing wallet and coupon links */}
        <Link
          to="/account/wallet"
          className="surface flex items-center justify-between gap-3 rounded-2xl border p-5 transition-colors hover:border-gold/50"
        >
          <span className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-gold/40 bg-gold/10 text-gold">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-semibold">{BRAND.shortName} Wallet</span>
              <span className="block text-xs text-muted-foreground">
                Your wallet balance, kept separate from Q Points
              </span>
            </span>
          </span>
          <ArrowRight className="h-4 w-4 text-gold" aria-hidden="true" />
        </Link>

        <div className="surface flex items-start justify-between gap-3 rounded-2xl border p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-gold/40 bg-gold/10 text-gold">
              <TicketPercent className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-semibold">Promotional Coupons</h3>
              <p className="text-xs text-muted-foreground">
                No active promotional coupons at this time
              </p>
            </div>
          </div>
          <PlannedBadge label="No active coupons" />
        </div>
      </div>
    </AccountPage>
  );
}

function Section({
  icon,
  title,
  id,
  children,
}: {
  icon: ReactNode;
  title: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="surface rounded-2xl border p-5">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-gold" aria-hidden="true">
          {icon}
        </span>
        <h2 id={id} className="text-base font-bold">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function RewardList({
  records,
  showCredit = true,
}: {
  records: RewardRecord[];
  showCredit?: boolean;
}) {
  return (
    <ul className="mt-2 divide-y divide-border text-sm">
      {records.map((r) => {
        const kind = classifyRewardStatus(r.status);
        return (
          <li key={r.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p
                className={`truncate font-medium ${kind === "cancelled" ? "text-muted-foreground line-through" : ""}`}
              >
                {rewardTitle(r)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.createdAt)}</p>
              <div className="mt-1.5">
                <RewardStatusBadge status={r.status} />
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p
                className={`font-mono font-bold ${
                  kind === "approved"
                    ? "text-emerald-500"
                    : kind === "cancelled"
                      ? "text-muted-foreground"
                      : ""
                }`}
              >
                {r.points > 0
                  ? `+${r.points.toLocaleString("en-ZA")}`
                  : r.points.toLocaleString("en-ZA")}
              </p>
              {showCredit && (
                <p className="text-xs text-muted-foreground">{formatZar(recordCreditZar(r))}</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function LoadingLine({ label }: { label: string }) {
  return (
    <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
      <Loader2 className="h-4 w-4 animate-spin text-gold" aria-hidden="true" /> {label}
    </p>
  );
}

function ErrorLine({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="mt-3 rounded-xl border border-destructive/30 p-3 text-sm text-destructive"
    >
      {message}
    </p>
  );
}

function EmptyLine({ message }: { message: string }) {
  return (
    <p className="mt-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
      {message}
    </p>
  );
}
