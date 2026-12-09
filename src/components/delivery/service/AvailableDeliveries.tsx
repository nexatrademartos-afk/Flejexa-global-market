import { useRef, useState } from "react";
import { Clock3, MapPin, Package, Warehouse, Wallet } from "lucide-react";
import { useDeliveryService, isWalletActive } from "@/hooks/use-delivery-service";
import { acceptAvailableOffer } from "@/lib/delivery-service/api";
import { deliveryReference } from "@/lib/courier-delivery";
import {
  formatCents,
  formatDateTime,
  formatDistance,
  isActiveJob,
} from "@/lib/delivery-service/format";
import { CardSkeleton, EmptyCard, ErrorBox, SectionHeader, SuccessBox } from "./ui";

export function AvailableDeliveries({ onAccepted }: { onAccepted: () => void }) {
  const { offers, wallet, jobs, refreshOffers, refreshJobs } = useDeliveryService();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [accepted, setAccepted] = useState<string | null>(null);
  const lock = useRef(false);

  const activeCount = jobs.data.filter(isActiveJob).length;
  const walletActive = isWalletActive(wallet.data);

  async function accept(deliveryId: string) {
    if (lock.current) return; // one acceptance at a time
    lock.current = true;
    setBusyId(deliveryId);
    setErrors((e) => ({ ...e, [deliveryId]: "" }));
    setAccepted(null);
    try {
      await acceptAvailableOffer(deliveryId);
      setAccepted(deliveryId);
      await Promise.all([refreshOffers(), refreshJobs()]);
      onAccepted();
    } catch (err) {
      setErrors((e) => ({
        ...e,
        [deliveryId]:
          err instanceof Error && err.message ? err.message : "This delivery couldn't be accepted.",
      }));
    } finally {
      lock.current = false;
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="available-heading" className="space-y-4">
      <div id="available-heading">
        <SectionHeader
          title="Available deliveries"
          description="Warehouse-ready parcels you can accept. The amount shown is your earning for the delivery."
          onRefresh={() => void refreshOffers()}
          refreshing={offers.loading && offers.loaded}
        />
      </div>

      {wallet.loaded && !wallet.error && !walletActive && (
        <p className="flex items-start gap-2 rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
          <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          Your FJX wallet isn't active yet. The delivery service requires an active wallet before
          you can accept deliveries.
        </p>
      )}
      {activeCount > 0 && (
        <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
          You already have an active delivery. The delivery service may limit you to one active
          delivery at a time.
        </p>
      )}
      {accepted && (
        <SuccessBox>
          Delivery {deliveryReference(accepted)} accepted. It's now in My Deliveries.
        </SuccessBox>
      )}

      {!offers.loaded ? (
        <CardSkeleton label="Loading available deliveries" />
      ) : offers.error ? (
        <ErrorBox message={offers.error} onRetry={() => void refreshOffers()} />
      ) : offers.data.length === 0 ? (
        <EmptyCard
          icon={<Package className="h-10 w-10" aria-hidden="true" />}
          title="No deliveries available right now"
          body="New offers appear here when a warehouse marks a parcel ready for collection. This list refreshes automatically."
        />
      ) : (
        <ul className="space-y-3">
          {offers.data.map((offer) => (
            <li key={offer.delivery_id} className="surface space-y-3 rounded-2xl border p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Delivery reference</p>
                  <p className="mt-1 font-mono text-sm font-bold">
                    {deliveryReference(offer.delivery_id)}
                  </p>
                  {offer.order_reference && (
                    <p className="text-xs text-muted-foreground">Order {offer.order_reference}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Your earning</p>
                  <p className="text-lg font-bold text-gold">
                    {formatCents(offer.courier_earning_cents) ?? "Not set"}
                  </p>
                </div>
              </div>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                {offer.recipient_name && (
                  <p>
                    <span className="text-muted-foreground">Recipient:</span> {offer.recipient_name}
                  </p>
                )}
                {offer.destination_address && (
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                    <span>
                      {offer.destination_address}
                      {formatDistance(offer.distance_km) && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {formatDistance(offer.distance_km)}
                        </span>
                      )}
                    </span>
                  </p>
                )}
                {offer.parcel_summary && (
                  <p className="flex items-start gap-1.5">
                    <Package className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                    {offer.parcel_summary}
                  </p>
                )}
                {offer.warehouse_name && (
                  <p className="flex items-start gap-1.5">
                    <Warehouse
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold"
                      aria-hidden="true"
                    />
                    {offer.warehouse_name}
                  </p>
                )}
                {offer.offered_at && (
                  <p className="flex items-start gap-1.5 text-muted-foreground">
                    <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Available since {formatDateTime(offer.offered_at)}
                  </p>
                )}
              </div>
              {errors[offer.delivery_id] ? (
                <ErrorBox message={errors[offer.delivery_id] ?? ""} />
              ) : null}
              <button
                type="button"
                onClick={() => void accept(offer.delivery_id)}
                disabled={busyId !== null}
                className="btn btn-primary min-h-11 w-full"
              >
                {busyId === offer.delivery_id ? "Accepting…" : "Accept delivery"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
