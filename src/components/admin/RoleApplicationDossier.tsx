
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileText,
  IdCard,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import {
  DELIVERY_APPLICATION_FIELDS,
  accountAge,
  applicationReference,
  applicationTitle,
  parseDeliveryApplicationData,
  readApplicationData,
  roleLabel,
  statusLabel,
  submittedLegalName,
  type AdminApplicationDossier,
  type DeliveryFieldKey,
  type DossierLoadResult,
} from "@/lib/role-application-dossier";
import {
  cachedReviewTimeline,
  isHistoricalFallback,
  loadReviewTimeline,
  reviewEventKind,
  reviewEventSourceLabel,
  reviewTimelineCacheKey,
  storeReviewTimeline,
  type ReviewEventKind,
  type RoleApplicationReviewEvent,
  type ReviewTimelineResult,
} from "@/lib/role-application-review-timeline";

type RoleApplication = Tables<"role_applications">;

/** "loading" while the secure lookup runs; otherwise the loader's result status/message. */
export type DossierState =
  { status: "loading" } | { status: "ok" } | Exclude<DossierLoadResult, { status: "ok" }>;

const NOT_PROVIDED = "Not provided";
const FJX_UNAVAILABLE = "FJX ID unavailable";

function formatDate(value: string | null | undefined, withTime = true): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(
    "en-ZA",
    withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
  );
}

function statusTone(status: string): string {
  switch (status.toLowerCase()) {
    case "pending":
      return "bg-amber-500/10 text-amber-300 border-amber-500/30";
    case "approved":
      return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
    case "rejected":
      return "bg-red-500/10 text-red-400 border-red-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function ApplicationStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${statusTone(status)}`}
    >
      {statusLabel(status)}
    </span>
  );
}

/** Name shown on the card: submitted legal name, else registered account name, labelled by source. */
function applicantName(
  application: RoleApplication,
  dossier: AdminApplicationDossier | null,
): { name: string; source: string } {
  const legal =
    application.requested_role === "delivery"
      ? submittedLegalName(parseDeliveryApplicationData(readApplicationData(application)))
      : null;
  if (legal) return { name: legal, source: "Submitted legal name" };
  if (dossier?.profile_full_name)
    return { name: dossier.profile_full_name, source: "Registered account name" };
  return { name: "Name unavailable", source: "" };
}

export function applicationSearchText(
  application: RoleApplication,
  dossier: AdminApplicationDossier | null,
): string {
  const { name } = applicantName(application, dossier);
  return [
    name,
    dossier?.profile_full_name ?? "",
    dossier?.fjx_id ?? "",
    application.requested_role,
    roleLabel(application.requested_role),
    application.status,
    application.id,
    applicationReference(application.id),
  ]
    .join(" ")
    .toLowerCase();
}

export function RoleApplicationCard({
  application,
  dossier,
  dossierState,
  onOpen,
}: {
  application: RoleApplication;
  dossier: AdminApplicationDossier | null;
  dossierState: DossierState;
  onOpen: () => void;
}) {
  const { name, source } = applicantName(application, dossier);
  const fjx =
    dossier?.fjx_id ?? (dossierState.status === "loading" ? "Loading FJX ID…" : FJX_UNAVAILABLE);
  return (
    <article className="surface rounded-2xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p
            className={`font-mono text-xs tracking-wide ${dossier?.fjx_id ? "text-gold" : "text-muted-foreground"}`}
          >
            {fjx}
          </p>
          <h3 className="text-lg font-semibold">{applicationTitle(application.requested_role)}</h3>
          <p className="text-sm">
            <span className="text-muted-foreground">Applicant:</span>{" "}
            <span className="font-medium">{name}</span>
            {source && <span className="ml-1 text-xs text-muted-foreground">({source})</span>}
          </p>
        </div>
        <ApplicationStatusBadge status={application.status} />
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Submitted</dt>
          <dd>{formatDate(application.created_at) ?? NOT_PROVIDED}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Application reference</dt>
          <dd className="font-mono">{applicationReference(application.id)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end">
        <button type="button" className="btn btn-primary" onClick={onOpen}>
          <FileText className="mr-2 h-4 w-4" />
          Open Application
        </button>
      </div>
    </article>
  );
}

function Section({
  icon,
  title,
  note,
  children,
}: {
  icon: ReactNode;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border p-4">
      <div className="mb-3 flex items-start gap-2">
        <span className="mt-0.5 text-gold">{icon}</span>
        <div>
          <h3 className="font-semibold">{title}</h3>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  wide = false,
  mono = false,
  fallback = NOT_PROVIDED,
}: {
  label: string;
  value: ReactNode | null | undefined;
  wide?: boolean;
  mono?: boolean;
  fallback?: string;
}) {
  const missing = value === null || value === undefined || value === "";
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={
          missing
            ? "text-sm italic text-amber-400"
            : `text-sm ${mono ? "font-mono" : ""} whitespace-pre-wrap break-words`
        }
      >
        {missing ? fallback : value}
      </dd>
    </div>
  );
}

function AccountIdentity({
  dossier,
  state,
}: {
  dossier: AdminApplicationDossier | null;
  state: DossierState;
}) {
  if (state.status === "loading")
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading secure account records…
      </p>
    );
  if (state.status !== "ok") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{state.message} No account details are shown in place of the verified record.</p>
      </div>
    );
  }
  if (!dossier) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>No verified account record was returned for this application.</p>
      </div>
    );
  }
  const verified = Boolean(dossier.account_confirmed_at);
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <Field label="FJX ID" value={dossier.fjx_id} mono fallback={FJX_UNAVAILABLE} />
      <Field label="Registered account name" value={dossier.profile_full_name} />
      <Field label="Registered email" value={dossier.account_email} />
      <Field
        label="Email verification"
        value={
          verified ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Verified {formatDate(dossier.account_confirmed_at) ?? ""}
            </span>
          ) : (
            <span className="text-amber-400">Not verified</span>
          )
        }
      />
      <Field label="Registered phone" value={dossier.profile_phone} />
      <Field label="Account registered" value={formatDate(dossier.account_created_at)} />
      <Field label="Account age" value={accountAge(dossier.account_created_at)} />
      <Field
        label="Assigned FleJexa roles"
        value={
          dossier.assigned_roles.length ? (
            <span className="flex flex-wrap gap-1">
              {dossier.assigned_roles.map((role) => (
                <span key={role} className="rounded-full bg-muted px-2 py-0.5 text-xs">
                  {roleLabel(role)}
                </span>
              ))}
            </span>
          ) : null
        }
        fallback="No roles assigned"
      />
    </dl>
  );
}

function DeliveryDetails({ application }: { application: RoleApplication }) {
  const parsed = parseDeliveryApplicationData(readApplicationData(application));
  if (!parsed) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          No structured Delivery details were found on this application record. Every field below is
          missing.
        </p>
      </div>
    );
  }
  const wide: DeliveryFieldKey[] = ["delivery_experience", "suitability_statement"];
  const display = (key: DeliveryFieldKey): string | null => {
    const value = parsed.values[key];
    if (value && key === "licence_expiry_date") return formatDate(value, false) ?? value;
    return value;
  };
  return (
    <div className="space-y-3">
      {parsed.missing.length > 0 && (
        <p className="flex items-center gap-2 text-sm text-amber-300">
          <AlertTriangle className="h-4 w-4" />
          {parsed.missing.length} of {DELIVERY_APPLICATION_FIELDS.length} fields not provided
        </p>
      )}
      {parsed.unknownVehicleType && (
        <p className="text-xs text-amber-300">
          Vehicle type is not one of motorcycle, scooter or car. The value is shown exactly as
          submitted.
        </p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        {DELIVERY_APPLICATION_FIELDS.map((field) => (
          <Field
            key={field.key}
            label={field.label}
            value={display(field.key)}
            wide={wide.includes(field.key)}
          />
        ))}
      </dl>
    </div>
  );
}

type TimelineState = { key: string } & (
  | { status: "loading" }
  | Exclude<ReviewTimelineResult, { status: "ok" }>
  | { status: "ok"; events: RoleApplicationReviewEvent[] }
);

/** Loads the selected application's timeline; ignores responses for any other application. */
function useReviewTimeline(application: RoleApplication) {
  const key = reviewTimelineCacheKey(application);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<TimelineState>(() => {
    const cached = cachedReviewTimeline(key);
    return cached ? { key, status: "ok", events: cached } : { key, status: "loading" };
  });

  useEffect(() => {
    const cached = cachedReviewTimeline(key);
    if (cached) {
      setState({ key, status: "ok", events: cached });
      return;
    }
    let active = true;
    setState({ key, status: "loading" });
    void loadReviewTimeline(application.id).then((result) => {
      if (!active) return;
      if (result.status === "ok") storeReviewTimeline(key, result.events);
      setState({ key, ...result });
    });
    return () => {
      active = false;
    };
  }, [key, application.id, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Never show a state that belongs to a different application or review state.
  const current: TimelineState = state.key === key ? state : { key, status: "loading" };
  return { state: current, retry };
}

const EVENT_TITLES: Record<ReviewEventKind, string> = {
  submitted: "Application submitted",
  approved: "Application approved",
  rejected: "Application rejected",
  other: "",
};

const EVENT_TONES: Record<ReviewEventKind, string> = {
  submitted: "bg-sky-400",
  approved: "bg-emerald-400",
  rejected: "bg-red-400",
  other: "bg-muted-foreground",
};

function eventTitle(event: RoleApplicationReviewEvent): string {
  const kind = reviewEventKind(event);
  if (kind !== "other") return EVENT_TITLES[kind];
  const label = event.event_type.replace(/[_-]+/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function TimelineEvent({
  event,
  currentUserId,
}: {
  event: RoleApplicationReviewEvent;
  currentUserId: string | null;
}) {
  const kind = reviewEventKind(event);
  const isDecision = kind === "approved" || kind === "rejected" || Boolean(event.decision);
  const source = reviewEventSourceLabel(event);
  const fallback = isHistoricalFallback(event);
  const actor =
    event.actor_name ??
    (event.actor_user_id && event.actor_user_id === currentUserId ? "You" : null);
  return (
    <li className="relative pl-6" data-testid="review-event" data-kind={kind}>
      <span className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${EVENT_TONES[kind]}`} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">{eventTitle(event)}</p>
        <time className="text-xs text-muted-foreground" dateTime={event.event_at}>
          {formatDate(event.event_at) ?? event.event_at}
        </time>
      </div>
      {isDecision && (
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          <Field label="Reviewer" value={actor} fallback="Reviewer name not recorded" />
          <Field label="Reviewer email" value={event.actor_email} fallback="Email not recorded" />
          <Field
            label="Decision"
            value={event.decision ? statusLabel(event.decision) : null}
            fallback="Not recorded"
          />
          <Field label="Review notes" value={event.review_notes} wide fallback="No review notes" />
        </dl>
      )}
      {source && (
        <p className={`mt-1 text-xs ${fallback ? "text-amber-300" : "text-muted-foreground"}`}>
          {source}
        </p>
      )}
    </li>
  );
}

function ReviewTimeline({
  application,
  currentUserId,
}: {
  application: RoleApplication;
  currentUserId: string | null;
}) {
  const { state, retry } = useReviewTimeline(application);
  const isPending = application.status.toLowerCase() === "pending";

  if (state.status === "loading")
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading review history…
      </p>
    );
  if (state.status !== "ok")
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
        <p className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.message}
        </p>
        <button type="button" className="btn btn-outline px-3 py-1 text-xs" onClick={retry}>
          <RotateCcw className="mr-1 h-3 w-3" />
          Try again
        </button>
      </div>
    );

  const hasDecision = state.events.some((event) => {
    const kind = reviewEventKind(event);
    return kind === "approved" || kind === "rejected";
  });
  return (
    <div className="space-y-3">
      {state.events.length > 0 ? (
        <ol className="space-y-4 border-l border-border pl-2">
          {state.events.map((event) => (
            <TimelineEvent key={event.event_id} event={event} currentUserId={currentUserId} />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">
          No review events have been recorded for this application.
        </p>
      )}
      {isPending && !hasDecision && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          Awaiting review. No decision has been made on this application yet.
        </p>
      )}
    </div>
  );
}

export function RoleApplicationDossier({
  application,
  dossier,
  dossierState,
  currentUserId,
  reviewNote,
  onReviewNoteChange,
  onReview,
  onClose,
}: {
  application: RoleApplication;
  dossier: AdminApplicationDossier | null;
  dossierState: DossierState;
  currentUserId: string | null;
  reviewNote: string;
  onReviewNoteChange: (value: string) => void;
  onReview: (status: "approved" | "rejected") => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const title = applicationTitle(application.requested_role);
  const legalName =
    application.requested_role === "delivery"
      ? submittedLegalName(parseDeliveryApplicationData(readApplicationData(application)))
      : null;
  const isPending = application.status.toLowerCase() === "pending";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} dossier`}
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-2 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[94vh] w-full max-w-4xl overflow-auto rounded-2xl border border-border bg-background shadow-2xl">
        <header className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 border-b border-border bg-background/95 p-4 backdrop-blur sm:p-5">
          <div className="min-w-0">
            <p
              className={`font-mono text-xs ${dossier?.fjx_id ? "text-gold" : "text-muted-foreground"}`}
            >
              {dossier?.fjx_id ?? FJX_UNAVAILABLE}
            </p>
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="text-sm text-muted-foreground">{applicationReference(application.id)}</p>
          </div>
          <div className="flex items-center gap-2">
            <ApplicationStatusBadge status={application.status} />
            <button
              type="button"
              className="btn btn-outline px-3"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="space-y-4 p-4 sm:p-5">
          <Section
            icon={<UserRound className="h-5 w-5" />}
            title="Registered account identity"
            note="From the secure FleJexa account record, not from the application form."
          >
            <AccountIdentity dossier={dossier} state={dossierState} />
          </Section>

          {application.requested_role === "delivery" && (
            <Section
              icon={<IdCard className="h-5 w-5" />}
              title="Submitted legal identity"
              note="Entered by the applicant on this application. Compare with the registered account above."
            >
              <dl className="grid gap-3 sm:grid-cols-2">
                <Field label="Submitted legal name" value={legalName} />
              </dl>
            </Section>
          )}

          <Section icon={<ClipboardList className="h-5 w-5" />} title="Application information">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Field label="Application role" value={roleLabel(application.requested_role)} />
              <Field
                label="Application reference"
                value={<span title={application.id}>{applicationReference(application.id)}</span>}
                mono
              />
              <Field label="Submitted" value={formatDate(application.created_at)} />
              <Field label="Current status" value={statusLabel(application.status)} />
              <Field
                label="Application message"
                value={application.application_message}
                wide
                fallback="No message provided"
              />
            </dl>
          </Section>

          {application.requested_role === "delivery" && (
            <Section
              icon={<Truck className="h-5 w-5" />}
              title="Delivery application details"
              note="Exactly as submitted. Documents and profile photos are collected after approval."
            >
              <DeliveryDetails application={application} />
            </Section>
          )}

          <Section
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Review history"
            note="Recorded events for this application, oldest first."
          >
            <ReviewTimeline application={application} currentUserId={currentUserId} />
          </Section>

          {isPending && (
            <Section
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Decision"
              note="Approval verifies the requested role and adds that role to the applicant's existing FleJexa identity. Employment activation, operational assignments and payments remain separate processes."
            >
              <div className="space-y-3">
                <textarea
                  className="field w-full"
                  rows={3}
                  placeholder="Optional review note"
                  value={reviewNote}
                  onChange={(event) => onReviewNoteChange(event.target.value)}
                  aria-label="Review note"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn btn-primary"
                    type="button"
                    onClick={() => onReview("approved")}
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Approve application
                  </button>
                  <button
                    className="btn btn-outline"
                    type="button"
                    onClick={() => onReview("rejected")}
                  >
                    Reject
                  </button>
                </div>
              </div>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
