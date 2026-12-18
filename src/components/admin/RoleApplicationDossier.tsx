import { useEffect, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileText,
  IdCard,
  Loader2,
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
  const reviewer = application.reviewed_by
    ? application.reviewed_by === currentUserId
      ? "You"
      : `Reviewer account ${application.reviewed_by.slice(0, 8)}`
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
            note="Only what this application record stores. A full event timeline is not recorded yet."
          >
            <dl className="grid gap-3 sm:grid-cols-2">
              <Field label="Submitted" value={formatDate(application.created_at)} />
              <Field label="Current status" value={statusLabel(application.status)} />
              <Field
                label="Reviewed"
                value={formatDate(application.reviewed_at)}
                fallback="Not reviewed yet"
              />
              <Field label="Reviewer" value={reviewer} fallback="Not recorded" />
              <Field
                label="Review notes"
                value={application.review_notes}
                wide
                fallback="No review notes"
              />
            </dl>
          </Section>

          {isPending && (
            <Section
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Decision"
              note="Approving updates the application only. Role assignment and Delivery onboarding remain separate steps."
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
