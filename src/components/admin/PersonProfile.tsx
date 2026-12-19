
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wallet,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  loadReviewTimeline,
  reviewEventKind,
  reviewEventSourceLabel,
  type RoleApplicationReviewEvent,
} from "@/lib/role-application-review-timeline";
import type { Json } from "@/integrations/supabase/types";

type PersonProfileRow = {
  user_id: string;
  fjx_id: string;
  full_name: string | null;
  account_email: string | null;
  email_verified: boolean;
  account_created_at: string;
  phone: string | null;
  wallet_number: string | null;
  wallet_status: string | null;
  role_memberships: Json;
  applications: Json;
};

type JsonRecord = { [key: string]: Json | undefined };

function isRecord(value: Json): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function records(value: Json): JsonRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function stringValue(value: Json | undefined): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not recorded";

  return date.toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function roleLabel(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}


function ApplicationReviewHistory({
  applicationId,
}: {
  applicationId: string;
}) {
  const [events, setEvents] = useState<RoleApplicationReviewEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      setLoading(true);
      setMessage("");

      const result = await loadReviewTimeline(applicationId);

      if (!active) return;

      if (result.status === "ok") {
        setEvents(result.events);
      } else {
        setEvents([]);
        setMessage(result.message);
      }

      setLoading(false);
    }

    void loadHistory();

    return () => {
      active = false;
    };
  }, [applicationId]);

  return (
    <div className="mt-4 border-t border-border pt-3">
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Clock className="h-4 w-4 text-gold" />
        Application review timeline
      </h4>

      {loading && (
        <p className="text-xs text-muted-foreground">
          Loading secure review history…
        </p>
      )}

      {!loading && message && (
        <p className="text-xs text-amber-400">{message}</p>
      )}

      {!loading && !message && events.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No review events have been recorded.
        </p>
      )}

      {!loading && !message && events.length > 0 && (
        <ol className="space-y-3 border-l border-border pl-4">
          {events.map((event) => {
            const kind = reviewEventKind(event);
            const source = reviewEventSourceLabel(event);

            return (
              <li key={event.event_id} className="space-y-1">
                <p className="text-sm font-medium">
                  {kind === "submitted"
                    ? "Application submitted"
                    : kind === "approved"
                      ? "Application approved"
                      : kind === "rejected"
                        ? "Application rejected"
                        : event.event_type}
                </p>

                <p className="text-xs text-muted-foreground">
                  {formatDate(event.event_at)}
                </p>

                {event.actor_name && (
                  <p className="text-xs">
                    Reviewer: {event.actor_name}
                  </p>
                )}

                {event.review_notes && (
                  <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                    {event.review_notes}
                  </p>
                )}

                {source && (
                  <p className="text-xs text-muted-foreground">
                    {source}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function PersonProfile({
  userId,
  onBack,
  backLabel = "Back to All People",
}: {
  userId: string;
  onBack: () => void;
  backLabel?: string;
}) {
  const [profile, setProfile] = useState<PersonProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadProfile() {
    setLoading(true);
    setError("");

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "admin_get_person_profile",
        { p_user_id: userId },
      );

      if (rpcError) throw new Error(rpcError.message);

      const row = (data ?? [])[0] as PersonProfileRow | undefined;

      if (!row) {
        throw new Error("No person profile was returned for this account.");
      }

      setProfile(row);
    } catch (err) {
      setProfile(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load this person's profile.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const { data, error: rpcError } = await supabase.rpc(
          "admin_get_person_profile",
          { p_user_id: userId },
        );

        if (rpcError) throw new Error(rpcError.message);

        const row = (data ?? [])[0] as PersonProfileRow | undefined;

        if (!row) {
          throw new Error("No person profile was returned for this account.");
        }

        if (active) setProfile(row);
      } catch (err) {
        if (active) {
          setProfile(null);
          setError(
            err instanceof Error
              ? err.message
              : "Could not load this person's profile.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [userId]);

  const roles = profile ? records(profile.role_memberships) : [];
  const applications = profile ? records(profile.applications) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            People & Accounts
          </p>
          <h2 className="mt-1 text-xl font-bold">Person Profile</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Central read-only account and role information.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={onBack}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {backLabel}
        </button>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading secure person profile…
        </p>
      )}

      {!loading && error && (
        <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <p className="flex items-center gap-2 text-sm text-red-300">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void loadProfile()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try again
          </button>
        </div>
      )}

      {!loading && !error && profile && (
        <>
          <section className="rounded-2xl border border-border p-5">
            <div className="flex flex-wrap items-start gap-4">
              <span className="grid h-14 w-14 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
                <UserRound className="h-7 w-7" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm text-gold">
                  {profile.fjx_id}
                </p>
                <h3 className="mt-1 text-xl font-bold">
                  {profile.full_name || "Name not recorded"}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Permanent FleJexa identity
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border p-4">
            <h3 className="mb-4 flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-5 w-5 text-gold" />
              Account information
            </h3>

            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Registered name</dt>
                <dd className="mt-1 text-sm">
                  {profile.full_name || "Not recorded"}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">FJX ID</dt>
                <dd className="mt-1 font-mono text-sm">{profile.fjx_id}</dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Registered email</dt>
                <dd className="mt-1 flex items-center gap-2 break-all text-sm">
                  <Mail className="h-4 w-4 shrink-0 text-gold" />
                  {profile.account_email || "Not recorded"}
                </dd>
                <p className={`mt-1 text-xs ${
                  profile.email_verified ? "text-emerald-400" : "text-amber-400"
                }`}>
                  {profile.email_verified ? "Email verified" : "Email not verified"}
                </p>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Phone</dt>
                <dd className="mt-1 text-sm">
                  {profile.phone || "Not recorded"}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Account registered</dt>
                <dd className="mt-1 text-sm">
                  {formatDate(profile.account_created_at)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-border p-4">
            <h3 className="mb-3 font-semibold">Assigned role memberships</h3>

            {roles.length ? (
              <div className="flex flex-wrap gap-2">
                {roles.map((role, index) => {
                  const name = stringValue(role.role);

                  return (
                    <span
                      key={`${name ?? "role"}-${index}`}
                      className="rounded-full border border-border px-3 py-1.5 text-sm"
                    >
                      {name ? roleLabel(name) : "Role not recorded"}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No role memberships were returned.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-border p-4">
            <h3 className="mb-3 font-semibold">Role applications</h3>

            {applications.length ? (
              <div className="space-y-3">
                {applications.map((application, index) => {
                  const role = stringValue(application.requested_role);
                  const status = stringValue(application.status);
                const applicationId = stringValue(application.application_id);

                  return (
                    <article
                      key={
                        stringValue(application.application_id) ??
                        `${role ?? "application"}-${index}`
                      }
                      className="rounded-lg border border-border p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">
                          {role ? roleLabel(role) : "Role not recorded"}
                        </p>
                        <span className="rounded-full bg-muted px-2 py-1 text-xs">
                          {status ? roleLabel(status) : "Status not recorded"}
                        </span>
                      </div>

                      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-muted-foreground">Submitted</dt>
                          <dd>{formatDate(stringValue(application.submitted_at))}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Reviewed</dt>
                          <dd>{formatDate(stringValue(application.reviewed_at))}</dd>
                        </div>
                      </dl>
                                        {applicationId && (
                        <ApplicationReviewHistory
                          applicationId={applicationId}
                        />
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No visible role applications were returned.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-border p-4">
            <h3 className="mb-3 flex items-center gap-2 font-semibold">
              <Wallet className="h-5 w-5 text-gold" />
              Existing wallet
            </h3>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Wallet reference</dt>
                <dd className="mt-1 break-all font-mono text-sm">
                  {profile.wallet_number || "No wallet currently linked"}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Wallet status</dt>
                <dd className="mt-1 text-sm">
                  {profile.wallet_number
                    ? profile.wallet_status || "Not recorded"
                    : "Not applicable"}
                </dd>
              </div>
            </dl>
          </section>

          <p className="text-xs text-muted-foreground">
            This profile is read-only. Account identity, role memberships,
            applications and wallet records are not edited from this screen.
          </p>
        </>
      )}
    </div>
  );
}
