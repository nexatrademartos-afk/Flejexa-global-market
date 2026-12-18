import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

const rpcMock = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
}));

import {
  REVIEW_TIMELINE_RPC,
  clearReviewTimelineCache,
  isHistoricalFallback,
  loadReviewTimeline,
  parseReviewTimeline,
  reviewEventKind,
} from "@/lib/role-application-review-timeline";
import { RoleApplicationDossier } from "@/components/admin/RoleApplicationDossier";
import type { Tables } from "@/integrations/supabase/types";

type RoleApplication = Tables<"role_applications">;
const read = (path: string) => readFileSync(resolve(__dirname, "../..", path), "utf8");

const APP_A = "11111111-2222-3333-4444-555555555555";
const APP_B = "99999999-8888-7777-6666-555555555555";

function application(overrides: Partial<RoleApplication> = {}): RoleApplication {
  return {
    id: APP_A,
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
    ...overrides,
  } as RoleApplication;
}

const submitted = (applicationId = APP_A) => ({
  event_id: `sub-${applicationId}`,
  application_id: applicationId,
  event_type: "submitted",
  event_at: "2026-12-01T08:00:00Z",
  actor_user_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  actor_name: null,
  actor_email: null,
  decision: null,
  review_notes: null,
  event_source: "role_applications",
});

const decision = (kind: "approved" | "rejected", extra: Record<string, unknown> = {}) => ({
  event_id: `dec-${kind}`,
  application_id: APP_A,
  event_type: kind,
  event_at: "2026-12-02T09:30:00Z",
  actor_user_id: "rev-1",
  actor_name: "Nomsa Admin",
  actor_email: "nomsa@example.com",
  decision: kind,
  review_notes: kind === "rejected" ? "Licence expired" : null,
  event_source: "audit_log",
  ...extra,
});

function renderDossier(app: RoleApplication, currentUserId: string | null = null) {
  return render(
    <RoleApplicationDossier
      application={app}
      dossier={null}
      dossierState={{ status: "ok" }}
      currentUserId={currentUserId}
      reviewNote=""
      onReviewNoteChange={() => undefined}
      onReview={() => undefined}
      onClose={() => undefined}
    />,
  );
}

function history() {
  const section = screen.getByText("Review history").closest("section");
  if (!section) throw new Error("Review history section missing");
  return within(section);
}

beforeEach(() => {
  rpcMock.mockReset();
  clearReviewTimelineCache();
});

describe("timeline parsing", () => {
  it("validates rows, drops other applications and malformed rows, and sorts oldest first", () => {
    const rows = parseReviewTimeline(
      [
        decision("approved"),
        submitted(),
        submitted(APP_B),
        { ...submitted(), event_id: "bad-date", event_at: "not a date" },
        { event_id: "x" },
        "junk",
      ],
      APP_A,
    );
    expect(rows.map((r) => r.event_id)).toEqual([`sub-${APP_A}`, "dec-approved"]);
    expect(parseReviewTimeline(null, APP_A)).toEqual([]);
  });

  it("classifies kinds and historical fallback from real fields", () => {
    const [ev] = parseReviewTimeline(
      [decision("rejected", { event_source: "historical_fallback" })],
      APP_A,
    );
    if (!ev) throw new Error("expected one event");
    expect(reviewEventKind(ev)).toBe("rejected");
    expect(isHistoricalFallback(ev)).toBe(true);
  });

  it("calls the existing RPC with the application ID and reports denial without data", async () => {
    rpcMock.mockResolvedValueOnce({ data: [submitted()], error: null });
    const ok = await loadReviewTimeline(APP_A);
    expect(rpcMock).toHaveBeenCalledWith(REVIEW_TIMELINE_RPC, { p_application_id: APP_A });
    expect(ok.status).toBe("ok");
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    const denied = await loadReviewTimeline(APP_A);
    expect(denied.status).toBe("denied");
    expect(JSON.stringify(denied)).not.toContain("@");
  });
});

describe("review history in the dossier", () => {
  it("pending: shows the submission event and awaiting-review state, no reviewer", async () => {
    rpcMock.mockResolvedValue({ data: [submitted()], error: null });
    renderDossier(application());
    expect(await history().findByText("Application submitted")).toBeTruthy();
    expect(history().getByText(/Awaiting review/)).toBeTruthy();
    expect(history().queryByText("Reviewer")).toBeNull();
  });

  it("approved: shows submission and the actual approval with reviewer and source", async () => {
    rpcMock.mockResolvedValue({ data: [decision("approved"), submitted()], error: null });
    renderDossier(application({ status: "approved", reviewed_at: "2026-12-02T09:30:00Z" }));
    const events = await screen.findAllByTestId("review-event");
    expect(events.map((e) => e.getAttribute("data-kind"))).toEqual(["submitted", "approved"]);
    expect(history().getByText("Nomsa Admin")).toBeTruthy();
    expect(history().getByText("nomsa@example.com")).toBeTruthy();
    expect(history().getByText("Audit log")).toBeTruthy();
    expect(history().queryByText(/Awaiting review/)).toBeNull();
  });

  it("rejected: shows the rejection with its review notes", async () => {
    rpcMock.mockResolvedValue({ data: [submitted(), decision("rejected")], error: null });
    renderDossier(application({ status: "rejected", reviewed_at: "2026-12-02T09:30:00Z" }));
    expect(await history().findByText("Application rejected")).toBeTruthy();
    expect(history().getByText("Licence expired")).toBeTruthy();
  });

  it("historical fallback: labels it and shows missing reviewer details as not recorded", async () => {
    rpcMock.mockResolvedValue({
      data: [
        submitted(),
        decision("approved", {
          actor_name: null,
          actor_email: null,
          event_source: "historical_fallback",
        }),
      ],
      error: null,
    });
    renderDossier(application({ status: "approved", reviewed_at: "2026-12-02T09:30:00Z" }));
    expect(await history().findByText(/Historical review record/)).toBeTruthy();
    expect(history().getByText("Reviewer name not recorded")).toBeTruthy();
    expect(history().getByText("Email not recorded")).toBeTruthy();
  });

  it("permission denied: understandable message, retry, identity section unaffected", async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    renderDossier(application());
    expect(
      await history().findByText(/not permitted to view this application's review history/),
    ).toBeTruthy();
    expect(screen.getByText("Registered account identity")).toBeTruthy();
    expect(screen.getByText("Delivery application details")).toBeTruthy();
    rpcMock.mockResolvedValueOnce({ data: [submitted()], error: null });
    fireEvent.click(history().getByRole("button", { name: /Try again/ }));
    expect(await history().findByText("Application submitted")).toBeTruthy();
    expect(rpcMock).toHaveBeenCalledTimes(2);
  });

  it("switching applications never shows the previous application's events", async () => {
    let resolveA: (v: unknown) => void = () => undefined;
    rpcMock.mockImplementation((_fn: string, args: { p_application_id: string }) =>
      args.p_application_id === APP_A
        ? new Promise((r) => (resolveA = r))
        : Promise.resolve({
            data: [decision("rejected", { application_id: APP_B, event_id: "b-rej" })],
            error: null,
          }),
    );
    const view = renderDossier(application());
    view.rerender(
      <RoleApplicationDossier
        application={application({ id: APP_B, status: "rejected" })}
        dossier={null}
        dossierState={{ status: "ok" }}
        currentUserId={null}
        reviewNote=""
        onReviewNoteChange={() => undefined}
        onReview={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(await history().findByText("Application rejected")).toBeTruthy();
    await act(async () => resolveA({ data: [submitted()], error: null }));
    expect(history().queryByText("Application submitted")).toBeNull();
  });

  it("reopening the same application uses the cache instead of another request", async () => {
    rpcMock.mockResolvedValue({ data: [submitted()], error: null });
    const first = renderDossier(application());
    await history().findByText("Application submitted");
    first.unmount();
    renderDossier(application());
    expect(history().getByText("Application submitted")).toBeTruthy();
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });
});

describe("approval wording and workflow", () => {
  it("uses the corrected explanations and keeps the review RPC unchanged", () => {
    const dossier = read("src/components/admin/RoleApplicationDossier.tsx");
    const admin = read("src/routes/admin.tsx");
    expect(dossier).toContain(
      "Approval verifies the requested role and adds that role to the applicant's existing FleJexa identity. Employment activation, operational assignments and payments remain separate processes.",
    );
    expect(dossier).not.toContain("Approving updates the application only");
    expect(admin).not.toContain("needs a matching user_roles assignment");
    expect(admin).toContain('supabase.rpc("review_role_application", args)');
    expect(dossier + read("src/lib/role-application-review-timeline.ts")).not.toMatch(
      /auth\.users/,
    );
  });
});
