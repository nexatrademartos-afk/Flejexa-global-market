
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  loadReviewTimeline,
  reviewEventKind,
  type RoleApplicationReviewEvent,
} from "@/lib/role-application-review-timeline";
import { roleLabel, statusLabel } from "@/lib/role-application-dossier";

type StaffDirectoryRow = {
  user_id: string;
  fjx_id: string;
  full_name: string | null;
  account_email: string | null;
  email_verified: boolean;
  account_created_at: string | null;
  phone: string | null;
  wallet_number: string | null;
  wallet_status: string | null;
  assigned_roles: string[];
};

type StaffRoleMembership = {
  role: string;
  assigned_at: string | null;
};

type StaffApplication = {
  application_id: string;
  requested_role: string;
  status: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

type StaffProfile = StaffDirectoryRow & {
  role_memberships: StaffRoleMembership[];
  applications: StaffApplication[];
};

type RpcError = { code?: string; message: string } | null;

type StaffRpc = (
  name: string,
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: RpcError }>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.filter(
    (item): item is string =>
      typeof item === "string" && item.trim().length > 0,
  );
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

function parseDirectory(raw: unknown): StaffDirectoryRow[] {
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((item) => {
    if (!isRecord(item)) return [];

    const userId = readText(item.user_id);
    const fjxId = readText(item.fjx_id);

    if (!userId || !fjxId) return [];

    return [{
      user_id: userId,
      fjx_id: fjxId,
      full_name: readText(item.full_name),
      account_email: readText(item.account_email),
      email_verified: item.email_verified === true,
      account_created_at: readText(item.account_created_at),
      phone: readText(item.phone),
      wallet_number: readText(item.wallet_number),
      wallet_status: readText(item.wallet_status),
      assigned_roles: readStringArray(item.assigned_roles),
    }];
  });
}

function parseProfile(raw: unknown): StaffProfile | null {
  if (!Array.isArray(raw) || !isRecord(raw[0])) return null;

  const item = raw[0];
  const userId = readText(item.user_id);
  const fjxId = readText(item.fjx_id);

  if (!userId || !fjxId) return null;

  const memberships: StaffRoleMembership[] = Array.isArray(item.role_memberships)
    ? item.role_memberships.flatMap((entry) => {
        if (!isRecord(entry)) return [];

        const role = readText(entry.role);
        if (!role) return [];

        return [{
          role,
          assigned_at: readText(entry.assigned_at),
        }];
      })
    : [];

  const applications: StaffApplication[] = Array.isArray(item.applications)
    ? item.applications.flatMap((entry) => {
        if (!isRecord(entry)) return [];

        const applicationId = readText(entry.application_id);
        const requestedRole = readText(entry.requested_role);
        const status = readText(entry.status);

        if (!applicationId || !requestedRole || !status) return [];

        return [{
          application_id: applicationId,
          requested_role: requestedRole,
          status,
          submitted_at: readText(entry.submitted_at),
          reviewed_at: readText(entry.reviewed_at),
          reviewed_by: readText(entry.reviewed_by),
        }];
      })
    : [];

  return {
    user_id: userId,
    fjx_id: fjxId,
    full_name: readText(item.full_name),
    account_email: readText(item.account_email),
    email_verified: item.email_verified === true,
    account_created_at: readText(item.account_created_at),
    phone: readText(item.phone),
    wallet_number: readText(item.wallet_number),
    wallet_status: readText(item.wallet_status),
    assigned_roles: readStringArray(item.assigned_roles),
    role_memberships: memberships,
    applications,
  };
}

function StaffApplicationHistory({
  application,
}: {
  application: StaffApplication;
}) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<RoleApplicationReviewEvent[]>([]);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");

    const result = await loadReviewTimeline(application.application_id);

    if (result.status === "ok") {
      setEvents(result.events);
    } else {
      setEvents([]);
      setError(result.message);
    }

    setLoading(false);
  }, [application.application_id]);

  useEffect(() => {
    let active = true;

    void loadReviewTimeline(application.application_id).then((result) => {
      if (!active) return;

      if (result.status === "ok") {
        setEvents(result.events);
      } else {
        setError(result.message);
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [application.application_id]);

  return (
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer list-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-semibold">{roleLabel(application.requested_role)}</p>
            <p className="text-xs text-muted-foreground">
              Submitted {formatDate(application.submitted_at)}
            </p>
          </div>

          <span className="rounded-full border border-border px-2 py-1 text-xs">
            {statusLabel(application.status)}
          </span>
        </div>
      </summary>

      <div className="mt-4 space-y-3 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">
          Application reference: {application.application_id}
        </p>

        {application.reviewed_at && (
          <p className="text-sm">
            Last recorded review: {formatDate(application.reviewed_at)}
          </p>
        )}

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading review history…
          </p>
        ) : error ? (
          <div className="space-y-2">
            <p className="text-sm text-amber-300">{error}</p>
            <button
              type="button"
              className="btn btn-outline text-xs"
              onClick={() => void loadHistory()}
            >
              <RefreshCw className="mr-1 inline h-3 w-3" />
              Retry history
            </button>
          </div>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No review events have been recorded.
          </p>
        ) : (
          <ol className="space-y-3 border-l border-border pl-4">
            {events.map((event) => {
              const kind = reviewEventKind(event);

              return (
                <li key={event.event_id} className="space-y-1">
                  <p className="text-sm font-semibold">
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
                    <p className="text-sm">
                      Reviewer: {event.actor_name}
                    </p>
                  )}

                  {event.review_notes && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {event.review_notes}
                    </p>
                  )}

                  {event.event_source && (
                    <p className="text-xs text-muted-foreground">
                      Source: {event.event_source}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </details>
  );
}

function StaffProfilePanel({
  userId,
  onClose,
}: {
  userId: string;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const rpc = supabase.rpc.bind(supabase) as unknown as StaffRpc;

      const { data, error: rpcError } = await rpc(
        "admin_get_staff_profile",
        { p_user_id: userId },
      );

      if (rpcError) throw new Error(rpcError.message);

      const parsed = parseProfile(data);

      if (!parsed) {
        throw new Error("No verified staff profile was returned.");
      }

      setProfile(parsed);
    } catch (err) {
      setProfile(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load this staff profile.",
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Staff profile"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-2 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="max-h-[94vh] w-full max-w-4xl overflow-auto rounded-2xl border border-border bg-background shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background/95 p-4 backdrop-blur">
          <div>
            <p className="text-xs text-gold">FLEJEXA STAFF DIRECTORY</p>
            <h2 className="text-xl font-bold">Person profile</h2>
          </div>

          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="space-y-5 p-4 sm:p-6">
          {loading && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading secure staff profile…
            </p>
          )}

          {!loading && error && (
            <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
              <p className="text-sm text-red-300">{error}</p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => void loadProfile()}
              >
                <RefreshCw className="mr-2 inline h-4 w-4" />
                Retry
              </button>
            </div>
          )}

          {!loading && profile && (
            <>
              <section className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm text-gold">{profile.fjx_id}</p>
                    <h3 className="mt-1 text-2xl font-bold">
                      {profile.full_name || "Name not recorded"}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Permanent FleJexa identity
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 px-3 py-1 text-xs text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                    Identity record
                  </span>
                </div>
              </section>

              <section className="rounded-xl border border-border p-4">
                <h3 className="mb-3 font-semibold">Account details</h3>

                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Registered email</dt>
                    <dd className="break-all text-sm">{profile.account_email || "Not recorded"}</dd>
                  </div>

                  <div>
                    <dt className="text-xs text-muted-foreground">Email verification</dt>
                    <dd className={`text-sm ${profile.email_verified ? "text-emerald-400" : "text-amber-400"}`}>
                      {profile.email_verified ? "Verified" : "Not verified"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-muted-foreground">Phone</dt>
                    <dd className="text-sm">{profile.phone || "Not recorded"}</dd>
                  </div>

                  <div>
                    <dt className="text-xs text-muted-foreground">Account created</dt>
                    <dd className="text-sm">{formatDate(profile.account_created_at)}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-xl border border-border p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-gold" />
                  <h3 className="font-semibold">Existing FleJexa wallet</h3>
                </div>

                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Wallet ID / number</dt>
                    <dd className="font-mono text-sm">
                      {profile.wallet_number || "Not yet created"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-muted-foreground">Wallet status</dt>
                    <dd className="text-sm">
                      {profile.wallet_status || "No wallet record"}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-xs text-muted-foreground">
                  This screen only displays an existing wallet record. It does not create,
                  activate, or modify a wallet.
                </p>
              </section>

              <section className="rounded-xl border border-border p-4">
                <h3 className="mb-3 font-semibold">Role memberships</h3>

                {profile.role_memberships.length ? (
                  <div className="space-y-2">
                    {profile.role_memberships.map((membership) => (
                      <article
                        key={membership.role}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3"
                      >
                        <div>
                          <p className="font-medium">{roleLabel(membership.role)}</p>
                          <p className="text-xs text-muted-foreground">
                            Assigned: {formatDate(membership.assigned_at)}
                          </p>
                        </div>

                        <span className="rounded-full border border-emerald-500/30 px-2 py-1 text-xs text-emerald-400">
                          Assigned
                        </span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No staff role memberships were returned.
                  </p>
                )}
              </section>

              <section className="rounded-xl border border-border p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-gold" />
                  <h3 className="font-semibold">Role application history</h3>
                </div>

                {profile.applications.length ? (
                  <div className="space-y-3">
                    {profile.applications.map((application) => (
                      <StaffApplicationHistory
                        key={application.application_id}
                        application={application}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No application history is available to this administrator.
                  </p>
                )}

                <p className="mt-3 text-xs text-muted-foreground">
                  Application visibility follows the permissions enforced by the
                  existing secure database functions.
                </p>
              </section>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export function StaffDirectory() {
  const [staff, setStaff] = useState<StaffDirectoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const rpc = supabase.rpc.bind(supabase) as unknown as StaffRpc;

      const { data, error: rpcError } = await rpc(
        "admin_get_staff_directory",
        { p_search: null },
      );

      if (rpcError) throw new Error(rpcError.message);

      setStaff(parseDirectory(data));
    } catch (err) {
      setStaff([]);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load the Staff Directory.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return staff;

    return staff.filter((person) => {
      const searchable = [
        person.fjx_id,
        person.full_name ?? "",
        person.account_email ?? "",
        ...person.assigned_roles,
      ].join(" ").toLowerCase();

      return searchable.includes(query);
    });
  }, [staff, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold">Staff Directory</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            One record per person, grouped by permanent FJX identity.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => void loadDirectory()}
          disabled={loading}
        >
          <RefreshCw className="mr-2 inline h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">People in directory</p>
          <p className="mt-1 text-2xl font-bold text-gold">{staff.length}</p>
        </article>

        <article className="rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">Multiple-role identities</p>
          <p className="mt-1 text-2xl font-bold text-gold">
            {staff.filter((person) => person.assigned_roles.length > 1).length}
          </p>
        </article>
      </div>

      <label className="relative block">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search FJX ID, name, verified email or role"
          className="field w-full pl-10"
        />
      </label>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading Staff Directory…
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
            onClick={() => void loadDirectory()}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="grid gap-3 lg:grid-cols-2">
          {filteredStaff.map((person) => (
            <article
              key={person.user_id}
              className="rounded-2xl border border-border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-gold">{person.fjx_id}</p>

                  <h4 className="mt-1 truncate font-semibold">
                    {person.full_name || "Name not recorded"}
                  </h4>

                  <p className="mt-1 flex items-center gap-1 break-all text-xs text-muted-foreground">
                    <Mail className="h-3 w-3 shrink-0" />
                    {person.account_email || "Email not recorded"}
                  </p>

                  <p className={`mt-1 text-xs ${person.email_verified ? "text-emerald-400" : "text-amber-400"}`}>
                    {person.email_verified ? "Email verified" : "Email not verified"}
                  </p>
                </div>

                <UserRound className="h-6 w-6 shrink-0 text-gold" />
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs text-muted-foreground">Assigned roles</p>

                <div className="flex flex-wrap gap-2">
                  {person.assigned_roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full border border-border px-2 py-1 text-xs"
                    >
                      {roleLabel(role)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">
                  Wallet: {person.wallet_number || "Not yet created"}
                </span>

                <button
                  type="button"
                  className="btn btn-primary text-xs"
                  onClick={() => setSelectedUserId(person.user_id)}
                >
                  Open profile
                </button>
              </div>
            </article>
          ))}

          {filteredStaff.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground lg:col-span-2">
              {staff.length
                ? "No staff members match your search."
                : "No staff identities were returned."}
            </div>
          )}
        </div>
      )}

      {selectedUserId && (
        <StaffProfilePanel
          userId={selectedUserId}
          onClose={() => setSelectedUserId(null)}
        />
      )}
    </div>
  );
}
