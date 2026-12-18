import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const rpcMock = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
}));

import {
  accountAge,
  applicationReference,
  applicationTitle,
  dossierFor,
  loadRoleApplicationDossiers,
  parseDeliveryApplicationData,
  parseDossierRows,
  ROLE_APPLICATION_DOSSIER_RPC,
  type AdminApplicationDossier,
} from "@/lib/role-application-dossier";
import {
  RoleApplicationCard,
  RoleApplicationDossier,
  applicationSearchText,
} from "@/components/admin/RoleApplicationDossier";
import type { Tables } from "@/integrations/supabase/types";

type RoleApplication = Tables<"role_applications">;
const read = (path: string) => readFileSync(resolve(__dirname, "../..", path), "utf8");

const deliveryData = {
  legal_first_name: "Sipho",
  legal_last_name: "Ndlovu",
  vehicle_type: "motorcycle",
  vehicle_make_model: "Honda Ace 125",
  vehicle_registration: "ND 123-456",
  licence_expiry_date: "2028-04-30",
  delivery_experience: "Two years with a local courier.",
  suitability_statement: "Reliable and know the area.",
};

function application(
  overrides: Partial<RoleApplication> & { application_data?: unknown } = {},
): RoleApplication {
  return {
    id: "11111111-2222-3333-4444-555555555555",
    applicant_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    application_message: null,
    created_at: "2026-12-01T08:00:00Z",
    requested_role: "delivery",
    review_notes: null,
    reviewed_at: null,
    reviewed_by: null,
    status: "pending",
    updated_at: "2026-12-01T08:00:00Z",
    policy_version: null,
    policy_signatory_name: null,
    policy_acknowledgements: null,
    policy_accepted_at: null,
    application_data: deliveryData,
    ...overrides,
  } as RoleApplication;
}

const dossier: AdminApplicationDossier = {
  application_id: "11111111-2222-3333-4444-555555555555",
  applicant_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  fjx_id: "FJX-ZA-0013472",
  account_email: "account@example.com",
  account_created_at: "2024-01-10T10:00:00Z",
  account_confirmed_at: "2024-01-10T10:05:00Z",
  profile_full_name: "Sipho N.",
  profile_phone: "+27 82 000 0000",
  assigned_roles: ["customer"],
};

beforeEach(() => rpcMock.mockReset());

describe("delivery application_data validation", () => {
  it("accepts all eight submitted fields", () => {
    const parsed = parseDeliveryApplicationData(deliveryData);
    expect(parsed?.missing).toEqual([]);
    expect(parsed?.complete?.vehicle_type).toBe("motorcycle");
  });
  it("flags missing and unknown values without casting", () => {
    const parsed = parseDeliveryApplicationData({
      ...deliveryData,
      vehicle_type: "truck",
      vehicle_registration: "  ",
      delivery_experience: 4,
    });
    expect(parsed?.missing).toEqual(["vehicle_registration"]);
    expect(parsed?.unknownVehicleType).toBe(true);
    expect(parsed?.values.vehicle_type).toBe("truck");
    expect(parsed?.complete).toBeNull();
  });
  it("rejects non-object JSON", () => {
    expect(parseDeliveryApplicationData(null)).toBeNull();
    expect(parseDeliveryApplicationData(["a"])).toBeNull();
    expect(parseDeliveryApplicationData("x")).toBeNull();
  });
});

describe("helpers", () => {
  it("builds dynamic titles and safe references", () => {
    expect(applicationTitle("delivery")).toBe("Delivery Application");
    expect(applicationTitle("partner")).toBe("Business Partner Application");
    expect(applicationTitle("commission")).toBe("Commission Partner Application");
    expect(applicationTitle("warehouse")).toBe("Warehouse Application");
    expect(applicationReference("11111111-2222-3333-4444-555555555555")).toBe("APP-11111111");
  });
  it("calculates account age from the real timestamp", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    expect(accountAge("2024-01-10T10:00:00Z", now)).toBe("2 years, 11 months");
    expect(accountAge("2026-12-06T00:00:00Z", now)).toBe("12 days");
    expect(accountAge(null, now)).toBeNull();
    expect(accountAge("not a date", now)).toBeNull();
  });
  it("drops malformed dossier rows and only trusts a matching applicant", () => {
    expect(
      parseDossierRows([
        { application_id: "x" },
        "bad",
        { ...dossier, assigned_roles: ["delivery", 3] },
      ]),
    ).toEqual([{ ...dossier, assigned_roles: ["delivery"] }]);
    expect(dossierFor(application(), [dossier])).toEqual(dossier);
    expect(dossierFor(application({ applicant_id: "someone-else" }), [dossier])).toBeNull();
  });
  it("searches by name, FJX ID, role and reference", () => {
    const text = applicationSearchText(application(), dossier);
    for (const q of ["sipho ndlovu", "fjx-za-0013472", "delivery", "app-11111111"])
      expect(text).toContain(q);
  });
});

describe("secure dossier loader", () => {
  it("calls only the new admin RPC with the application IDs", async () => {
    rpcMock.mockResolvedValue({ data: [dossier], error: null });
    const result = await loadRoleApplicationDossiers(["a", "a", "b"]);
    expect(rpcMock).toHaveBeenCalledWith(ROLE_APPLICATION_DOSSIER_RPC, {
      p_application_ids: ["a", "b"],
    });
    expect(ROLE_APPLICATION_DOSSIER_RPC).toBe("admin_get_role_application_dossiers");
    expect(result).toEqual({ status: "ok", rows: [dossier] });
  });
  it("reports a missing RPC and permission denial without substitute data", async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { code: "PGRST202", message: "not found" },
    });
    expect((await loadRoleApplicationDossiers(["a"])).status).toBe("unavailable");
    rpcMock.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "denied" } });
    expect((await loadRoleApplicationDossiers(["a"])).status).toBe("denied");
  });
  it("never reads auth.users or reuses the CEO-only lookup", () => {
    const src =
      read("src/lib/role-application-dossier.ts") +
      read("src/components/admin/RoleApplicationDossier.tsx");
    expect(src).not.toMatch(/auth\.users|from\("users"\)|get_admin_application_dossiers/);
  });
});

describe("application card and dossier", () => {
  it("shows FJX ID, title, name, status and reference, not the raw applicant UUID", () => {
    const open = vi.fn();
    render(
      <RoleApplicationCard
        application={application()}
        dossier={dossier}
        dossierState={{ status: "ok" }}
        onOpen={open}
      />,
    );
    expect(screen.getByText("FJX-ZA-0013472")).toBeTruthy();
    expect(screen.getByText("Delivery Application")).toBeTruthy();
    expect(screen.getByText("Sipho Ndlovu")).toBeTruthy();
    expect(screen.getByText("Pending Review")).toBeTruthy();
    expect(screen.getByText("APP-11111111")).toBeTruthy();
    expect(document.body.textContent).not.toContain("aaaaaaaa-bbbb");
    fireEvent.click(screen.getByRole("button", { name: /Open Application/ }));
    expect(open).toHaveBeenCalled();
  });
  it("shows FJX ID unavailable when the secure lookup is not connected", () => {
    render(
      <RoleApplicationCard
        application={application()}
        dossier={null}
        dossierState={{ status: "unavailable", message: "not connected" }}
        onOpen={() => undefined}
      />,
    );
    expect(screen.getByText("FJX ID unavailable")).toBeTruthy();
  });
  it("renders every delivery field, keeps legal and registered names separate, and reviews through the callback", () => {
    const review = vi.fn();
    render(
      <RoleApplicationDossier
        application={application({
          application_data: { ...deliveryData, vehicle_registration: "" },
        })}
        dossier={dossier}
        dossierState={{ status: "ok" }}
        currentUserId={null}
        reviewNote=""
        onReviewNoteChange={() => undefined}
        onReview={review}
        onClose={() => undefined}
      />,
    );
    for (const label of [
      "Legal first name",
      "Legal last name",
      "Vehicle type",
      "Vehicle make and model",
      "Vehicle registration",
      "Driver's licence expiry date",
      "Delivery experience",
      "Suitability statement",
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("Not provided")).toBeTruthy();
    expect(screen.getByText("1 of 8 fields not provided")).toBeTruthy();
    expect(screen.getByText("Sipho N.")).toBeTruthy();
    expect(screen.getAllByText("Sipho Ndlovu").length).toBeGreaterThan(0);
    expect(screen.getByText("account@example.com")).toBeTruthy();
    expect(screen.getByText(/Verified/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Approve application/ }));
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(review.mock.calls).toEqual([["approved"], ["rejected"]]);
  });
  it("shows a clear fallback and no account data when the RPC is unavailable", () => {
    render(
      <RoleApplicationDossier
        application={application()}
        dossier={null}
        dossierState={{
          status: "unavailable",
          message: "Secure account records are not connected yet.",
        }}
        currentUserId={null}
        reviewNote=""
        onReviewNoteChange={() => undefined}
        onReview={() => undefined}
        onClose={() => undefined}
      />,
    );
    const identity = screen.getByText("Registered account identity").closest("section");
    expect(identity && within(identity).getByText(/not connected yet/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("@");
  });
  it("hides decision controls once an application is decided", async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          event_id: "e-1",
          application_id: "11111111-2222-3333-4444-555555555555",
          event_type: "approved",
          event_at: "2026-12-02T09:00:00Z",
          actor_user_id: "rev-1",
          actor_name: null,
          actor_email: null,
          decision: "approved",
          review_notes: "Looks good",
          event_source: "audit_log",
        },
      ],
      error: null,
    });
    render(
      <RoleApplicationDossier
        application={application({
          status: "approved",
          reviewed_at: "2026-12-02T09:00:00Z",
          reviewed_by: "rev-1",
          review_notes: "Looks good",
        })}
        dossier={dossier}
        dossierState={{ status: "ok" }}
        currentUserId="rev-1"
        reviewNote=""
        onReviewNoteChange={() => undefined}
        onReview={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(screen.queryByRole("button", { name: /Approve application/ })).toBeNull();
    expect(await screen.findByText("You")).toBeTruthy();
    expect(screen.getByText("Looks good")).toBeTruthy();
  });
});

describe("admin route wiring", () => {
  it("keeps the existing review workflow and admin-role exclusion", () => {
    const admin = read("src/routes/admin.tsx");
    expect(admin).toContain('supabase.rpc("review_role_application", args)');
    expect(admin).toContain('.neq("requested_role", "admin")');
    expect(admin).toContain(
      "onReview={(status) => void reviewApplication(openApplication, status)}",
    );
    expect(admin).not.toMatch(/from\("role_applications"\)\s*\.update/);
    expect(admin).not.toMatch(/from\("user_roles"\)\s*\.(insert|upsert)/);
  });
});
