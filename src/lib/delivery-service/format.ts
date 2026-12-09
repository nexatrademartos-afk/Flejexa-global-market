import { courierStatusLabel } from "@/lib/courier-delivery";
import { formatZar } from "@/lib/q-points";

/** Cents → South African rand. Returns null when the backend sent no amount. */
export function formatCents(cents: number | null | undefined): string | null {
  if (cents === null || cents === undefined || !Number.isFinite(Number(cents))) return null;
  return formatZar(Number(cents) / 100); // same Rand format as the rest of the site
}

export function formatDistance(km: number | null | undefined): string | null {
  if (km === null || km === undefined || !Number.isFinite(Number(km))) return null;
  const n = Number(km);
  return n < 1 ? `${Math.round(n * 1000)} m` : `${n.toFixed(1)} km`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "Not recorded"
    : d.toLocaleString("en-ZA", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function mapsLink(address: string | null | undefined): string | null {
  const clean = (address || "").trim();
  return clean
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`
    : null;
}

export const ACTIVE_DELIVERY_STATUSES = [
  "assigned",
  "accepted",
  "picked_up",
  "out_for_delivery",
  "arrived",
];
export const LEGACY_FULFILLMENT_STATE = "legacy_uncontrolled";

export const isLegacyJob = (job: { fulfillment_state: string | null }) =>
  job.fulfillment_state === LEGACY_FULFILLMENT_STATE;

export const isActiveJob = (job: { status: string; fulfillment_state: string | null }) =>
  !isLegacyJob(job) && ACTIVE_DELIVERY_STATUSES.includes(job.status);

/** Warehouse-controlled job waiting for collection (accepted, released or not). */
export const needsWarehouseCollection = (job: {
  status: string;
  warehouse_id: string | null;
  fulfillment_state: string | null;
}) => !isLegacyJob(job) && Boolean(job.warehouse_id) && job.status === "accepted";

export function humanise(value: string | null | undefined, fallback = "Not available"): string {
  if (!value) return fallback;
  return value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export { courierStatusLabel };
