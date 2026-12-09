/**
 * Courier delivery helpers (frontend only).
 *
 * The backend is authoritative for every delivery transition, PIN challenge and
 * handover. These helpers only decide which actions to *offer* for a status and
 * format labels. They never change a delivery on their own.
 */

export type CourierAdvanceAction = "accepted" | "picked_up" | "out_for_delivery" | "arrived";

/**
 * Next step offered for each status, passed as `p_action` to
 * courier_advance_delivery. The action string is the target status in the
 * documented lifecycle: assigned → accepted → picked_up → out_for_delivery → arrived.
 */
export const COURIER_NEXT_ACTION: Record<
  string,
  { action: CourierAdvanceAction; label: string } | undefined
> = {
  assigned: { action: "accepted", label: "Accept delivery" },
  accepted: { action: "picked_up", label: "Mark parcel collected" },
  picked_up: { action: "out_for_delivery", label: "Start delivery" },
  out_for_delivery: { action: "arrived", label: "Mark arrived at customer" },
};

export function nextCourierAction(status: string) {
  return COURIER_NEXT_ACTION[status] ?? null;
}

export const COURIER_STATUS_LABELS: Record<string, string> = {
  pending_assignment: "Waiting for assignment",
  assigned: "Assigned to you",
  accepted: "Accepted",
  picked_up: "Parcel collected",
  out_for_delivery: "Out for delivery",
  arrived: "Arrived at customer",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
  disputed: "Under review",
};

export function courierStatusLabel(status: string): string {
  return COURIER_STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

export const DELIVERY_EVENT_LABELS: Record<string, string> = {
  created: "Delivery record created",
  courier_assigned: "Courier assigned",
  courier_accepted: "Courier accepted the delivery",
  picked_up: "Parcel collected",
  out_for_delivery: "Parcel is out for delivery",
  arrived: "Courier arrived",
  otp_issued: "Receipt verification code requested",
  otp_verified: "Receipt verification completed",
  delivery_pin_requested: "Delivery PIN requested by courier",
  delivery_pin_verified: "Delivery PIN verified",
  delivery_pin_attempt_failed: "Incorrect delivery PIN entered",
  customer_accepted: "Customer confirmed receipt",
  completed: "Delivery completed",
  failed: "Delivery attempt failed",
  disputed: "Delivery issue reported",
  cancelled: "Delivery cancelled",
};

export function deliveryEventLabel(event: string): string {
  return DELIVERY_EVENT_LABELS[event] ?? event.replace(/_/g, " ");
}

/** Only six digits are accepted by the PIN input. */
export function sanitisePinInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

/** Customer-facing delivery reference derived from the job ID (as the Delivery Centre shows it). */
export function deliveryReference(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export function newRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  // RFC 4122 v4 fallback using getRandomValues.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
