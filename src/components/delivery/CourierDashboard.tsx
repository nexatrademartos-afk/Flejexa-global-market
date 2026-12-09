import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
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

// The delivery tables and RPCs are not in the generated Supabase types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

type CourierJob = {
  id: string;
  order_id: string;
  status: string;
  assigned_at: string | null;
  accepted_at: string | null;
  picked_up_at: string | null;
  out_for_delivery_at: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  failure_reason: string | null;
  created_at: string;
};

type CourierOrder = {
  id: string;
  order_reference: string | null;
  items: unknown;
  customer_name: string | null;
  customer_address: string | null;
  customer_phone: string | null;
};

type CourierConfirmation = {
  delivery_id: string;
  otp_verified_at: string | null;
  customer_accepted_at: string | null;
  courier_confirmed_at: string | null;
  receipt_condition: string | null;
};

type CourierEvent = { id: string; delivery_id: string; event_type: string; created_at: string };

type Feedback = { kind: "success" | "error"; text: string };

const ACTIVE_STATUSES = ["assigned", "accepted", "picked_up", "out_for_delivery", "arrived"];
const POLL_MS = 15000;

const dateTime = (value: string | null | undefined) => {
  if (!value) return "Not recorded";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "Not recorded"
    : d.toLocaleString("en-ZA", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const itemNames = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 5).map((entry) => {
    const item = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {};
    const name = String(
      item.product_name ?? item.productName ?? item.name ?? item.title ?? "Marketplace product",
    );
    const qty = Number(item.quantity ?? item.qty);
    return Number.isFinite(qty) && qty > 1 ? `${qty} × ${name}` : name;
  });
};

const errorText = (err: unknown, fallback: string) =>
  err &&
  typeof err === "object" &&
  "message" in err &&
  typeof (err as { message: unknown }).message === "string"
    ? (err as { message: string }).message || fallback
    : fallback;

export function CourierDashboard({ userId }: { userId: string }) {
  const [jobs, setJobs] = useState<CourierJob[]>([]);
  const [orders, setOrders] = useState<Record<string, CourierOrder>>({});
  const [ordersUnavailable, setOrdersUnavailable] = useState(false);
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
        const { data: jobRows, error: jobError } = await db
          .from("delivery_jobs")
          .select(
            "id, order_id, status, assigned_at, accepted_at, picked_up_at, out_for_delivery_at, arrived_at, completed_at, failure_reason, created_at",
          )
          .eq("assigned_courier_id", userId)
          .order("created_at", { ascending: false })
          .limit(100);
        if (jobError) throw jobError;

        const list = (jobRows ?? []) as CourierJob[];
        const jobIds = list.map((j) => j.id);
        const orderIds = [...new Set(list.map((j) => j.order_id).filter(Boolean))];

        const [orderResult, confirmationResult, eventResult] = await Promise.all([
          orderIds.length
            ? db
                .from("orders")
                .select(
                  "id, order_reference, items, customer_name, customer_address, customer_phone",
                )
                .in("id", orderIds)
            : Promise.resolve({ data: [], error: null }),
          jobIds.length
            ? db
                .from("delivery_confirmations")
                .select(
                  "delivery_id, otp_verified_at, customer_accepted_at, courier_confirmed_at, receipt_condition",
                )
                .in("delivery_id", jobIds)
            : Promise.resolve({ data: [], error: null }),
          jobIds.length
            ? db
                .from("delivery_events")
                .select("id, delivery_id, event_type, created_at")
                .in("delivery_id", jobIds)
                .order("created_at", { ascending: false })
                .limit(200)
            : Promise.resolve({ data: [], error: null }),
        ]);

        setJobs(list);
        setOrdersUnavailable(Boolean(orderResult.error));
        setOrders(
          Object.fromEntries(
            ((orderResult.error ? [] : orderResult.data) ?? []).map((o: CourierOrder) => [o.id, o]),
          ),
        );
        setConfirmations(
          Object.fromEntries(
            ((confirmationResult.error ? [] : confirmationResult.data) ?? []).map(
              (c: CourierConfirmation) => [c.delivery_id, c],
            ),
          ),
        );
        const grouped: Record<string, CourierEvent[]> = {};
        for (const e of ((eventResult.error ? [] : eventResult.data) ?? []) as CourierEvent[]) {
          (grouped[e.delivery_id] ??= []).push(e);
        }
        setEvents(grouped);
        setLoadError("");
      } catch (err) {
        // Keep whatever was already on screen during background refreshes.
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

  // Modest polling while a delivery is active, plus a refresh when the courier returns to the page.
  const hasActive = jobs.some((j) => ACTIVE_STATUSES.includes(j.status));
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

  const advance = (job: CourierJob) =>
    run(job.id, "advance", async () => {
      const next = nextCourierAction(job.status);
      if (!next) throw new Error("There's no next step for this delivery.");
      const note = (notes[job.id] || "").trim();
      const { error } = await db.rpc("courier_advance_delivery", {
        p_delivery_id: job.id,
        p_action: next.action,
        p_note: note || null,
      });
      if (error) throw error;
      setNotes((n) => ({ ...n, [job.id]: "" }));
      await load("silent");
      return { kind: "success", text: `Updated: ${courierStatusLabel(next.action)}.` };
    });

  const requestPin = (job: CourierJob) =>
    run(job.id, "request", async () => {
      const requestId = (pendingRequestIds.current[job.id] ??= newRequestId());
      const { data, error } = await db.rpc("courier_request_delivery_pin", {
        p_delivery_id: job.id,
        p_request_id: requestId,
      });
      if (error) throw error; // keep the same request ID for a retry
      delete pendingRequestIds.current[job.id];
      const row = (Array.isArray(data) ? data[0] : data) as { expires_at?: string | null } | null;
      setPinRequests((p) => ({ ...p, [job.id]: { expiresAt: row?.expires_at ?? null } }));
      await load("silent");
      return {
        kind: "success",
        text: "PIN request sent. The customer can now see their PIN in their Delivery Centre. Ask them to read it to you.",
      };
    });

  const verifyPin = (job: CourierJob) =>
    run(job.id, "verify", async () => {
      const pin = pins[job.id] || "";
      if (!/^\d{6}$/.test(pin)) throw new Error("Enter the customer's six-digit PIN.");
      const { data, error } = await db.rpc("courier_verify_delivery_pin", {
        p_delivery_id: job.id,
        p_pin_code: pin,
      });
      if (error) throw error;
      setPins((p) => ({ ...p, [job.id]: "" }));
      if (data === true) {
        setVerifiedLocally((v) => ({ ...v, [job.id]: true }));
        await load("silent");
        return {
          kind: "success",
          text: "PIN verified. Now waiting for the customer to confirm receipt.",
        };
      }
      await load("silent");
      return {
        kind: "error",
        text: "That PIN is incorrect. Check it with the customer and try again.",
      };
    });

  const confirmHandover = (job: CourierJob) =>
    run(job.id, "confirm", async () => {
      const { error } = await db.rpc("courier_confirm_delivery_handover", {
        p_delivery_id: job.id,
      });
      if (error) throw error;
      await load("silent");
      return { kind: "success", text: "Handover confirmed. The delivery is complete." };
    });

  const active = jobs.filter((j) => ACTIVE_STATUSES.includes(j.status));
  const past = jobs.filter((j) => !ACTIVE_STATUSES.includes(j.status));

  return (
    <section aria-labelledby="courier-dashboard" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="courier-dashboard" className="text-xl font-bold">
            Your deliveries
          </h2>
          <p className="text-sm text-muted-foreground">
            Only deliveries assigned to you are shown.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load("manual")}
          disabled={loading || refreshing}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold hover:border-gold/50 disabled:opacity-60"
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
            <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" /> Finished
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{loading ? "…" : past.length}</p>
        </div>
      </div>

      {loading ? (
        <div
          className="surface flex items-center justify-center gap-3 rounded-2xl border p-10"
          aria-live="polite"
        >
          <Loader2 className="h-5 w-5 animate-spin text-gold" aria-hidden="true" />
          <span className="text-sm text-muted-foreground">Loading your assigned deliveries…</span>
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
            When a delivery is assigned to you, it will appear here.
          </p>
        </div>
      ) : (
        <>
          {ordersUnavailable && (
            <p
              role="note"
              className="rounded-xl border border-dashed border-gold/50 p-3 text-xs text-muted-foreground"
            >
              Order details (items and address) aren't available to your account right now. Delivery
              actions still work.
            </p>
          )}
          {active.length === 0 && (
            <p className="surface rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
              You have no active deliveries right now.
            </p>
          )}
          {active.map((job) => renderJob(job))}
          {past.length > 0 && (
            <details className="surface rounded-2xl border p-4">
              <summary className="cursor-pointer text-sm font-semibold">
                Finished deliveries ({past.length})
              </summary>
              <div className="mt-3 space-y-3">{past.map((job) => renderJob(job))}</div>
            </details>
          )}
        </>
      )}
    </section>
  );

  function renderJob(job: CourierJob) {
    const order = orders[job.order_id];
    const confirmation = confirmations[job.id];
    const jobEvents = events[job.id] ?? [];
    const next = nextCourierAction(job.status);
    const isArrived = job.status === "arrived";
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
    const names = itemNames(order?.items);
    const request = pinRequests[job.id];

    return (
      <article key={job.id} className="surface space-y-4 rounded-2xl border p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Delivery reference</p>
            <h3 className="mt-1 font-mono text-sm font-bold">{deliveryReference(job.id)}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Order{" "}
              {order?.order_reference ||
                (ordersUnavailable ? "reference unavailable" : "has no public reference")}
            </p>
          </div>
          <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold">
            {courierStatusLabel(job.status)}
          </span>
        </div>

        {order && (
          <div className="space-y-2 rounded-xl bg-muted/40 p-3 text-sm">
            {names.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Parcel</p>
                {names.map((n, i) => (
                  <p key={i} className="text-xs">
                    {n}
                  </p>
                ))}
                {Array.isArray(order.items) && order.items.length > 5 && (
                  <p className="text-xs text-muted-foreground">
                    And {order.items.length - 5} more item(s)
                  </p>
                )}
              </div>
            )}
            {order.customer_name && (
              <p className="text-xs">
                <span className="text-muted-foreground">Customer:</span> {order.customer_name}
              </p>
            )}
            {order.customer_address && (
              <p className="flex items-start gap-2 text-xs">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                <span>{order.customer_address}</span>
              </p>
            )}
            {order.customer_phone && (
              <a
                href={`tel:${order.customer_phone}`}
                className="inline-block text-xs font-semibold text-gold underline"
              >
                Call customer
              </a>
            )}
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
                Current PIN request expires at {dateTime(request.expiresAt)}.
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
            {dateTime(job.completed_at)}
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
                    <span className="block text-muted-foreground">{dateTime(e.created_at)}</span>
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
