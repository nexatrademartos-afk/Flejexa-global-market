import { Bell, CheckCircle2, Package, ShieldCheck, Truck, Wallet } from "lucide-react";
import { useDeliveryService, isWalletActive } from "@/hooks/use-delivery-service";
import { courierStatusLabel, deliveryReference } from "@/lib/courier-delivery";
import {
  formatDateTime,
  humanise,
  isActiveJob,
  isLegacyJob,
  needsWarehouseCollection,
} from "@/lib/delivery-service/format";
import type { DeliverySectionId } from "./sections";
import { ErrorBox, SectionHeader, StatCard } from "./ui";

export function DeliveryOverview({ go }: { go: (s: DeliverySectionId) => void }) {
  const { offers, jobs, wallet, notifications, unreadCount, profileResult, refreshAll } =
    useDeliveryService();
  const loading = !offers.loaded || !jobs.loaded || !wallet.loaded || !notifications.loaded;
  const active = jobs.data.filter(isActiveJob);
  const completed = jobs.data.filter((j) => j.status === "completed" && !isLegacyJob(j));
  const walletActive = isWalletActive(wallet.data);
  const show = (r: { loaded: boolean; error: string }, v: number) =>
    !r.loaded ? "…" : r.error ? "—" : v;

  const attention: { text: string; section: DeliverySectionId }[] = [];
  if (wallet.loaded && !wallet.error && !walletActive)
    attention.push({ text: "Activate your FJX wallet to accept deliveries.", section: "earnings" });
  for (const j of active) {
    if (needsWarehouseCollection(j))
      attention.push({
        text: `Collect ${deliveryReference(j.id)} at the warehouse.`,
        section: "collection",
      });
    else if (j.status === "arrived")
      attention.push({
        text: `${deliveryReference(j.id)}: verify the customer's PIN.`,
        section: "mine",
      });
  }
  if (unreadCount)
    attention.push({
      text: `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.`,
      section: "notifications",
    });

  const errors = [offers.error, jobs.error, wallet.error, notifications.error].filter(Boolean);

  return (
    <section aria-labelledby="overview-heading" className="space-y-5">
      <div id="overview-heading">
        <SectionHeader
          title="Delivery overview"
          description="Live figures from your delivery records."
          onRefresh={() => void refreshAll()}
          refreshing={loading}
        />
      </div>

      {errors.length > 0 && (
        <ErrorBox
          message={`Some information couldn't be loaded: ${errors.join(" ")}`}
          onRetry={() => void refreshAll()}
        />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={<Truck className="h-4 w-4 text-gold" aria-hidden="true" />}
          label="Active deliveries"
          value={show(jobs, active.length)}
        />
        <StatCard
          icon={<Package className="h-4 w-4 text-gold" aria-hidden="true" />}
          label="Available offers"
          value={show(offers, offers.data.length)}
        />
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />}
          label="Completed"
          value={show(jobs, completed.length)}
        />
        <StatCard
          icon={<Wallet className="h-4 w-4 text-gold" aria-hidden="true" />}
          label="Wallet"
          value={
            !wallet.loaded
              ? "…"
              : wallet.error
                ? "—"
                : wallet.data
                  ? humanise(wallet.data.status)
                  : "No wallet"
          }
        />
      </div>

      <div className="surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm">
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-gold" aria-hidden="true" /> Courier verification
        </span>
        {profileResult ? (
          <span className="font-semibold">{humanise(profileResult.verification_status)}</span>
        ) : (
          <button
            type="button"
            onClick={() => go("profile")}
            className="min-h-10 text-xs font-semibold text-gold underline"
          >
            Not available yet — open My Profile
          </button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface rounded-2xl border p-4">
          <h3 className="text-sm font-bold">Needs your attention</h3>
          {loading ? (
            <div className="mt-3 h-16 animate-pulse rounded-xl bg-muted" />
          ) : attention.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Nothing needs your attention right now.
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {attention.map((a) => (
                <li key={a.text}>
                  <button
                    type="button"
                    onClick={() => go(a.section)}
                    className="min-h-10 text-left text-sm text-gold underline"
                  >
                    {a.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="surface rounded-2xl border p-4">
          <h3 className="text-sm font-bold">Current delivery activity</h3>
          {!jobs.loaded ? (
            <div className="mt-3 h-16 animate-pulse rounded-xl bg-muted" />
          ) : active.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No active deliveries.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {active.slice(0, 4).map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-mono">{deliveryReference(j.id)}</span>
                  <span className="text-xs text-gold">{courierStatusLabel(j.status)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="surface rounded-2xl border p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4 text-gold" aria-hidden="true" /> Latest notifications
          </h3>
          <button
            type="button"
            onClick={() => go("notifications")}
            className="min-h-10 text-xs font-semibold text-gold underline"
          >
            View all
          </button>
        </div>
        {!notifications.loaded ? (
          <div className="mt-3 h-16 animate-pulse rounded-xl bg-muted" />
        ) : notifications.data.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {notifications.data.slice(0, 3).map((n) => (
              <li key={n.id} className="text-sm">
                <span className={n.read_at ? "" : "font-semibold"}>
                  {n.title || humanise(n.notification_type, "Delivery update")}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {formatDateTime(n.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
