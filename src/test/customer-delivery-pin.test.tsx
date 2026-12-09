import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

const JOB = "11111111-2222-4333-8444-555555555555";

const mocks = vi.hoisted(() => {
  const state = {
    confirmation: null as Record<string, unknown> | null,
    pinStatus: { pin_status: "active", expires_at: "", attempts_remaining: 5 } as Record<
      string,
      unknown
    >,
    rpcCalls: [] as string[],
  };
  const tables = (table: string) => {
    if (table === "orders")
      return [
        {
          id: "o1",
          order_reference: "#FJX-CUST-1",
          created_at: "2026-12-09T08:00:00Z",
          status: "processing",
          total: 100,
          items: [],
          customer_name: "C",
          customer_address: "1 Main Road",
          customer_phone: "082",
        },
      ];
    if (table === "delivery_jobs")
      return [
        {
          id: "11111111-2222-4333-8444-555555555555",
          order_id: "o1",
          status: "arrived",
          created_at: "2026-12-09T08:00:00Z",
          updated_at: "2026-12-09T08:00:00Z",
        },
      ];
    if (table === "delivery_confirmations") return state.confirmation ? [state.confirmation] : [];
    if (table === "delivery_events")
      return [
        {
          id: "e1",
          delivery_id: "11111111-2222-4333-8444-555555555555",
          event_type: "delivery_pin_requested",
          created_at: "2026-12-09T09:00:00Z",
          details: null,
        },
      ];
    return [];
  };
  const builder = (table: string) => {
    const chain: Record<string, unknown> = {
      then: (res: (v: unknown) => unknown, rej?: (r: unknown) => unknown) =>
        Promise.resolve({ data: tables(table), error: null }).then(res, rej),
      maybeSingle: () =>
        Promise.resolve({
          data: { version: "v1", title: "Delivery agreement", body: "Terms" },
          error: null,
        }),
    };
    for (const op of ["select", "eq", "in", "order", "limit"]) chain[op] = () => chain;
    return chain;
  };
  const supabase = {
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: "u1" } }, error: null })) },
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (fn: string) => {
      state.rpcCalls.push(fn);
      if (fn === "customer_delivery_pin_status") return { data: [state.pinStatus], error: null };
      if (fn === "customer_get_delivery_pin")
        return { data: [{ pin_code: "482913" }], error: null };
      return { data: null, error: null };
    }),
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

import { Route } from "@/routes/account.delivery";
const DeliveryPage = (Route as unknown as { component: () => ReactElement }).component;

describe("Customer Delivery Centre PIN handover", () => {
  beforeEach(() => {
    mocks.state.confirmation = null;
    mocks.state.rpcCalls = [];
    mocks.state.pinStatus = {
      pin_status: "active",
      expires_at: new Date(Date.now() + 9 * 60000).toISOString(),
      attempts_remaining: 5,
    };
  });

  it("shows the active PIN with a countdown and warning, and no email OTP step", async () => {
    render(<DeliveryPage />);
    expect(await screen.findByText("482913")).toBeTruthy();
    expect(screen.getByText(/Expires in 0[89]:/)).toBeTruthy();
    expect(screen.getByText(/Only give this PIN to your assigned courier/)).toBeTruthy();
    expect(screen.getByText(/Waiting for your courier to verify your delivery PIN/)).toBeTruthy();
    expect(screen.queryByLabelText(/verification code/i)).toBeNull();
    expect(mocks.state.rpcCalls).not.toContain("verify_delivery_email_otp");
    expect(screen.getByText("Delivery PIN requested by courier")).toBeTruthy();
    expect(JSON.stringify(window.localStorage)).not.toContain("482913");
    expect(JSON.stringify(window.sessionStorage)).not.toContain("482913");
  });

  it("shows parcel condition and agreement once the courier has verified the PIN", async () => {
    mocks.state.pinStatus = { pin_status: "verified", expires_at: null, attempts_remaining: 0 };
    mocks.state.confirmation = {
      delivery_id: JOB,
      otp_verified_at: "2026-12-09T09:05:00Z",
      customer_accepted_at: null,
      courier_confirmed_at: null,
      agreement_version: null,
      agreement_snapshot: null,
      receipt_condition: null,
      customer_note: null,
    };
    render(<DeliveryPage />);
    expect(await screen.findByLabelText("Parcel condition")).toBeTruthy();
    for (const label of [
      "Received in good condition",
      "Parcel is damaged",
      "Items are missing",
      "I refused the parcel",
    ]) {
      expect(screen.getByRole("option", { name: label })).toBeTruthy();
    }
    expect(
      screen.getByRole("button", { name: "Accept agreement and confirm receipt" }),
    ).toBeTruthy();
    expect(mocks.state.rpcCalls).not.toContain("customer_get_delivery_pin");
  });
});
