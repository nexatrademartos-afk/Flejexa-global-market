import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { nextCourierAction, sanitisePinInput, deliveryEventLabel } from "@/lib/courier-delivery";

const JOB = "11111111-2222-4333-8444-555555555555";
const ORDER = "66666666-7777-4888-9999-000000000000";

const mocks = vi.hoisted(() => {
  const state = {
    job: { status: "arrived" } as Record<string, unknown>,
    confirmation: null as Record<string, unknown> | null,
    rpcResults: [] as { data: unknown; error: unknown }[],
    calls: [] as { table: string; filters: [string, string, unknown][] }[],
  };
  const builder = (table: string) => {
    const filters: [string, string, unknown][] = [];
    state.calls.push({ table, filters });
    const result = () => {
      if (table === "delivery_jobs")
        return {
          data: [
            {
              id: "11111111-2222-4333-8444-555555555555",
              order_id: "66666666-7777-4888-9999-000000000000",
              created_at: "2026-12-09T08:00:00Z",
              ...state.job,
            },
          ],
          error: null,
        };
      if (table === "orders")
        return {
          data: [
            {
              id: "66666666-7777-4888-9999-000000000000",
              order_reference: "#FJX-TEST-1",
              items: [{ name: "Socks", quantity: 2 }],
              customer_name: "Test Customer",
              customer_address: "1 Main Road",
              customer_phone: "0820000000",
            },
          ],
          error: null,
        };
      if (table === "delivery_confirmations")
        return { data: state.confirmation ? [state.confirmation] : [], error: null };
      return { data: [], error: null };
    };
    const chain: Record<string, unknown> = {
      then: (res: (v: unknown) => unknown, rej?: (r: unknown) => unknown) =>
        Promise.resolve(result()).then(res, rej),
    };
    for (const op of ["select", "eq", "in", "order", "limit"]) {
      chain[op] = (col: string, val: unknown) => {
        filters.push([op, col, val]);
        return chain;
      };
    }
    return chain;
  };
  const supabase = {
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async () => state.rpcResults.shift() ?? { data: null, error: null }),
  };
  return { state, supabase };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks.supabase }));

import { CourierDashboard } from "@/components/delivery/CourierDashboard";

describe("courier delivery helpers", () => {
  it("offers only the next valid lifecycle step", () => {
    expect(nextCourierAction("assigned")?.action).toBe("accepted");
    expect(nextCourierAction("accepted")?.action).toBe("picked_up");
    expect(nextCourierAction("picked_up")?.action).toBe("out_for_delivery");
    expect(nextCourierAction("out_for_delivery")?.action).toBe("arrived");
    expect(nextCourierAction("arrived")).toBeNull();
    expect(nextCourierAction("completed")).toBeNull();
  });
  it("keeps only six digits and labels PIN events", () => {
    expect(sanitisePinInput("12a3-4567")).toBe("123456");
    expect(deliveryEventLabel("delivery_pin_requested")).toMatch(/PIN requested/);
    expect(deliveryEventLabel("delivery_pin_verified")).toMatch(/PIN verified/);
    expect(deliveryEventLabel("delivery_pin_attempt_failed")).toMatch(/Incorrect/);
  });
});

describe("Courier dashboard", () => {
  beforeEach(() => {
    mocks.state.job = { status: "arrived" };
    mocks.state.confirmation = null;
    mocks.state.rpcResults = [];
    mocks.state.calls = [];
    mocks.supabase.rpc.mockClear();
  });

  it("loads only jobs assigned to the signed-in courier", async () => {
    render(<CourierDashboard userId="courier-1" />);
    expect(await screen.findByText("Order #FJX-TEST-1")).toBeTruthy();
    const jobCall = mocks.state.calls.find((c) => c.table === "delivery_jobs")!;
    expect(jobCall.filters).toContainEqual(["eq", "assigned_courier_id", "courier-1"]);
    expect(screen.queryByText(JOB)).toBeNull();
  });

  it("reuses the request ID when a PIN request is retried after an error", async () => {
    mocks.state.rpcResults = [
      { data: null, error: { message: "Network error" } },
      { data: [{ challenge_id: "c1", expires_at: "2026-12-09T10:10:00Z" }], error: null },
    ];
    render(<CourierDashboard userId="courier-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Request verification PIN" }));
    expect(await screen.findByText("Network error")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Request verification PIN" }));
    expect(await screen.findByText(/PIN request sent/)).toBeTruthy();
    const [first, second] = mocks.supabase.rpc.mock.calls as unknown as [
      string,
      { p_request_id: string; p_delivery_id: string },
    ][];
    expect(first[0]).toBe("courier_request_delivery_pin");
    expect(first[1].p_delivery_id).toBe(JOB);
    expect(second[1].p_request_id).toBe(first[1].p_request_id);
    expect(first[1].p_request_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("rejects an incorrect PIN and accepts a correct one without showing completion", async () => {
    mocks.state.rpcResults = [
      { data: false, error: null },
      { data: true, error: null },
    ];
    render(<CourierDashboard userId="courier-1" />);
    const input = await screen.findByLabelText("Customer's six-digit PIN");
    fireEvent.change(input, { target: { value: "111111" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify PIN" }));
    expect(await screen.findByText(/PIN is incorrect/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Customer's six-digit PIN"), {
      target: { value: "222222" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify PIN" }));
    expect(await screen.findByText(/Now waiting for the customer to confirm receipt/)).toBeTruthy();
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_verify_delivery_pin", {
      p_delivery_id: JOB,
      p_pin_code: "222222",
    });
    // No handover button until the customer accepts.
    expect(screen.queryByRole("button", { name: "Confirm handover" })).toBeNull();
  });

  it("shows the handover action only after customer acceptance and reports RPC errors honestly", async () => {
    mocks.state.confirmation = {
      delivery_id: JOB,
      otp_verified_at: "2026-12-09T09:00:00Z",
      customer_accepted_at: "2026-12-09T09:01:00Z",
      courier_confirmed_at: null,
      receipt_condition: "good",
    };
    mocks.state.rpcResults = [{ data: null, error: { message: "Handover rejected by server" } }];
    render(<CourierDashboard userId="courier-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Confirm handover" }));
    expect(await screen.findByText("Handover rejected by server")).toBeTruthy();
    expect(screen.queryByText(/The delivery is complete/)).toBeNull();
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_confirm_delivery_handover", {
      p_delivery_id: JOB,
    });
  });

  it("advances an assigned job with the backend RPC", async () => {
    mocks.state.job = { status: "assigned" };
    render(<CourierDashboard userId="courier-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Accept delivery" }));
    await waitFor(() =>
      expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_advance_delivery", {
        p_delivery_id: JOB,
        p_action: "accepted",
        p_note: null,
      }),
    );
    expect(screen.queryByRole("button", { name: "Request verification PIN" })).toBeNull();
  });
});

import { CourierWelcome } from "@/components/delivery/CourierWelcome";

describe("Courier welcome header", () => {
  it("matches the customer welcome and copies the delivery ID in one click", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<CourierWelcome name="Thandi Zulu" accountCode="FJX000123" />);
    expect(screen.getByText("WELCOME BACK")).toBeTruthy();
    expect(screen.getByText("Thandi")).toBeTruthy();
    expect(screen.getByText("YOUR FJX DELIVERY ID")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy your FJX Delivery ID" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("FJX000123"));
    expect(await screen.findByText("Copied")).toBeTruthy();
  });
});
