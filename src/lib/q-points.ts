import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Q Points v2 — customer-facing frontend helpers.
 *
 * The backend is authoritative for every reward: it calculates, approves,
 * cancels and totals Q Points. Nothing in this file calculates or approves a
 * reward. It only reads the backend contract and formats it for display:
 *
 * - get_q_points_summary() -> approved/active v2 balance and carry-forward
 * - reward_points (program_version = 'v2')  -> Q Points v2 history
 * - reward_points (program_version IS NULL) -> legacy rewards, kept separate
 * - orders.order_reference                  -> public order references
 */

/** Official display rate: 1 Q Point = R0.20 FleJexa shopping credit. */
export const Q_POINT_VALUE_ZAR = 0.2;

export type QPointsSummary = {
  totalPoints: number;
  shoppingCreditZar: number;
  carryForwardZar: number;
};

export type RewardStatusKind = "pending" | "approved" | "cancelled" | "other";

export type RewardRecord = {
  id: string;
  points: number;
  status: string;
  reason: string | null;
  creditValueZar: number | null;
  createdAt: string;
  orderId: string | null;
  /** Public order reference (e.g. "#FJX-..."). Never an internal UUID. */
  orderReference: string | null;
};

export type QPointsData = {
  summary: QPointsSummary | null;
  summaryError: string | null;
  v2: RewardRecord[];
  v2Error: string | null;
  legacy: RewardRecord[];
  legacyError: string | null;
};

// The generated Supabase types predate the Q Points v2 contract
// (program_version, credit_value_zar, get_q_points_summary), so these reads
// use an untyped view of the same authenticated client.
const db = supabase as unknown as SupabaseClient;

const zarFormatter = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats Rand consistently, e.g. "R 12.40". */
export function formatZar(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return zarFormatter.format(safe).replace(/\u00a0/g, " ");
}

export function formatPoints(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString("en-ZA")} ${Math.abs(safe) === 1 ? "Q Point" : "Q Points"}`;
}

/** Converts points to their shopping-credit value at the official display rate. */
export function pointsToZar(points: number): number {
  const safe = Number.isFinite(points) ? points : 0;
  return Math.round(safe * Q_POINT_VALUE_ZAR * 100) / 100;
}

/**
 * Credit value of a record: the backend's credit_value_zar when present,
 * otherwise the official conversion of the backend's own points figure.
 */
export function recordCreditZar(record: Pick<RewardRecord, "points" | "creditValueZar">): number {
  return record.creditValueZar ?? pointsToZar(record.points);
}

export function classifyRewardStatus(status: string | null | undefined): RewardStatusKind {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "pending") return "pending";
  if (s === "approved" || s === "active") return "approved";
  if (
    s === "cancelled" ||
    s === "canceled" ||
    s === "rejected" ||
    s === "reversed" ||
    s === "expired"
  ) {
    return "cancelled";
  }
  return "other";
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  active: "Approved",
  cancelled: "Cancelled",
  canceled: "Cancelled",
  rejected: "Rejected",
  reversed: "Reversed",
  expired: "Expired",
};

export function rewardStatusLabel(status: string | null | undefined): string {
  const s = (status ?? "").trim().toLowerCase();
  if (STATUS_LABELS[s]) return STATUS_LABELS[s];
  if (!s) return "Unknown";
  const words = s.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Only real public references are shown; anything else is treated as missing. */
export function publicOrderReference(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const ref = value.trim();
  if (!ref) return null;
  // Guard against an internal UUID ever being shown as a reference.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref)) return null;
  return ref;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Normalises the get_q_points_summary() response (single row or row array). */
export function parseQPointsSummary(data: unknown): QPointsSummary {
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null | undefined;
  if (!row || typeof row !== "object") {
    return { totalPoints: 0, shoppingCreditZar: 0, carryForwardZar: 0 };
  }
  const totalPoints = toNumber(row.total_points) ?? 0;
  return {
    totalPoints,
    shoppingCreditZar: toNumber(row.shopping_credit_zar) ?? pointsToZar(totalPoints),
    carryForwardZar: toNumber(row.carry_forward_zar) ?? 0,
  };
}

type RawReward = {
  id: string;
  points: number | string | null;
  status: string | null;
  reason: string | null;
  credit_value_zar?: number | string | null;
  created_at: string;
  order_id: string | null;
};

function toRecord(row: RawReward, refs: Map<string, string | null>): RewardRecord {
  return {
    id: row.id,
    points: toNumber(row.points) ?? 0,
    status: row.status ?? "",
    reason: row.reason,
    creditValueZar: toNumber(row.credit_value_zar),
    createdAt: row.created_at,
    orderId: row.order_id,
    orderReference: row.order_id ? (refs.get(row.order_id) ?? null) : null,
  };
}

function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message || fallback;
  }
  return fallback;
}

async function loadOrderReferences(orderIds: string[]): Promise<Map<string, string | null>> {
  const refs = new Map<string, string | null>();
  const unique = [...new Set(orderIds.filter(Boolean))];
  if (unique.length === 0) return refs;
  const { data, error } = await db.from("orders").select("id, order_reference").in("id", unique);
  if (error) return refs; // References fall back to "unavailable"; never to UUIDs.
  for (const row of (data ?? []) as { id: string; order_reference: unknown }[]) {
    refs.set(row.id, publicOrderReference(row.order_reference));
  }
  return refs;
}

/** Approved/active Q Points v2 balance and carry-forward, from the backend. */
export async function fetchQPointsSummary(): Promise<QPointsSummary> {
  const { data, error } = await db.rpc("get_q_points_summary");
  if (error) throw error;
  return parseQPointsSummary(data);
}

/** Loads everything the customer rewards page needs. Each part fails independently. */
export async function fetchQPointsData(userId: string): Promise<QPointsData> {
  const v2Columns = "id, points, status, reason, credit_value_zar, created_at, order_id";
  const legacyColumns = "id, points, status, reason, created_at, order_id";

  const [summaryResult, v2Result, legacyResult] = await Promise.allSettled([
    fetchQPointsSummary(),
    db
      .from("reward_points")
      .select(v2Columns)
      .eq("user_id", userId)
      .eq("program_version", "v2")
      .order("created_at", { ascending: false }),
    db
      .from("reward_points")
      .select(legacyColumns)
      .eq("user_id", userId)
      .is("program_version", null)
      .order("created_at", { ascending: false }),
  ]);

  let v2Rows: RawReward[] = [];
  let v2Error: string | null = null;
  if (v2Result.status === "rejected")
    v2Error = errorMessage(v2Result.reason, "We couldn't load your Q Points history.");
  else if (v2Result.value.error)
    v2Error = errorMessage(v2Result.value.error, "We couldn't load your Q Points history.");
  else v2Rows = (v2Result.value.data ?? []) as RawReward[];

  let legacyRows: RawReward[] = [];
  let legacyError: string | null = null;
  if (legacyResult.status === "rejected")
    legacyError = errorMessage(legacyResult.reason, "We couldn't load your legacy rewards.");
  else if (legacyResult.value.error)
    legacyError = errorMessage(legacyResult.value.error, "We couldn't load your legacy rewards.");
  else legacyRows = (legacyResult.value.data ?? []) as RawReward[];

  const refs = await loadOrderReferences(
    [...v2Rows, ...legacyRows].map((r) => r.order_id).filter((id): id is string => !!id),
  );

  return {
    summary: summaryResult.status === "fulfilled" ? summaryResult.value : null,
    summaryError:
      summaryResult.status === "rejected"
        ? errorMessage(summaryResult.reason, "We couldn't load your Q Points balance.")
        : null,
    v2: v2Rows.map((r) => toRecord(r, refs)),
    v2Error,
    legacy: legacyRows.map((r) => toRecord(r, refs)),
    legacyError,
  };
}

/** Pending Q Points v2 total. Display only — pending points are never spendable. */
export function pendingTotals(records: RewardRecord[]): {
  points: number;
  creditZar: number;
  count: number;
} {
  return records
    .filter((r) => classifyRewardStatus(r.status) === "pending")
    .reduce(
      (acc, r) => ({
        points: acc.points + r.points,
        creditZar: Math.round((acc.creditZar + recordCreditZar(r)) * 100) / 100,
        count: acc.count + 1,
      }),
      { points: 0, creditZar: 0, count: 0 },
    );
}
