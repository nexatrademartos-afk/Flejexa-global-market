import { useCallback, useEffect, useRef, useState } from "react";
import { Coins, Wallet } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useDeliveryService, isWalletActive } from "@/hooks/use-delivery-service";
import { getMyDeliveryEarnings } from "@/lib/delivery-service/api";
import type { DeliveryEarning } from "@/lib/delivery-service/types";
import { deliveryReference } from "@/lib/courier-delivery";
import { formatCents, formatDateTime } from "@/lib/delivery-service/format";
import { CardSkeleton, EmptyCard, ErrorBox, SectionHeader, StatusPill } from "./ui";

export const EARNINGS_PAGE = 20;

export function EarningsWallet() {
  const { wallet, refreshWallet } = useDeliveryService();
  const [rows, setRows] = useState<DeliveryEarning[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const lock = useRef(false);

  const load = useCallback(async (offset: number) => {
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    try {
      const page = await getMyDeliveryEarnings(EARNINGS_PAGE, offset);
      setRows((r) => (offset === 0 ? page : [...r, ...page]));
      setHasMore(page.length === EARNINGS_PAGE);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : "Your earnings couldn't be loaded.",
      );
    } finally {
      lock.current = false;
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load(0);
  }, [load]);

  const w = wallet.data;
  return (
    <section aria-labelledby="earnings-heading" className="space-y-4">
      <div id="earnings-heading">
        <SectionHeader
          title="Earnings & wallet"
          description="Earnings recorded by FleJexa for your deliveries. Earnings are credited by FleJexa, not by this app."
          onRefresh={() => {
            void load(0);
            void refreshWallet();
          }}
          refreshing={loading && loaded}
        />
      </div>

      <div className="surface rounded-2xl border p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Wallet className="h-4 w-4 text-gold" aria-hidden="true" /> FJX wallet
        </h3>
        {!wallet.loaded ? (
          <div className="mt-3 h-12 animate-pulse rounded-xl bg-muted" />
        ) : wallet.error ? (
          <div className="mt-3">
            <ErrorBox message={wallet.error} onRetry={() => void refreshWallet()} />
          </div>
        ) : !w ? (
          <div className="mt-3 space-y-2 text-sm">
            <p>
              You don't have an FJX wallet yet. An active wallet is required before you can accept
              deliveries.
            </p>
            <Link
              to="/account/wallet"
              className="inline-flex min-h-10 items-center font-semibold text-gold underline"
            >
              Open FJX Wallet
            </Link>
          </div>
        ) : (
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Wallet number</dt>
              <dd className="font-mono">{w.wallet_number || "Not available"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Currency</dt>
              <dd>{w.currency || "Not available"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd>
                <StatusPill value={w.status} />
              </dd>
            </div>
            {!isWalletActive(w) && (
              <p className="text-xs text-muted-foreground sm:col-span-3">
                Your wallet must be active before you can accept deliveries.
              </p>
            )}
          </dl>
        )}
      </div>

      <h3 className="flex items-center gap-2 text-sm font-bold">
        <Coins className="h-4 w-4 text-gold" aria-hidden="true" /> Delivery earnings
      </h3>
      {!loaded ? (
        <CardSkeleton label="Loading earnings" />
      ) : error && rows.length === 0 ? (
        <ErrorBox message={error} onRetry={() => void load(0)} />
      ) : rows.length === 0 ? (
        <EmptyCard
          title="No earnings yet"
          body="Earnings appear here after FleJexa records them for your completed deliveries."
        />
      ) : (
        <>
          <ul className="divide-y rounded-2xl border">
            {rows.map((row, i) => (
              <li
                key={`${row.delivery_id}-${row.created_at ?? i}`}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold">
                    {deliveryReference(row.delivery_id)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Recorded {formatDateTime(row.created_at)}
                  </p>
                  {row.credited_at && (
                    <p className="text-xs text-muted-foreground">
                      Credited {formatDateTime(row.credited_at)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill value={row.earning_status} />
                  <span className="font-bold tabular-nums text-gold">
                    {formatCents(row.amount_cents) ?? "—"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {error && <ErrorBox message={error} />}
          {hasMore && (
            <button
              type="button"
              onClick={() => void load(rows.length)}
              disabled={loading}
              className="btn btn-outline min-h-11 w-full"
            >
              {loading ? "Loading…" : "Load more earnings"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
