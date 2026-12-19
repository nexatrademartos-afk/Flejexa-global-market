
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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

function roleLabel(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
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

export function StaffDirectory({
  onOpenPerson,
}: {
  onOpenPerson: (userId: string) => void;
}) {
  const [staff, setStaff] = useState<StaffDirectoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
                  onClick={() => onOpenPerson(person.user_id)}
                >
                  Open central profile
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
    </div>
  );
}
