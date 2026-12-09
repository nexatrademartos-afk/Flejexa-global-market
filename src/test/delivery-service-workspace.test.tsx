import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

const USER = "user-1";
const OFFER_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

const mocks = vi.hoisted(() => {
  type Res = { data: unknown; error: unknown };
  const state = {
    rpc: {} as Record<
      string,
      Res | Res[] | ((args: Record<string, unknown>) => Res | Promise<Res>)
    >,
    jobs: [] as Record<string, unknown>[],
    wallet: { wallet_number: "W-001", currency: "ZAR", status: "active" } as Record<
      string,
      unknown
    > | null,
    uploads: [] as string[],
  };
  const table = (name: string) => {
    const result = (): Res => {
      if (name === "delivery_jobs") return { data: state.jobs, error: null };
      if (name === "wallets") return { data: state.wallet, error: null };
      return { data: [], error: null };
    };
    const chain: Record<string, unknown> = {
      then: (res: (v: unknown) => unknown, rej?: (r: unknown) => unknown) =>
        Promise.resolve(result()).then(res, rej),
      maybeSingle: () => Promise.resolve(result()),
    };
    for (const op of ["select", "eq", "in", "order", "limit"]) chain[op] = () => chain;
    return chain;
  };
  const supabase = {
    from: vi.fn((t: string) => table(t)),
    rpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
      const entry = state.rpc[name];
      if (typeof entry === "function") return entry(args);
      if (Array.isArray(entry)) return entry.shift() ?? { data: null, error: null };
      return entry ?? { data: [], error: null };
    }),
    storage: {
      from: () => ({
        upload: vi.fn(async (path: string) => {
          state.uploads.push(path);
          return { data: { path }, error: null };
        }),
      }),
    },
  };
  return { state, supabase };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks.supabase }));
vi.mock("@/components/WorkspaceSwitcher", () => ({
  WorkspaceSwitcher: () => <div>Switch dashboard</div>,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

import {
  DeliveryServiceWorkspace,
  sectionForNotification,
} from "@/components/delivery/service/DeliveryServiceWorkspace";

const offer = {
  delivery_id: OFFER_ID,
  order_reference: "#FJX-ORD-9",
  recipient_name: "Lerato",
  destination_address: "12 Long Street, Durban",
  parcel_summary: "1 parcel",
  courier_earning_cents: 3500,
  distance_km: 4.5,
  warehouse_name: "Durban Central",
  offered_at: "2026-12-09T08:00:00Z",
};

const renderWorkspace = (hash = "") => {
  window.history.replaceState(null, "", `/workspace/delivery${hash}`);
  return render(
    <DeliveryServiceWorkspace userId={USER} name="Sipho Dube" accountCode="FJX000777" />,
  );
};

const sidebar = () => screen.getByRole("complementary", { name: "Delivery Service navigation" });

beforeEach(() => {
  mocks.state.rpc = {};
  mocks.state.jobs = [];
  mocks.state.wallet = { wallet_number: "W-001", currency: "ZAR", status: "active" };
  mocks.state.uploads = [];
  mocks.supabase.rpc.mockClear();
});

describe("Delivery Service workspace", () => {
  it("shows overview figures calculated from real records only", async () => {
    mocks.state.rpc["courier_list_available_offers"] = { data: [offer], error: null };
    mocks.state.jobs = [
      {
        id: "j1",
        status: "out_for_delivery",
        fulfillment_state: null,
        warehouse_id: null,
        created_at: "2026-12-09T07:00:00Z",
      },
      {
        id: "j2",
        status: "completed",
        fulfillment_state: null,
        warehouse_id: null,
        created_at: "2026-12-08T07:00:00Z",
      },
      {
        id: "j3",
        status: "completed",
        fulfillment_state: "legacy_uncontrolled",
        warehouse_id: null,
        created_at: "2026-01-01T07:00:00Z",
      },
    ];
    renderWorkspace();
    const active = await screen.findByText("Active deliveries");
    await waitFor(() => expect(within(active.parentElement!).getByText("1")).toBeTruthy());
    const completed = screen.getByText("Completed").parentElement!;
    expect(within(completed).getByText("1")).toBeTruthy(); // legacy record not counted
    const offers = screen.getByText("Available offers").parentElement!;
    expect(within(offers).getByText("1")).toBeTruthy();
  });

  it("lists available offers with the courier earning and accepts once despite double clicks", async () => {
    let release: (v: { data: unknown; error: unknown }) => void = () => {};
    mocks.state.rpc["courier_list_available_offers"] = { data: [offer], error: null };
    mocks.state.rpc["courier_accept_available_offer"] = () => new Promise((r) => (release = r));
    renderWorkspace("#available");
    expect(await screen.findByText("12 Long Street, Durban")).toBeTruthy();
    expect(screen.getByText(/R\s?35[.,]00/)).toBeTruthy();
    expect(screen.getByText("Durban Central")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Accept delivery" });
    fireEvent.click(button);
    fireEvent.click(button);
    release({ data: true, error: null });
    expect(await screen.findByText(/accepted\. It's now in My Deliveries/)).toBeTruthy();
    expect(
      mocks.supabase.rpc.mock.calls.filter((c) => c[0] === "courier_accept_available_offer"),
    ).toHaveLength(1);
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_accept_available_offer", {
      p_delivery_id: OFFER_ID,
    });
  });

  it("shows backend rejection of an offer honestly", async () => {
    mocks.state.rpc["courier_list_available_offers"] = { data: [offer], error: null };
    mocks.state.rpc["courier_accept_available_offer"] = {
      data: null,
      error: { message: "An active wallet is required" },
    };
    renderWorkspace("#available");
    fireEvent.click(await screen.findByRole("button", { name: "Accept delivery" }));
    expect(await screen.findByText("An active wallet is required")).toBeTruthy();
    expect(screen.queryByText(/It's now in My Deliveries/)).toBeNull();
  });

  it("warns when the wallet is not active and shows empty and network-error states", async () => {
    mocks.state.wallet = { wallet_number: "W-001", currency: "ZAR", status: "pending" };
    mocks.state.rpc["courier_list_available_offers"] = { data: [], error: null };
    renderWorkspace("#available");
    expect(await screen.findByText(/wallet isn't active yet/)).toBeTruthy();
    expect(await screen.findByText("No deliveries available right now")).toBeTruthy();
  });

  it("shows a network error when offers fail to load", async () => {
    mocks.state.rpc["courier_list_available_offers"] = () =>
      Promise.reject(new Error("Failed to fetch"));
    renderWorkspace("#available");
    expect(await screen.findByText("Failed to fetch")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("displays earnings from the RPC and wallet status without a balance", async () => {
    mocks.state.rpc["courier_get_my_delivery_earnings"] = {
      data: [
        {
          delivery_id: OFFER_ID,
          amount_cents: 4200,
          earning_status: "credited",
          created_at: "2026-12-08T10:00:00Z",
          credited_at: "2026-12-09T10:00:00Z",
        },
      ],
      error: null,
    };
    renderWorkspace("#earnings");
    expect(await screen.findByText(/R\s?42[.,]00/)).toBeTruthy();
    expect(screen.getByText(/Credited\s+\d/)).toBeTruthy();
    expect(await screen.findByText("W-001")).toBeTruthy();
    expect(screen.queryByText(/balance/i)).toBeNull();
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_get_my_delivery_earnings", {
      p_limit: 20,
      p_offset: 0,
    });
  });

  it("loads notifications, marks one read and opens its delivery screen", async () => {
    mocks.state.rpc["get_my_delivery_notifications"] = {
      data: [
        {
          id: "n1",
          delivery_id: OFFER_ID,
          notification_type: "offer_available",
          title: "New delivery near you",
          body: null,
          link: null,
          read_at: null,
          created_at: "2026-12-09T09:00:00Z",
        },
      ],
      error: null,
    };
    mocks.state.rpc["mark_my_delivery_notification_read"] = { data: true, error: null };
    renderWorkspace("#notifications");
    fireEvent.click(await screen.findByText("New delivery near you"));
    await waitFor(() =>
      expect(mocks.supabase.rpc).toHaveBeenCalledWith("mark_my_delivery_notification_read", {
        p_notification_id: "n1",
      }),
    );
    expect(await screen.findByRole("heading", { name: "Available deliveries" })).toBeTruthy();
  });

  it("submits the profile and shows only the identity returned by the backend", async () => {
    mocks.state.rpc["courier_create_or_update_my_profile"] = {
      data: [
        {
          courier_profile_id: "p1",
          delivery_identity_code: "FJX-DLV-0042",
          verification_status: "pending",
        },
      ],
      error: null,
    };
    renderWorkspace("#profile");
    expect(await screen.findByText(/Your saved courier profile and documents/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Legal first name"), { target: { value: "Sipho" } });
    fireEvent.change(screen.getByLabelText("Legal last name"), { target: { value: "Dube" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit profile" }));
    expect(await screen.findByText(/Confirm that you want to submit/)).toBeTruthy();
    expect(mocks.supabase.rpc).not.toHaveBeenCalledWith(
      "courier_create_or_update_my_profile",
      expect.anything(),
    );
    fireEvent.click(screen.getByLabelText(/I want to submit these details/));
    fireEvent.click(screen.getByRole("button", { name: "Submit profile" }));
    expect((await screen.findAllByText("FJX-DLV-0042")).length).toBeGreaterThan(0);
    expect(mocks.supabase.rpc).toHaveBeenCalledWith(
      "courier_create_or_update_my_profile",
      expect.objectContaining({
        p_legal_first_name: "Sipho",
        p_legal_last_name: "Dube",
        p_profile_photo_path: null,
      }),
    );
  });

  it("uploads documents into the user's private folder before registering them", async () => {
    mocks.state.rpc["courier_register_my_document"] = { data: true, error: null };
    renderWorkspace("#profile");
    fireEvent.change(await screen.findByLabelText("Document type"), {
      target: { value: "drivers_licence" },
    });
    const file = new File(["x"], "My Licence.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText(/File \(JPG/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Upload document" }));
    expect(await screen.findByText(/uploaded privately/)).toBeTruthy();
    expect(mocks.state.uploads[0]).toMatch(new RegExp(`^${USER}/documents/\\d+-my-licence\\.pdf$`));
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_register_my_document", {
      p_document_type: "drivers_licence",
      p_storage_path: mocks.state.uploads[0],
      p_issued_at: null,
      p_expires_at: null,
    });
  });

  it("shows warehouse operations as not connected and offers no warehouse actions", async () => {
    renderWorkspace();
    fireEvent.click(within(sidebar()).getByRole("button", { name: /Warehouse Operations/ }));
    expect(await screen.findByText(/Warehouse membership: not verified/)).toBeTruthy();
    expect(screen.getAllByText(/Not connected/i).length).toBeGreaterThan(0);
    expect(mocks.supabase.rpc.mock.calls.some((c) => String(c[0]).startsWith("warehouse_"))).toBe(
      false,
    );
  });

  it("has mobile bottom navigation with a More menu for the remaining sections", async () => {
    renderWorkspace();
    const bottom = screen.getByRole("navigation", { name: "Delivery Service sections" });
    expect(
      within(bottom)
        .getByRole("button", { name: /Overview/ })
        .getAttribute("aria-current"),
    ).toBe("page");
    fireEvent.click(within(bottom).getByRole("button", { name: "More" }));
    const dialog = screen.getByRole("dialog", { name: "More delivery sections" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Help & Support/ }));
    expect(await screen.findByRole("heading", { name: "Help & support" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.hash).toBe("#help");
  });

  it("runs collection QR, PIN and confirmation as separate backend-confirmed steps", async () => {
    mocks.state.jobs = [
      {
        id: OFFER_ID,
        status: "accepted",
        fulfillment_state: "controlled",
        warehouse_id: "w1",
        warehouse_released_at: null,
        created_at: "2026-12-09T07:00:00Z",
      },
    ];
    mocks.state.rpc["courier_get_my_collection_qr"] = {
      data: [
        {
          collection_id: "col-1",
          qr_token: "secret-token",
          expires_at: new Date(Date.now() + 120000).toISOString(),
        },
      ],
      error: null,
    };
    mocks.state.rpc["courier_verify_warehouse_collection_pin"] = [
      { data: false, error: null },
      { data: true, error: null },
    ];
    renderWorkspace("#collection");
    fireEvent.click(await screen.findByRole("button", { name: "Show my collection QR" }));
    const img = await screen.findByAltText("Your personal collection QR code");
    expect(img.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
    expect(document.body.innerHTML).not.toContain("secret-token");
    expect(window.location.href).not.toContain("secret-token");
    expect(screen.queryByRole("button", { name: /Confirm I collected/ })).toBeNull();
    const pin = screen.getByLabelText("PIN given to you by warehouse staff");
    fireEvent.change(pin, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify collection PIN" }));
    expect(await screen.findByText(/collection PIN is incorrect/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("PIN given to you by warehouse staff"), {
      target: { value: "654321" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify collection PIN" }));
    expect(await screen.findByText(/Warehouse staff must now approve release/)).toBeTruthy();
    // PIN verified, but no release yet → still no collection confirmation.
    expect(screen.queryByRole("button", { name: /Confirm I collected/ })).toBeNull();
    expect(mocks.supabase.rpc).toHaveBeenCalledWith("courier_verify_warehouse_collection_pin", {
      p_collection_id: "col-1",
      p_pin: "654321",
    });
  });

  it("maps notifications to delivery screens", () => {
    expect(
      sectionForNotification({
        link: "/workspace/delivery#earnings",
        notification_type: null,
        delivery_id: null,
      }),
    ).toBe("earnings");
    expect(
      sectionForNotification({
        link: "https://evil.example",
        notification_type: "collection_ready",
        delivery_id: "d",
      }),
    ).toBe("collection");
    expect(
      sectionForNotification({ link: null, notification_type: "pin_requested", delivery_id: "d" }),
    ).toBe("mine");
  });
});
