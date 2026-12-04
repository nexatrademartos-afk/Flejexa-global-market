import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { WORKSPACES, type WorkspaceKey } from "@/lib/workspaces";
import {
  accessibleWorkspaces,
  setLastWorkspace,
  workspaceFromPath,
  workspacePath,
} from "@/lib/last-workspace";

type RoleState =
  | { status: "loading" }
  | { status: "hidden" }
  | { status: "ready"; workspaces: WorkspaceKey[] };

/**
 * "Switch dashboard" menu. Only shown to signed-in people who can open more
 * than one dashboard (their roles come from Supabase `user_roles`). Customers
 * with a single role never see it. The current dashboard is ticked, and when
 * the person is inside a dashboard the button shows which one, so staff always
 * know whether they are in their shopping account or a staff area.
 */
export function WorkspaceSwitcher({
  variant = "icon",
  label = "Switch dashboard",
}: {
  /** "icon": compact header control. "row": bordered row with a text label (menus, cards). */
  variant?: "icon" | "row";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [roleState, setRoleState] = useState<RoleState>({ status: "loading" });
  const ref = useRef<HTMLDivElement>(null);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const current = workspaceFromPath(pathname);

  useEffect(() => {
    let active = true;

    async function loadRoles() {
      const { data: userResult, error: userError } = await supabase.auth.getUser();
      if (!active) return;

      if (userError || !userResult.user) {
        setRoleState({ status: "hidden" });
        return;
      }

      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userResult.user.id);

      if (!active) return;

      if (error || !data) {
        // Without verified roles no staff links are offered.
        console.error("Could not load FleJexa dashboard roles:", error);
        setRoleState({ status: "hidden" });
        return;
      }

      setRoleState({
        status: "ready",
        workspaces: accessibleWorkspaces(data.map((row) => row.role)),
      });
    }

    void loadRoles();

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void loadRoles();
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  if (roleState.status !== "ready" || roleState.workspaces.length < 2) return null;

  const items = WORKSPACES.filter((workspace) => roleState.workspaces.includes(workspace.key));
  const currentWorkspace = current ? items.find((workspace) => workspace.key === current) : undefined;

  const choose = (key: WorkspaceKey) => {
    setLastWorkspace(key);
    setOpen(false);
  };

  const menu = open && (
    <div
      role="menu"
      aria-label="Your dashboards"
      className="surface absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-gold/30 p-2 shadow-xl"
    >
      <div className="border-b border-border px-3 pb-3 pt-2">
        <p className="text-sm font-bold">Switch dashboard</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Move between your dashboards without signing out.
        </p>
      </div>

      <ul className="grid gap-1 pt-2">
        {items.map((workspace) => {
          const isCurrent = workspace.key === current;
          const content = (
            <>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-ink text-[11px] font-bold text-gold">
                {workspace.short}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{workspace.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {workspace.description}
                </span>
              </span>
              {isCurrent && <Check className="h-4 w-4 shrink-0 text-gold" aria-label="Current dashboard" />}
            </>
          );
          const className = `flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-secondary ${
            isCurrent ? "bg-gold/10" : ""
          }`;
          return (
            <li key={workspace.key}>
              {workspace.key === "customer" ? (
                <Link
                  to="/account"
                  role="menuitem"
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => choose(workspace.key)}
                  className={className}
                >
                  {content}
                </Link>
              ) : (
                <a
                  href={workspacePath(workspace.key)}
                  role="menuitem"
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => choose(workspace.key)}
                  className={className}
                >
                  {content}
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-2 border-t border-border px-3 py-2">
        <a href="/shop" onClick={() => setOpen(false)} className="text-xs font-semibold underline underline-offset-4">
          Return to marketplace
        </a>
      </div>
    </div>
  );

  if (variant === "row") {
    return (
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="flex w-full items-center gap-3 rounded-lg border border-gold/30 p-3 text-left transition hover:bg-gold-soft"
        >
          <LayoutGrid className="h-5 w-5 shrink-0 text-gold" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{label}</span>
            {currentWorkspace && (
              <span className="block text-xs text-muted-foreground">
                You're in: {currentWorkspace.name} dashboard
              </span>
            )}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0" />
        </button>
        {menu}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={currentWorkspace ? `${currentWorkspace.name} dashboard. Switch dashboard` : "Switch dashboard"}
        title="Switch dashboard"
        className={
          currentWorkspace
            ? "flex h-10 items-center gap-2 rounded-full border border-gold/50 bg-gold/10 px-3 text-xs font-semibold text-gold transition hover:bg-gold-soft"
            : "grid h-11 w-11 place-items-center rounded-full border border-gold/30 transition hover:bg-gold-soft"
        }
      >
        <LayoutGrid className="h-5 w-5 shrink-0" />
        {currentWorkspace && (
          <>
            <span className="max-w-[9rem] truncate">{currentWorkspace.name} dashboard</span>
            <ChevronDown className="h-4 w-4 shrink-0" />
          </>
        )}
      </button>
      {menu}
    </div>
  );
}
