import { WORKSPACES, type WorkspaceKey } from "@/lib/workspaces";
import { FINANCE_ACCESS_ROLES } from "@/lib/finance-command";

/**
 * Remembers the last dashboard opened on this device so a signed-in person
 * with several roles lands back where they were. Stored per device only
 * (localStorage); nothing is written to the database. Access is always
 * re-checked against Supabase roles before the saved dashboard is used.
 */
const STORAGE_KEY = "fjx:last-workspace";

const VALID_KEYS = new Set<string>(WORKSPACES.map((workspace) => workspace.key));

export function isWorkspaceKey(value: unknown): value is WorkspaceKey {
  return typeof value === "string" && VALID_KEYS.has(value);
}

export function getLastWorkspace(): WorkspaceKey | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isWorkspaceKey(value) ? value : null;
  } catch {
    return null;
  }
}

export function setLastWorkspace(key: WorkspaceKey): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // Private browsing or storage disabled: simply don't remember.
  }
}

/**
 * Dashboards a signed-in person may open, in the standard WORKSPACES order.
 * Every signed-in account has the Customer dashboard. Finance also opens for
 * CEO accounts, matching the rule in /workspace/$role.
 */
export function accessibleWorkspaces(assignedRoles: readonly string[]): WorkspaceKey[] {
  const roles = new Set<string>(assignedRoles);
  roles.add("customer");
  return WORKSPACES.map((workspace) => workspace.key).filter((key) =>
    key === "finance"
      ? FINANCE_ACCESS_ROLES.some((role) => roles.has(role))
      : roles.has(key),
  );
}

export function workspacePath(key: WorkspaceKey): string {
  return key === "customer" ? "/account" : `/workspace/${key}`;
}

/**
 * Where to send someone after sign-in: their last dashboard on this device
 * if they can still open it, otherwise the Customer dashboard.
 */
export function landingPathForRoles(assignedRoles: readonly string[]): string {
  const last = getLastWorkspace();
  if (last && accessibleWorkspaces(assignedRoles).includes(last)) {
    return workspacePath(last);
  }
  return "/account";
}

/** Which dashboard a URL path belongs to, or null for public pages. */
export function workspaceFromPath(pathname: string): WorkspaceKey | null {
  if (pathname === "/account" || pathname.startsWith("/account/")) return "customer";
  const match = pathname.match(/^\/workspace\/([^/?#]+)/);
  return match && isWorkspaceKey(match[1]) ? match[1] : null;
}
