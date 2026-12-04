import { beforeEach, describe, expect, it } from "vitest";
import {
  accessibleWorkspaces,
  getLastWorkspace,
  landingPathForRoles,
  setLastWorkspace,
  workspaceFromPath,
} from "@/lib/last-workspace";

describe("last dashboard per device", () => {
  beforeEach(() => window.localStorage.clear());

  it("always includes the customer dashboard and lets CEO open finance", () => {
    expect(accessibleWorkspaces([])).toEqual(["customer"]);
    expect(accessibleWorkspaces(["ceo"])).toEqual(["customer", "ceo", "finance"]);
    expect(accessibleWorkspaces(["admin", "not-a-role"])).toEqual(["customer", "admin"]);
  });

  it("lands on the customer dashboard on first login", () => {
    expect(getLastWorkspace()).toBeNull();
    expect(landingPathForRoles(["admin"])).toBe("/account");
  });

  it("lands on the last dashboard when the role is still held", () => {
    setLastWorkspace("admin");
    expect(landingPathForRoles(["admin"])).toBe("/workspace/admin");
  });

  it("falls back to customer when the remembered role was removed", () => {
    setLastWorkspace("admin");
    expect(landingPathForRoles(["delivery"])).toBe("/account");
  });

  it("ignores tampered storage values", () => {
    window.localStorage.setItem("fjx:last-workspace", "superuser");
    expect(landingPathForRoles(["admin"])).toBe("/account");
  });

  it("maps paths to dashboards", () => {
    expect(workspaceFromPath("/account/orders")).toBe("customer");
    expect(workspaceFromPath("/workspace/ceo")).toBe("ceo");
    expect(workspaceFromPath("/shop")).toBeNull();
  });
});
