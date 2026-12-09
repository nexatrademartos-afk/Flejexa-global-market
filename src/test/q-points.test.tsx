import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import {
  classifyRewardStatus,
  formatZar,
  parseQPointsSummary,
  pendingTotals,
  pointsToZar,
  publicOrderReference,
  rewardStatusLabel,
} from "@/lib/q-points";

const ORDER_A = "11111111-2222-4333-8444-555555555555";
const ORDER_B = "66666666-7777-4888-9999-000000000000";
const ORDER_C = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

const mocks = vi.hoisted(() => {
  const state = {
    summary: {
      data: [{ total_points: 11, shopping_credit_zar: 2.2, carry_forward_zar: 10 }],
      error: null as unknown,
    },
    v2: [] as unknown[],
    legacy: [] as unknown[],
    orders: [] as unknown[],
    calls: [] as { table: string; filters: [string, string, unknown][] }[],
  };
  const builder = (table: string) => {
    const filters: [string, string, unknown][] = [];
    state.calls.push({ table, filters });
    const result = () => {
      if (table === "orders") return { data: state.orders, error: null };
      const isLegacy = filters.some(([op, col]) => op === "is" && col === "program_version");
      return { data: isLegacy ? state.legacy : state.v2, error: null };
    };
    const chain: Record<string, unknown> = {
      then: (res: (v: unknown) => unknown, rej?: (r: unknown) => unknown) =>
        Promise.resolve(result()).then(res, rej),
    };
    for (const op of ["select", "eq", "is", "in", "order"]) {
      chain[op] = (col: string, val: unknown) => {
        filters.push([op, col, val]);
        return chain;
      };
    }
    return chain;
  };
  const supabase = {
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: "u1" } }, error: null })) },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async () => state.summary),
  };
  return { state, supabase };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks.supabase }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options, ...options }),
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode; className?: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

import { Route } from "@/routes/account.rewards";
const RewardsPage = (Route as unknown as { component: () => ReactElement }).component;

describe("Q Points helpers", () => {
  it("treats approved and active as available, never pending", () => {
    expect(classifyRewardStatus("approved")).toBe("approved");
    expect(classifyRewardStatus("active")).toBe("approved");
    expect(classifyRewardStatus("pending")).toBe("pending");
    for (const s of ["cancelled", "rejected", "reversed", "expired"])
      expect(classifyRewardStatus(s)).toBe("cancelled");
    expect(rewardStatusLabel("active")).toBe("Approved");
  });

  it("converts points at R0.20 and formats Rand", () => {
    expect(pointsToZar(5)).toBe(1);
    expect(pointsToZar(6)).toBe(1.2);
    expect(formatZar(1.2)).toMatch(/^R\s?1[.,]20$/);
  });

  it("parses the summary RPC as a row or row array", () => {
    expect(
      parseQPointsSummary({ total_points: 5, shopping_credit_zar: 1, carry_forward_zar: 10 }),
    ).toEqual({
      totalPoints: 5,
      shoppingCreditZar: 1,
      carryForwardZar: 10,
    });
    expect(parseQPointsSummary([])).toEqual({
      totalPoints: 0,
      shoppingCreditZar: 0,
      carryForwardZar: 0,
    });
  });

  it("never shows a UUID as a public order reference", () => {
    expect(publicOrderReference(ORDER_A)).toBeNull();
    expect(publicOrderReference("#FJX-20261209-0001")).toBe("#FJX-20261209-0001");
    expect(publicOrderReference(null)).toBeNull();
  });

  it("totals only pending records", () => {
    const base = { reason: null, createdAt: "2026-12-01", orderId: null, orderReference: null };
    expect(
      pendingTotals([
        { ...base, id: "1", points: 6, status: "pending", creditValueZar: 1.2 },
        { ...base, id: "2", points: 5, status: "approved", creditValueZar: 1 },
        { ...base, id: "3", points: 4, status: "cancelled", creditValueZar: 0.8 },
      ]),
    ).toEqual({ points: 6, creditZar: 1.2, count: 1 });
  });
});

describe("Customer Q Points page", () => {
  beforeEach(() => {
    mocks.state.calls = [];
    mocks.state.v2 = [
      {
        id: "r1",
        points: 6,
        status: "pending",
        reason: "Order reward",
        credit_value_zar: 1.2,
        created_at: "2026-12-08T10:00:00Z",
        order_id: ORDER_A,
      },
      {
        id: "r2",
        points: 5,
        status: "approved",
        reason: "Order reward",
        credit_value_zar: 1,
        created_at: "2026-12-01T10:00:00Z",
        order_id: ORDER_B,
      },
      {
        id: "r3",
        points: 4,
        status: "cancelled",
        reason: "Order reward",
        credit_value_zar: 0.8,
        created_at: "2026-11-20T10:00:00Z",
        order_id: ORDER_C,
      },
    ];
    mocks.state.legacy = [
      {
        id: "l1",
        points: 100,
        status: "active",
        reason: "Old loyalty bonus",
        created_at: "2025-05-01T10:00:00Z",
        order_id: null,
      },
    ];
    mocks.state.orders = [
      { id: ORDER_A, order_reference: "#FJX-PENDING-1" },
      { id: ORDER_B, order_reference: "#FJX-APPROVED-2" },
      { id: ORDER_C, order_reference: null },
    ];
  });

  it("shows the backend balance, separates pending, carry-forward and legacy, and hides UUIDs", async () => {
    const { container } = render(<RewardsPage />);

    // Available balance comes from get_q_points_summary(), not from summing rows (legacy 100 excluded).
    const available = (await screen.findByRole("heading", { name: "Available Q Points" })).closest(
      "section",
    )!;
    expect(await within(available).findByText("11")).toBeTruthy();
    expect(within(available).getByText(/2[.,]20/)).toBeTruthy();
    expect(within(available).getByText("6 Q Points")).toBeTruthy();
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("get_q_points_summary");

    // Pending section lists the pending order by its public reference.
    const pending = screen.getByRole("heading", { name: "Pending rewards" }).closest("section")!;
    expect(within(pending).getByText("Order #FJX-PENDING-1")).toBeTruthy();
    expect(within(pending).queryByText("Order #FJX-APPROVED-2")).toBeNull();

    // History holds v2 only, with clear statuses.
    const history = screen.getByRole("heading", { name: "Q Points history" }).closest("section")!;
    expect(within(history).getByText("Order #FJX-APPROVED-2")).toBeTruthy();
    expect(within(history).getByText("Cancelled")).toBeTruthy();
    expect(within(history).getByText("Order reference unavailable")).toBeTruthy();
    expect(within(history).queryByText("Old loyalty bonus")).toBeNull();

    // Legacy rewards are in their own section.
    const legacy = screen.getByRole("heading", { name: "Legacy Rewards" }).closest("section")!;
    expect(within(legacy).getByText("Old loyalty bonus")).toBeTruthy();

    // Promotions use a genuine empty state; no redemption button.
    expect(screen.getByText(/no active Q Points promotions/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /redeem/i })).toBeNull();

    // Internal UUIDs never appear.
    for (const id of [ORDER_A, ORDER_B, ORDER_C]) {
      expect(container.textContent).not.toContain(id);
      expect(container.textContent).not.toContain(id.slice(0, 8));
    }

    // Queries are split by programme version.
    const rewardCalls = mocks.state.calls.filter((c) => c.table === "reward_points");
    expect(
      rewardCalls.some((c) =>
        c.filters.some(([op, col, v]) => op === "eq" && col === "program_version" && v === "v2"),
      ),
    ).toBe(true);
    expect(
      rewardCalls.some((c) =>
        c.filters.some(([op, col, v]) => op === "is" && col === "program_version" && v === null),
      ),
    ).toBe(true);
  });

  it("shows an error state instead of a made-up balance when the summary fails", async () => {
    mocks.state.summary = { data: null, error: { message: "boom" } };
    render(<RewardsPage />);
    expect(await screen.findByText(/available balance couldn't be loaded/i)).toBeTruthy();
    mocks.state.summary = {
      data: [{ total_points: 11, shopping_credit_zar: 2.2, carry_forward_zar: 10 }],
      error: null,
    };
  });
});
