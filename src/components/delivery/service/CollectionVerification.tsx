import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { KeyRound, QrCode, ShieldCheck, Warehouse } from "lucide-react";
import { useDeliveryService } from "@/hooks/use-delivery-service";
import {
  confirmWarehouseCollection,
  getMyCollectionQr,
  verifyWarehouseCollectionPin,
} from "@/lib/delivery-service/api";
import { deliveryReference, sanitisePinInput } from "@/lib/courier-delivery";
import { needsWarehouseCollection } from "@/lib/delivery-service/format";
import { CardSkeleton, EmptyCard, ErrorBox, SectionHeader, SuccessBox } from "./ui";

/** The backend may answer false, or a row whose verified/success flag is false. */
export function isNegativeResult(result: unknown): boolean {
  if (result === false) return true;
  const row = Array.isArray(result) ? result[0] : result;
  if (row && typeof row === "object") {
    const r = row as Record<string, unknown>;
    return [r["verified"], r["success"], r["ok"], r["is_valid"]].some((v) => v === false);
  }
  return false;
}

type QrState = { collectionId: string; image: string; expiresAt: number | null };

const remaining = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Courier side of warehouse collection. The QR token lives only in this
 * component's memory (as a locally generated image) and is cleared on expiry.
 * Generating a QR, a scan, a PIN check and warehouse approval are separate
 * backend-confirmed steps; none implies another.
 */
export function CollectionVerification({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { jobs, refreshJobs } = useDeliveryService();
  const candidates = jobs.data.filter(needsWarehouseCollection);
  const current = candidates.find((j) => j.id === selectedId) ?? candidates[0] ?? null;

  return (
    <section aria-labelledby="collection-heading" className="space-y-4">
      <div id="collection-heading">
        <SectionHeader
          title="Collection verification"
          description="Collect a parcel at the warehouse with your personal QR code and the warehouse's collection PIN."
          onRefresh={() => void refreshJobs()}
          refreshing={jobs.loading && jobs.loaded}
        />
      </div>

      <ol className="grid gap-2 text-xs sm:grid-cols-4">
        {[
          "Arrive at the warehouse in person",
          "Staff check your identity",
          "Show your QR and enter their PIN",
          "Staff approve release, then confirm",
        ].map((step, i) => (
          <li key={step} className="surface flex items-start gap-2 rounded-xl border p-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold/15 font-bold text-gold">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>

      {!jobs.loaded ? (
        <CardSkeleton count={1} label="Loading collections" />
      ) : jobs.error ? (
        <ErrorBox message={jobs.error} onRetry={() => void refreshJobs()} />
      ) : !current ? (
        <EmptyCard
          icon={<Warehouse className="h-10 w-10" aria-hidden="true" />}
          title="No parcels waiting for collection"
          body="When you accept a warehouse delivery, its collection steps appear here."
        />
      ) : (
        <>
          {candidates.length > 1 && (
            <label className="block text-sm">
              <span className="text-xs font-semibold">Delivery</span>
              <select
                className="field mt-1"
                value={current.id}
                onChange={(e) => onSelect(e.target.value)}
              >
                {candidates.map((j) => (
                  <option key={j.id} value={j.id}>
                    {deliveryReference(j.id)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <CollectionPanel
            key={current.id}
            deliveryId={current.id}
            released={Boolean(current.warehouse_released_at)}
            onChanged={refreshJobs}
          />
        </>
      )}
    </section>
  );
}

function CollectionPanel({
  deliveryId,
  released,
  onChanged,
}: {
  deliveryId: string;
  released: boolean;
  onChanged: () => Promise<void>;
}) {
  const [qr, setQr] = useState<QrState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [pin, setPin] = useState("");
  const [pinVerified, setPinVerified] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const lock = useRef(false);

  // Countdown + automatic clearing of an expired QR token.
  useEffect(() => {
    if (!qr?.expiresAt) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (qr.expiresAt && t >= qr.expiresAt) setQr((q) => (q ? { ...q, image: "" } : q));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qr?.expiresAt]);

  // Never keep the token after leaving the screen.
  useEffect(() => () => setQr(null), []);

  async function run(key: string, task: () => Promise<string>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(key);
    setError("");
    setSuccess("");
    try {
      setSuccess(await task());
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  const showQr = () =>
    run("qr", async () => {
      const result = await getMyCollectionQr(deliveryId);
      // Rendered locally; the token is never sent to an external service.
      const image = await QRCode.toDataURL(result.qr_token, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 240,
      });
      const expires = result.expires_at ? new Date(result.expires_at).getTime() : null;
      setNow(Date.now());
      setQr({
        collectionId: result.collection_id,
        image,
        expiresAt: Number.isFinite(expires) ? expires : null,
      });
      return "Show this QR code to warehouse staff. Showing it doesn't confirm collection.";
    });

  const verifyPin = () =>
    run("pin", async () => {
      if (!qr)
        throw new Error("Open your collection QR first so the collection can be identified.");
      if (!/^\d{6}$/.test(pin)) throw new Error("Enter the warehouse's six-digit collection PIN.");
      const result = await verifyWarehouseCollectionPin(qr.collectionId, pin);
      setPin("");
      if (isNegativeResult(result))
        throw new Error("That collection PIN is incorrect. Check it with warehouse staff.");
      setPinVerified(true);
      await onChanged();
      return "Collection PIN verified. Warehouse staff must now approve release.";
    });

  const confirm = () =>
    run("confirm", async () => {
      if (!qr)
        throw new Error("Open your collection QR first so the collection can be identified.");
      await confirmWarehouseCollection(qr.collectionId);
      setQr(null);
      await onChanged();
      return "Collection confirmed. Continue the delivery from My Deliveries.";
    });

  const expired = Boolean(qr && qr.expiresAt && now >= qr.expiresAt);

  return (
    <article className="surface space-y-4 rounded-2xl border p-4 sm:p-5">
      <div>
        <p className="text-xs text-muted-foreground">Delivery reference</p>
        <p className="mt-1 font-mono text-sm font-bold">{deliveryReference(deliveryId)}</p>
      </div>

      {error && <ErrorBox message={error} />}
      {success && <SuccessBox>{success}</SuccessBox>}

      <div className="space-y-3 rounded-xl border border-gold/40 bg-gold/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <QrCode className="h-4 w-4 text-gold" aria-hidden="true" /> 1. Your collection QR
        </h3>
        {qr?.image && !expired ? (
          <div className="flex flex-col items-center gap-2">
            <img
              src={qr.image}
              alt="Your personal collection QR code"
              className="h-56 w-56 rounded-lg bg-white p-2"
            />
            {qr.expiresAt && (
              <p className="text-xs text-muted-foreground">
                Expires in {remaining(qr.expiresAt - now)}
              </p>
            )}
            <p className="text-center text-xs text-muted-foreground">
              Only show this to staff at the warehouse counter. Don't share screenshots.
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {expired
              ? "Your QR code expired. Open a new one."
              : "Open your QR code when you're at the warehouse counter."}
          </p>
        )}
        <button
          type="button"
          onClick={() => void showQr()}
          disabled={busy !== null}
          className="btn btn-outline min-h-11 w-full"
        >
          {busy === "qr" ? "Opening…" : qr ? "Refresh my QR code" : "Show my collection QR"}
        </button>
      </div>

      <div className="space-y-2 rounded-xl border p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <KeyRound className="h-4 w-4 text-gold" aria-hidden="true" /> 2. Warehouse collection PIN
        </h3>
        {pinVerified ? (
          <p className="text-xs text-emerald-600 dark:text-emerald-400">Collection PIN verified.</p>
        ) : (
          <>
            <label htmlFor={`collection-pin-${deliveryId}`} className="text-xs font-semibold">
              PIN given to you by warehouse staff
            </label>
            <input
              id={`collection-pin-${deliveryId}`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(sanitisePinInput(e.target.value))}
              className="field text-center font-mono text-lg tracking-[0.3em]"
              placeholder="••••••"
            />
            <button
              type="button"
              onClick={() => void verifyPin()}
              disabled={busy !== null || pin.length !== 6}
              className="btn btn-primary min-h-11 w-full"
            >
              {busy === "pin" ? "Verifying…" : "Verify collection PIN"}
            </button>
          </>
        )}
      </div>

      <div className="space-y-2 rounded-xl border p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <ShieldCheck className="h-4 w-4 text-gold" aria-hidden="true" /> 3. Release and collection
        </h3>
        {released ? (
          <>
            <p className="text-xs text-muted-foreground">
              The warehouse has approved release of this parcel.
            </p>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={busy !== null}
              className="btn btn-primary min-h-11 w-full"
            >
              {busy === "confirm" ? "Confirming…" : "Confirm I collected the parcel"}
            </button>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            Waiting for warehouse staff to approve release. Don't take the parcel until they do. Use
            Refresh to check.
          </p>
        )}
      </div>
    </article>
  );
}
