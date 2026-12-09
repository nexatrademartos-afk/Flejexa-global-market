import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Navigation,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
  Warehouse,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  courierStatusLabel,
  deliveryEventLabel,
  deliveryReference,
  newRequestId,
  nextCourierAction,
  sanitisePinInput,
} from "@/lib/courier-delivery";
import {
  advanceDelivery,
  confirmDeliveryHandover,
  getAssignedDeliveryDetails,
  listMyDeliveryJobs,
  requestDeliveryPin,
  verifyDeliveryPin,
} from "@/lib/delivery-service/api";
import type { AssignedDeliveryDetails, DeliveryJob } from "@/lib/delivery-service/types";
import {
  formatCents,
  formatDateTime,
  formatDistance,
  isActiveJob,
  isLegacyJob,
  mapsLink,
  needsWarehouseCollection,
} from "@/lib/delivery-service/format";

type CourierConfirmation = {
  delivery_id: string;
  otp_verified_at: string | null;
  customer_accepted_at: string | null;
  courier_confirmed_at: string | null;
  receipt_condition: string | null;
};

type CourierEvent = { id: string; delivery_id: string; event_type: string; created_at: string };
type Feedback = { kind: "success" | "error"; text: string };
type ReadResult<T> = { data: T[] | null; error: unknown };

// Confirmation and activity tables are read under existing RLS; failures are tolerated.
const reader = supabase as unknown as {
  from: (table: string) => {
    select: (cols: string) => {
      in: (
        col: string,
        values: string[],
      ) => PromiseLike<ReadResult<unknown>> & {
        order: (
          col: string,
          opts: { ascending: boolean },
        ) => { limit: (n: number) => PromiseLike<ReadResult<unknown>> };
      };
    };
  };
};

const POLL_MS = 15000;

const errorText = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

export function CourierDashboard({
  userId,
  onOpenCollection,
  onChanged,
}: {
  userId: string;
  /** Opens the Collection Verification screen for a warehouse-controlled delivery. */
  onOpenCollection?: (deliveryId: string) => void;
  /** Lets the surrounding workspace refresh its summary after a backend-confirmed change. */
  onChanged?: () => void;
}) {
  const [jobs, setJobs] = useState<DeliveryJob[]>([]);
  const [details, setDetails] = useState<Record<string, AssignedDeliveryDetails | null>>({});
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({});
  const [confirmations, setConfirmations] = useState<Record<string, CourierConfirmation>>({});
  const [events, setEvents] = useState<Record<string, CourierEvent[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [pins, setPins] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pinRequests, setPinRequests] = useState<Record<string, { expiresAt: string | null }>>({});
  const [verifiedLocally, setVerifiedLocally] = useState<Record<string, boolean>>({});

  const inFlight = useRef(false);
  const busyRef = useRef<Record<string, boolean>>({});
  // Request IDs kept per delivery so a retry of the same PIN request reuses its ID.
  const pendingRequestIds = useRef<Record<string, string>>({});

  const load = useCallback(
    async (mode: "initial" | "manual" | "silent") => {
      if (inFlight.current) return;
      inFlight.current = true;
      if (mode === "initial") setLoading(true);
      if (mode === "manual") setRefreshing(true);
      try {
        const list = await listMyDeliveryJobs(userId);
        const jobIds = list.map((j) => j.id);
        // Restricted courier details only for live deliveries (never direct orders reads).
        const active = list.filter(isActiveJob);

        const [detailResults, confirmationResult, eventResult] = await Promise.all([
          Promise.all(
            active.map(async (job) => {
              try {
                return [job.id, await getAssignedDeliveryDetails(job.id), ""] as const;
              } catch (err) {
                return [job.id, null, errorText(err, "Delivery details are unavailable.")] as const;
              }
            }),
          ),
          jobIds.length
            ? reader
                .from("delivery_confirmations")
                .select(
                  "delivery_id, otp_verified_at, customer_accepted_at, courier_confirmed_at, receipt_condition",
                )
                .in("delivery_id", jobIds)
            : Promise.resolve({ data: [], error: null } as ReadResult<unknown>),
          jobIds.length
            ? reader
                .from("delivery_events")
                .select("id, delivery_id, event_type, created_at")
                .in("delivery_id", jobIds)
                .order("created_at", { ascending: false })
                .limit(200)
            : Promise.resolve({ data: [], error: null } as ReadResult<unknown>),
        ]);

        setJobs(list);
        setDetails(Object.fromEntries(detailResults.map(([id, d]) => [id, d])));
        setDetailErrors(
          Object.fromEntries(detailResults.filter(([, , e]) => e).map(([id, , e]) => [id, e])),
        );
        setConfirmations(
          Object.fromEntries(
            ((confirmationResult.error ? [] : confirmationResult.data) ?? []).map((c) => [
              (c as CourierConfirmation).delivery_id,
              c as CourierConfirmation,
            ]),
          ),
        );
        const grouped: Record<string, CourierEvent[]> = {};
        for (const e of ((eventResult.error ? [] : eventResult.data) ?? []) as CourierEvent[]) {
          (grouped[e.delivery_id] ??= []).push(e);
        }
        setEvents(grouped);
        setLoadError("");
      } catch (err) {
        if (mode !== "silent")
          setLoadError(errorText(err, "We couldn't load your assigned deliveries."));
      } finally {
        inFlight.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  const hasActive = jobs.some(isActiveJob);
  useEffect(() => {
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load("silent");
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [hasActive, load]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void load("silent");
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [load]);

  async function run(deliveryId: string, key: string, task: () => Promise<Feedback>) {
    if (busyRef.current[deliveryId]) return; // prevent duplicate submissions
    busyRef.current[deliveryId] = true;
    setBusy((b) => ({ ...b, [deliveryId]: key }));
    setFeedback((f) => {
      const next = { ...f };
      delete next[deliveryId];
      return next;
    });
    try {
      const result = await task();
      setFeedback((f) => ({ ...f, [deliveryId]: result }));
    } catch (err) {
      setFeedback((f) => ({
        ...f,
        [deliveryId]: {
          kind: "error",
          text: errorText(err, "Something went wrong. Please try again."),
        },
      }));
    } finally {
      busyRef.current[deliveryId] = false;
      setBusy((b) => {
        const next = { ...b };
        delete next[deliveryId];
        return next;
      });
    }
  }

  const advance = (job: DeliveryJob) =>
    run(job.id, "advance", async () => {
      const next = nextCourierAction(job.status);
      if (!next) throw new Error("There's no next step for this delivery.");
      const note = (notes[job.id] || "").trim();
      await advanceDelivery(job.id, next.action, note || null);
      setNotes((n) => ({ ...n, [job.id]: "" }));
      await load("silent");
      onChanged?.();
      return { kind: "success", text: `Updated: ${courierStatusLabel(next.action)}.` };
    });

  const requestPin = (job: DeliveryJob) =>
    run(job.id, "request", async () => {
      const requestId = (pendingRequestIds.current[job.id] ??= newRequestId());
      const row = await requestDeliveryPin(job.id, requestId); // throws → same ID kept for retry
      delete pendingRequestIds.current[job.id];
      setPinRequests((p) => ({ ...p, [job.id]: { expiresAt: row?.expires_at ?? null } }));
      await load("silent");
      return {
        kind: "success",
        text: "PIN request sent. The customer can now see their PIN in their Delivery Centre. Ask them to read it to you.",
      };
    });

  const verifyPin = (job: DeliveryJob) =>
    run(job.id, "verify", async () => {
      const pin = pins[job.id] || "";
      if (!/^\d{6}$/.test(pin)) throw new Error("Enter the customer's six-digit PIN.");
      const ok = await verifyDeliveryPin(job.id, pin);
      setPins((p) => ({ ...p, [job.id]: "" }));
      await load("silent");
      if (ok) {
        setVerifiedLocally((v) => ({ ...v, [job.id]: true }));
        return {
          kind: "success",
          text: "PIN verified. Now waiting for the customer to confirm receipt.",
        };
      }
      return {
        kind: "error",
        text: "That PIN is incorrect. Check it with the customer and try again.",
      };
    });

  const confirmHandover = (job: DeliveryJob) =>
    run(job.id, "confirm", async () => {
      await confirmDeliveryHandover(job.id);
      await load("silent");
      onChanged?.();
      return { kind: "success", text: "Handover confirmed. The delivery is complete." };
    });

  const active = jobs.filter(isActiveJob);
  const past = jobs.filter((j) => !isActiveJob(j));

  return (
    <section aria-labelledby="courier-dashboard" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="courier-dashboard" className="text-xl font-bold">
            My deliveries
          </h2>
          <p className="text-sm text-muted-foreground">
            Only deliveries assigned to you are shown.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load("manual")}
          disabled={loading || refreshing}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold hover:border-gold/50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="surface rounded-2xl border p-4">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Truck className="h-4 w-4 text-gold" aria-hidden="true" /> Active
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{loading ? "…" : active.length}</p>
        </div>
        <div className="surface rounded-2xl border p-4">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" /> Finished &
            historical
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{loading ? "…" : past.length}</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading your deliveries">
          {[0, 1].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => void load("manual")}
              className="mt-2 font-semibold underline"
            >
              Try again
            </button>
          </div>
        </div>
      ) : jobs.length === 0 ? (
        <div className="surface rounded-2xl border border-dashed p-8 text-center">
          <Package className="mx-auto h-10 w-10 text-gold" aria-hidden="true" />
          <h3 className="mt-3 font-bold">No deliveries assigned to you</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Accept an offer under Available Deliveries and it will appear here.
          </p>
        </div>
      ) : (
        <>
          {active.length === 0 && (
            <p className="surface rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
              You have no active deliveries right now.
            </p>
          )}
          {active.map((job) => renderJob(job))}
          {past.length > 0 && (
            <details className="surface rounded-2xl border p-4">
              <summary className="cursor-pointer text-sm font-semibold">
                Finished & historical deliveries ({past.length})
              </summary>
              <div className="mt-3 space-y-3">{past.map((job) => renderJob(job))}</div>
            </details>
          )}
        </>
      )}
    </section>
  );

  function renderJob(job: DeliveryJob) {
    const legacy = isLegacyJob(job);
    const info = details[job.id] ?? null;
    const confirmation = confirmations[job.id];
    const jobEvents = events[job.id] ?? [];
    const collection = needsWarehouseCollection(job);
    // Warehouse-controlled parcels are collected through PIN + QR verification, not a self-declared "collected".
    const next = legacy || collection ? null : nextCourierAction(job.status);
    const isArrived = !legacy && job.status === "arrived";
    const pinVerified =
      Boolean(confirmation?.otp_verified_at) ||
      Boolean(verifiedLocally[job.id]) ||
      jobEvents.some((e) => e.event_type === "delivery_pin_verified");
    const customerAccepted =
      Boolean(confirmation?.customer_accepted_at) ||
      jobEvents.some((e) => e.event_type === "customer_accepted");
    const courierConfirmed = Boolean(confirmation?.courier_confirmed_at);
    const busyKey = busy[job.id];
    const message = feedback[job.id];
    const request = pinRequests[job.id];
    const destinationMap = mapsLink(info?.destination_address);
    const warehouseMap = mapsLink(info?.warehouse_address);

    return (
      <article key={job.id} className="surface space-y-4 rounded-2xl border p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Delivery reference</p>
            <h3 className="mt-1 font-mono text-sm font-bold">{deliveryReference(job.id)}</h3>
            {info?.order_reference && (
              <p className="mt-1 text-xs text-muted-foreground">Order {info.order_reference}</p>
            )}
          </div>
          <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold">
            {legacy ? "Historical record" : courierStatusLabel(job.status)}
          </span>
        </div>

        {legacy && (
          <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
            This is a historical delivery record from before the controlled delivery process. It is
            shown for reference only.
          </p>
        )}

        {detailErrors[job.id] && (
          <p
            role="note"
            className="rounded-xl border border-dashed border-gold/50 p-3 text-xs text-muted-foreground"
          >
            Delivery details couldn't be loaded: {detailErrors[job.id]}
          </p>
        )}

        {info && (
          <div className="space-y-3 rounded-xl bg-muted/40 p-3 text-sm">
            {info.parcel_summary && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Parcel</p>
                <p className="text-xs">{info.parcel_summary}</p>
              </div>
            )}
            {info.recipient_name && (
              <p className="text-xs">
                <span className="text-muted-foreground">Recipient:</span> {info.recipient_name}
              </p>
            )}
            {info.destination_address && (
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs">
                  <span className="text-muted-foreground">Destination:</span>{" "}
                  {info.destination_address}
                  {formatDistance(info.distance_km) && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {formatDistance(info.distance_km)}
                    </span>
                  )}
                </p>
                {destinationMap && (
                  <a
                    href={destinationMap}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-gold/40 px-3 text-xs font-semibold text-gold"
                  >
                    <Navigation className="h-4 w-4" aria-hidden="true" /> Open in Maps
                  </a>
                )}
              </div>
            )}
            {(info.warehouse_name || info.warehouse_address) && (
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="flex items-start gap-2 text-xs">
                  <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                  <span>
                    {info.warehouse_name}
                    {info.warehouse_address && (
                      <span className="block text-muted-foreground">{info.warehouse_address}</span>
                    )}
                  </span>
                </p>
                {warehouseMap && (
                  <a
                    href={warehouseMap}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
                  >
                    <Navigation className="h-4 w-4" aria-hidden="true" /> Warehouse in Maps
                  </a>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {formatCents(info.courier_earning_cents) && (
                <p className="text-xs">
                  <span className="text-muted-foreground">Your earning:</span>{" "}
                  <span className="font-semibold text-gold">
                    {formatCents(info.courier_earning_cents)}
                  </span>
                </p>
              )}
              {info.recipient_phone && (
                <a
                  href={`tel:${info.recipient_phone}`}
                  className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-gold underline"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" /> Call recipient
                </a>
              )}
            </div>
          </div>
        )}

        {job.failure_reason && <p className="text-xs text-red-500">{job.failure_reason}</p>}

        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={`rounded-xl border p-3 text-sm ${
              message.kind === "error"
                ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {message.text}
          </p>
        )}

        {collection && (
          <div className="space-y-2 rounded-xl border border-gold/40 bg-gold/5 p-3">
            <p className="text-sm font-semibold">Collect this parcel at the warehouse</p>
            <p className="text-xs text-muted-foreground">
              Go to the warehouse in person. Staff will check your identity, then you'll verify the
              collection with your QR code and their PIN.
              {job.warehouse_released_at ? " The warehouse has approved release." : ""}
            </p>
            {onOpenCollection && (
              <button
                type="button"
                onClick={() => onOpenCollection(job.id)}
                className="btn btn-primary min-h-11 w-full"
              >
                Open collection verification
              </button>
            )}
          </div>
        )}

        {next && (
          <div className="space-y-2">
            <label htmlFor={`note-${job.id}`} className="text-xs font-semibold">
              Note (optional)
            </label>
            <input
              id={`note-${job.id}`}
              value={notes[job.id] || ""}
              maxLength={500}
              onChange={(e) => setNotes((n) => ({ ...n, [job.id]: e.target.value.slice(0, 500) }))}
              className="field"
              placeholder="Anything the team should know"
            />
            <button
              type="button"
              onClick={() => void advance(job)}
              disabled={Boolean(busyKey)}
              className="btn btn-primary min-h-11 w-full"
            >
              {busyKey === "advance" ? "Updating…" : next.label}
            </button>
          </div>
        )}

        {isArrived && !pinVerified && (
          <section
            aria-label="Delivery PIN"
            className="space-y-3 rounded-xl border border-gold/40 bg-gold/5 p-4"
          >
            <h4 className="flex items-center gap-2 text-sm font-bold">
              <KeyRound className="h-4 w-4 text-gold" aria-hidden="true" /> Customer verification
              PIN
            </h4>
            <p className="text-xs leading-5 text-muted-foreground">
              Request a PIN when you're with the customer. They'll see it in their Delivery Centre
              and read it to you. You won't see the PIN here.
            </p>
            <button
              type="button"
              onClick={() => void requestPin(job)}
              disabled={Boolean(busyKey)}
              className="btn btn-outline min-h-11 w-full"
            >
              {busyKey === "request"
                ? "Requesting…"
                : request
                  ? "Request a new PIN"
                  : "Request verification PIN"}
            </button>
            {request?.expiresAt && (
              <p className="text-xs text-muted-foreground">
                Current PIN request expires at {formatDateTime(request.expiresAt)}.
              </p>
            )}
            <div className="space-y-2">
              <label htmlFor={`pin-${job.id}`} className="text-xs font-semibold">
                Customer's six-digit PIN
              </label>
              <input
                id={`pin-${job.id}`}
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pins[job.id] || ""}
                onChange={(e) =>
                  setPins((p) => ({ ...p, [job.id]: sanitisePinInput(e.target.value) }))
                }
                className="field text-center font-mono text-lg tracking-[0.3em]"
                placeholder="••••••"
              />
              <button
                type="button"
                onClick={() => void verifyPin(job)}
                disabled={Boolean(busyKey) || (pins[job.id] || "").length !== 6}
                className="btn btn-primary min-h-11 w-full"
              >
                {busyKey === "verify" ? "Verifying…" : "Verify PIN"}
              </button>
            </div>
          </section>
        )}

        {isArrived && pinVerified && !customerAccepted && (
          <p className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            PIN verified. Waiting for the customer to accept the delivery agreement and confirm
            receipt.
          </p>
        )}

        {isArrived && customerAccepted && !courierConfirmed && (
          <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
            <p className="text-sm font-semibold">The customer has confirmed receipt.</p>
            {confirmation?.receipt_condition && confirmation.receipt_condition !== "good" && (
              <p className="text-xs text-red-500">
                Customer recorded the parcel as: {confirmation.receipt_condition}.
              </p>
            )}
            <button
              type="button"
              onClick={() => void confirmHandover(job)}
              disabled={Boolean(busyKey)}
              className="btn btn-primary min-h-11 w-full"
            >
              {busyKey === "confirm" ? "Confirming…" : "Confirm handover"}
            </button>
          </div>
        )}

        {job.status === "completed" && (
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Delivery completed{" "}
            {formatDateTime(job.completed_at)}
          </p>
        )}

        {busyKey && (
          <p className="sr-only" role="status">
            <Loader2 aria-hidden="true" /> Working…
          </p>
        )}

        {jobEvents.length > 0 && (
          <details className="border-t pt-3">
            <summary className="cursor-pointer text-xs font-semibold">
              Delivery activity ({jobEvents.length})
            </summary>
            <ol className="mt-3 space-y-2">
              {jobEvents.map((e) => (
                <li key={e.id} className="flex items-start gap-3 text-xs">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                  <span>
                    <span className="font-medium">{deliveryEventLabel(e.event_type)}</span>
                    <span className="block text-muted-foreground">
                      {formatDateTime(e.created_at)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </article>
    );
  }
}
