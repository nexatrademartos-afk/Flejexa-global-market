// Review history for one role application, from the secure audited RPC
// public.admin_get_role_application_review_timeline(p_application_id uuid).
// The database decides who may read it. Nothing here reads authentication tables or invents events.
import { supabase } from "@/integrations/supabase/client";

export const REVIEW_TIMELINE_RPC = "admin_get_role_application_review_timeline";

/** One row exactly as returned by the RPC, after validation. */
export interface RoleApplicationReviewEvent {
  event_id: string;
  application_id: string;
  event_type: string;
  event_at: string;
  actor_user_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  decision: string | null;
  review_notes: string | null;
  event_source: string | null;
}

export type ReviewEventKind = "submitted" | "approved" | "rejected" | "other";

export type ReviewTimelineResult =
  | { status: "ok"; events: RoleApplicationReviewEvent[] }
  | { status: "unavailable"; message: string }
  | { status: "denied"; message: string }
  | { status: "error"; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

/**
 * Validates RPC rows for one application. Rows without an ID, a type, a valid timestamp,
 * or belonging to another application are dropped rather than repaired. Sorted oldest first.
 */
export function parseReviewTimeline(
  raw: unknown,
  applicationId: string,
): RoleApplicationReviewEvent[] {
  if (!Array.isArray(raw)) return [];
  const events: RoleApplicationReviewEvent[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const eventId = text(item["event_id"]);
    const rowApplication = text(item["application_id"]);
    const eventType = text(item["event_type"]);
    const eventAt = text(item["event_at"]);
    if (!eventId || !eventType || !eventAt || rowApplication !== applicationId) continue;
    if (Number.isNaN(new Date(eventAt).getTime()) || seen.has(eventId)) continue;
    seen.add(eventId);
    events.push({
      event_id: eventId,
      application_id: rowApplication,
      event_type: eventType,
      event_at: eventAt,
      actor_user_id: text(item["actor_user_id"]),
      actor_name: text(item["actor_name"]),
      actor_email: text(item["actor_email"]),
      decision: text(item["decision"]),
      review_notes: text(item["review_notes"]),
      event_source: text(item["event_source"]),
    });
  }
  return events.sort((a, b) => new Date(a.event_at).getTime() - new Date(b.event_at).getTime());
}

/** Classifies an event from its actual type and decision. Unknown values stay "other" and keep their raw label. */
export function reviewEventKind(event: RoleApplicationReviewEvent): ReviewEventKind {
  const type = event.event_type.toLowerCase();
  const decision = (event.decision ?? "").toLowerCase();
  if (type.includes("submit")) return "submitted";
  if (decision.startsWith("approv") || type.includes("approv")) return "approved";
  if (decision.startsWith("reject") || type.includes("reject")) return "rejected";
  return "other";
}

/** True when the row came from the stored review fields rather than an audit-log entry. */
export function isHistoricalFallback(event: RoleApplicationReviewEvent): boolean {
  const source = (event.event_source ?? "").toLowerCase();
  return source.includes("fallback") || source.includes("historical") || source.includes("legacy");
}

export function reviewEventSourceLabel(event: RoleApplicationReviewEvent): string | null {
  if (!event.event_source) return null;
  if (isHistoricalFallback(event)) return "Historical review record (no matching audit entry)";
  if (event.event_source.toLowerCase().includes("audit")) return "Audit log";
  return `Source: ${event.event_source}`;
}

type UntypedRpc = (
  fn: string,
  args: { p_application_id: string },
) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;

/** Loads one application's timeline. Never substitutes events when the RPC refuses or fails. */
export async function loadReviewTimeline(applicationId: string): Promise<ReviewTimelineResult> {
  // Not in the generated Database types yet; called by name with a narrow signature.
  const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;
  try {
    const { data, error } = await rpc(REVIEW_TIMELINE_RPC, { p_application_id: applicationId });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") {
        return { status: "unavailable", message: "The review history service is not available." };
      }
      if (
        error.code === "42501" ||
        error.code === "PGRST301" ||
        /permission|not allowed|forbidden/i.test(error.message)
      ) {
        return {
          status: "denied",
          message: "Your account is not permitted to view this application's review history.",
        };
      }
      return { status: "error", message: "Could not load the review history. Please try again." };
    }
    return { status: "ok", events: parseReviewTimeline(data, applicationId) };
  } catch {
    return { status: "error", message: "Could not load the review history. Please try again." };
  }
}

// Successful results are cached per application and review state, so reopening the same dossier
// does not refetch, while a new decision (status/reviewed_at change) loads fresh events.
const cache = new Map<string, RoleApplicationReviewEvent[]>();

export function reviewTimelineCacheKey(application: {
  id: string;
  status: string;
  reviewed_at: string | null;
}): string {
  return `${application.id}|${application.status}|${application.reviewed_at ?? ""}`;
}

export function cachedReviewTimeline(key: string): RoleApplicationReviewEvent[] | undefined {
  return cache.get(key);
}

export function storeReviewTimeline(key: string, events: RoleApplicationReviewEvent[]): void {
  cache.set(key, events);
}

export function clearReviewTimelineCache(): void {
  cache.clear();
}
