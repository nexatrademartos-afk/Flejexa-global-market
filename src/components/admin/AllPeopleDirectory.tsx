
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Wallet,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type AllPeopleRow = {
  user_id: string;
  fjx_id: string;
  full_name: string | null;
  account_email: string | null;
  email_verified: boolean;
  account_created_at: string | null;
  wallet_number: string | null;
  wallet_status: string | null;
  assigned_roles: string[];
  total_count: number;
};

const PAGE_SIZE = 25;

const ROLE_OPTIONS = [
  "customer",
  "admin",
  "ceo",
  "delivery",
  "partner",
  "commission",
  "finance",
  "security",
];

function formatDate(value: string | null): string {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not recorded";

  return date.toLocaleDateString("en-ZA", {
    dateStyle: "medium",
  });
}

function roleLabel(role: string): string {
  return role
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function AllPeopleDirectory({
  onOpenPerson,
}: {
  onOpenPerson: (userId: string) => void;
}) {
  const [people, setPeople] = useState<AllPeopleRow[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPeople = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "admin_get_all_people",
        {
          p_search: search.trim() || null,
          p_role: roleFilter === "all" ? null : roleFilter,
          p_limit: PAGE_SIZE,
          p_offset: (page - 1) * PAGE_SIZE,
        },
      );

      if (rpcError) throw new Error(rpcError.message);

      const rows = (data ?? []) as AllPeopleRow[];

      setPeople(rows);
      setTotalCount(Number(rows[0]?.total_count ?? 0));
    } catch (err) {
      setPeople([]);
      setTotalCount(0);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load the All People directory.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page]);

  useEffect(() => {
    void loadPeople();
  }, [loadPeople]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold">All People</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            All registered FleJexa account holders, grouped by permanent
            FJX identity.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => void loadPeople()}
          disabled={loading}
        >
          <RefreshCw className="mr-2 inline h-4 w-4" />
          Refresh
        </button>
      </header>

      <section className="rounded-xl border border-border p-4">
        <p className="text-sm text-muted-foreground">
          Total registered people
        </p>
        <p className="mt-1 text-2xl font-bold text-gold">
          {totalCount}
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search FJX ID, name, email or role"
            className="field w-full pl-10"
          />
        </label>

        <select
          value={roleFilter}
          onChange={(event) => {
            setRoleFilter(event.target.value);
            setPage(1);
          }}
          className="field w-full"
        >
          <option value="all">All roles</option>
          {ROLE_OPTIONS.map((role) => (
            <option key={role} value={role}>
              {roleLabel(role)}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading All People…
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
            onClick={() => void loadPeople()}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {people.map((person) => (
              <article
                key={person.user_id}
                className="rounded-2xl border border-border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-gold">
                      {person.fjx_id}
                    </p>

                    <h4 className="mt-1 font-semibold">
                      {person.full_name || "Name not recorded"}
                    </h4>

                    <p className="mt-2 flex items-center gap-1 break-all text-xs text-muted-foreground">
                      <Mail className="h-3 w-3 shrink-0" />
                      {person.account_email || "Email not recorded"}
                    </p>

                    <p
                      className={`mt-1 text-xs ${
                        person.email_verified
                          ? "text-emerald-400"
                          : "text-amber-400"
                      }`}
                    >
                      {person.email_verified
                        ? "Email verified"
                        : "Email not verified"}
                    </p>
                  </div>

                  <UserRound className="h-6 w-6 shrink-0 text-gold" />
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-xs text-muted-foreground">
                    Assigned roles
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {person.assigned_roles.length ? (
                      person.assigned_roles.map((role) => (
                        <span
                          key={role}
                          className="rounded-full border border-border px-2 py-1 text-xs"
                        >
                          {roleLabel(role)}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No role membership recorded
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-border pt-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Wallet className="h-4 w-4 text-gold" />
                    <span className="text-muted-foreground">
                      Wallet:
                    </span>
                    <span className="break-all font-mono text-xs">
                      {person.wallet_number || "Not yet created"}
                    </span>
                  </div>

                  {person.wallet_number && (
                    <p className="text-xs text-muted-foreground">
                      Wallet status: {person.wallet_status || "Not recorded"}
                    </p>
                  )}

                  <p className="text-xs text-muted-foreground">
                    Registered: {formatDate(person.account_created_at)}
                  </p>
                </div>
                                <button
                  type="button"
                  className="btn btn-outline mt-4 w-full"
                  onClick={() => onOpenPerson(person.user_id)}
                >
                  Open Profile
                </button>
              </article>
            ))}

            {people.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground lg:col-span-2">
                No people match your search or selected role.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages} · {totalCount} people
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-outline"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                <ChevronLeft className="mr-1 inline h-4 w-4" />
                Previous
              </button>

              <button
                type="button"
                className="btn btn-outline"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
                <ChevronRight className="ml-1 inline h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
