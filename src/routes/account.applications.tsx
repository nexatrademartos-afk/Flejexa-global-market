import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountPage, accountHead } from "@/components/AccountPage";
import { supabase } from "@/integrations/supabase/client";
import { fetchVerifiedNexaIdForUser } from "@/lib/customer-identity";
import { WORKSPACES } from "@/lib/workspaces";

type ApplyableRole = "partner" | "delivery" | "commission";
type ApplicationStatus = "pending" | "approved" | "rejected";

type RoleApplication = {
  id: string;
  requested_role: ApplyableRole;
  application_message: string | null;
  status: ApplicationStatus;
  review_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type CustomerProfile = {
  full_name: string | null;
  phone: string | null;
  customer_code: string | null;
};

type DeliveryApplicationForm = {
  legal_first_name: string;
  legal_last_name: string;
  vehicle_type: "" | "motorcycle" | "scooter" | "car";
  vehicle_make_model: string;
  vehicle_registration: string;
  licence_expiry_date: string;
  delivery_experience: string;
  suitability_statement: string;
};

const EMPTY_DELIVERY_FORM: DeliveryApplicationForm = {
  legal_first_name: "",
  legal_last_name: "",
  vehicle_type: "",
  vehicle_make_model: "",
  vehicle_registration: "",
  licence_expiry_date: "",
  delivery_experience: "",
  suitability_statement: "",
};

const APPLYABLE: ApplyableRole[] = ["partner", "delivery", "commission"];

const ROLE_LABELS: Record<ApplyableRole, string> = {
  partner: "Business Partner",
  delivery: "Delivery",
  commission: "Commission Partner",
};

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Not approved",
};

function localDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const Route = createFileRoute("/account/applications")({
  head: accountHead(
    "Role applications",
    "Apply to become a FleJexa business partner, delivery partner or commission partner.",
  ),
  component: ApplicationsPage,
});

function ApplicationsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [accountEmail, setAccountEmail] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [personCode, setPersonCode] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [message, setMessage] = useState("");
  const [deliveryForm, setDeliveryForm] =
    useState<DeliveryApplicationForm>(EMPTY_DELIVERY_FORM);
  const [deliveryFormOpen, setDeliveryFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<ApplyableRole | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      setUserId(null);
      setAccountEmail("");
      setEmailVerified(false);
      setProfile(null);
      setPersonCode("");
      setRoles([]);
      setApplications([]);
      setLoading(false);
      return;
    }

    const currentUser = authData.user;
    const currentUserId = currentUser.id;
    setUserId(currentUserId);
    setAccountEmail(currentUser.email ?? "");
    setEmailVerified(Boolean(currentUser.email_confirmed_at));

    const [rolesResult, applicationsResult, profileResult, canonicalCode] =
      await Promise.all([
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", currentUserId),
        supabase
          .from("role_applications")
          .select(
            "id, requested_role, application_message, status, review_notes, created_at, reviewed_at",
          )
          .eq("applicant_id", currentUserId)
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("full_name, phone, customer_code")
          .eq("id", currentUserId)
          .maybeSingle(),
        fetchVerifiedNexaIdForUser(currentUserId),
      ]);

    if (rolesResult.error || applicationsResult.error) {
      console.error("Role application loading failed:", {
        rolesError: rolesResult.error,
        applicationsError: applicationsResult.error,
      });
      setError(
        "We couldn't load your role information. Please try again. If this continues, contact FleJexa support.",
      );
      setLoading(false);
      return;
    }

    setRoles([...new Set((rolesResult.data ?? []).map((item) => item.role))]);
    setApplications((applicationsResult.data ?? []) as RoleApplication[]);
    setProfile((profileResult.data as CustomerProfile | null) ?? null);
    setPersonCode(canonicalCode ?? profileResult.data?.customer_code ?? "");
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  async function applyForRole(role: ApplyableRole) {
    if (role === "delivery") {
      setDeliveryFormOpen(true);
      return;
    }

    setError("");
    setNotice("");

    if (!userId) {
      setError("Please sign in to apply for a FleJexa role.");
      return;
    }

    if (roles.includes(role)) {
      setNotice(`Your account already has the ${ROLE_LABELS[role]} role.`);
      return;
    }

    const pending = applications.find(
      (application) =>
        application.requested_role === role &&
        application.status === "pending",
    );

    if (pending) {
      setNotice(
        `Your ${ROLE_LABELS[role]} application is already awaiting review.`,
      );
      return;
    }

    setSubmitting(role);

    const { error: insertError } = await supabase
      .from("role_applications")
      .insert({
        applicant_id: userId,
        requested_role: role,
        application_message: message.trim() || null,
        status: "pending",
      });

    if (insertError) {
      console.error("Role application submission failed:", insertError);

      if (insertError.code === "23505") {
        setError(
          "An application for this role already exists. Refresh your application list to see its status.",
        );
      } else if (insertError.code === "42501") {
        setError(
          "Your account isn't permitted to submit this application. Make sure you're signed in with a customer account.",
        );
      } else {
        setError(
          "Your application could not be submitted. Please try again. If this continues, contact FleJexa support.",
        );
      }

      setSubmitting(null);
      return;
    }

    setMessage("");
    setNotice(
      `Your ${ROLE_LABELS[role]} application was submitted for review. Access is not granted until approval.`,
    );
    setSubmitting(null);
    await loadApplications();
  }

  async function submitDeliveryApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!userId) {
      setError("Please sign in to submit a Delivery application.");
      return;
    }

    if (roles.includes("delivery")) {
      setDeliveryFormOpen(false);
      setNotice("Your account already has the Delivery role.");
      return;
    }

    const pending = applications.find(
      (application) =>
        application.requested_role === "delivery" &&
        application.status === "pending",
    );

    if (pending) {
      setDeliveryFormOpen(false);
      setNotice("Your Delivery application is already awaiting review.");
      return;
    }

    const payload = {
      legal_first_name: deliveryForm.legal_first_name.trim(),
      legal_last_name: deliveryForm.legal_last_name.trim(),
      vehicle_type: deliveryForm.vehicle_type,
      vehicle_make_model: deliveryForm.vehicle_make_model.trim(),
      vehicle_registration: deliveryForm.vehicle_registration.trim(),
      licence_expiry_date: deliveryForm.licence_expiry_date,
      delivery_experience: deliveryForm.delivery_experience.trim(),
      suitability_statement: deliveryForm.suitability_statement.trim(),
    };

    if (
      !payload.legal_first_name ||
      !payload.legal_last_name ||
      !payload.vehicle_type ||
      !payload.vehicle_make_model ||
      !payload.vehicle_registration ||
      !payload.licence_expiry_date ||
      !payload.delivery_experience ||
      !payload.suitability_statement
    ) {
      setError("Complete every required field before submitting.");
      return;
    }

    if (payload.licence_expiry_date < localDateString()) {
      setError("Your driver’s licence must still be valid.");
      return;
    }

    setSubmitting("delivery");

    const { data, error: rpcError } = await (supabase as any).rpc(
      "submit_delivery_application",
      { p_application_data: payload },
    );

    if (rpcError) {
      console.error("Delivery application submission failed:", rpcError);

      if (rpcError.code === "55000") {
        setError(
          "This account already has Delivery approval. Refresh your account to see the current access status.",
        );
      } else if (rpcError.code === "42501") {
        setError(
          "Your session or account does not have permission to submit this application. Sign in again and retry.",
        );
      } else if (rpcError.code === "22023") {
        setError(
          rpcError.message ||
            "Some application details were not accepted. Check the required fields and try again.",
        );
      } else {
        setError(
          "Your Delivery application could not be submitted. Please try again. If this continues, contact FleJexa support.",
        );
      }

      setSubmitting(null);
      return;
    }

    if (!data?.application_id || data?.status !== "pending") {
      console.error("Unexpected Delivery application response:", data);
      setError(
        "The system did not confirm your application. Refresh your application list before trying again.",
      );
      setSubmitting(null);
      return;
    }

    setDeliveryForm(EMPTY_DELIVERY_FORM);
    setDeliveryFormOpen(false);
    setNotice(
      "Your Delivery application was submitted successfully and is awaiting Admin/CEO review. You will receive a notification when a decision is made.",
    );
    setSubmitting(null);
    await loadApplications();
  }

  const latestForRole = (role: ApplyableRole) =>
    applications.find((application) => application.requested_role === role);

  const deliveryApplication = latestForRole("delivery");
  const deliveryPending = deliveryApplication?.status === "pending";

  return (
    <AccountPage
      title="Role applications"
      intro="Apply for an eligible FleJexa role. Every application is reviewed, and applying does not grant access."
    >
      {!userId && !loading && (
        <section className="surface rounded-xl border border-gold/30 p-5">
          <h2 className="font-semibold">Sign in to apply</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You need to sign in before submitting or viewing your applications.
          </p>
          <Link to="/sign-in" className="btn btn-primary mt-4">
            Sign in
          </Link>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 p-3 text-sm"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-gold/40 p-3 text-sm"
        >
          {notice}
        </div>
      )}

      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading your account roles and applications...
        </p>
      )}

      {userId && (
        <section className="surface space-y-3 rounded-xl p-4">
          <div>
            <h2 className="font-semibold">Your FleJexa account</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              These details are taken from your existing signed-in account.
            </p>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Account name</dt>
              <dd className="font-medium">{profile?.full_name || "Not provided on profile"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">FJX ID</dt>
              <dd className="font-medium">{personCode || "Identity code unavailable"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Account email</dt>
              <dd className="break-all font-medium">{accountEmail || "No email on account"}</dd>
              <dd className={emailVerified ? "mt-1 text-xs text-emerald-600" : "mt-1 text-xs text-amber-600"}>
                {emailVerified ? "Email verified" : "Email not yet verified"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Phone number</dt>
              <dd className="font-medium">{profile?.phone || "Not provided on profile"}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">
            Your account identity and contact details are not editable in this application.
          </p>
        </section>
      )}

      {userId && (
        <section className="surface space-y-3 rounded-xl p-4">
          <div>
            <h2 className="font-semibold">Message to the review team</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Optional message for Business Partner or Commission Partner applications.
              Delivery applicants will provide their experience and suitability in the dedicated form.
            </p>
          </div>
          <textarea
            id="application-message"
            className="field min-h-24 w-full"
            maxLength={1000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Write an optional message for your other role applications..."
            disabled={loading || submitting !== null}
          />
          <p className="text-right text-xs text-muted-foreground">
            {message.length}/1000
          </p>
        </section>
      )}

      {WORKSPACES.filter((workspace) =>
        APPLYABLE.includes(workspace.key as ApplyableRole),
      ).map((workspace) => {
        const role = workspace.key as ApplyableRole;
        const assigned = roles.includes(role);
        const application = latestForRole(role);
        const pending = application?.status === "pending";
        const approved = application?.status === "approved";
        const rejected = application?.status === "rejected";

        return (
          <section
            key={role}
            className="surface flex flex-col gap-4 rounded-xl p-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{workspace.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {workspace.description}
              </p>

              {assigned && (
                <p className="mt-3 text-sm font-semibold text-gold">
                  Your account already has this role.
                </p>
              )}

              {!assigned && pending && (
                <p className="mt-3 text-sm">
                  <strong>Awaiting review.</strong> Your application was
                  submitted on{" "}
                  {new Date(application.created_at).toLocaleDateString()}.
                </p>
              )}

              {!assigned && approved && (
                <p className="mt-3 text-sm">
                  Your application was marked approved. If the role is not
                  appearing in your account, contact FleJexa support so the
                  assigned role can be checked.
                </p>
              )}

              {!assigned && rejected && (
                <div className="mt-3 text-sm">
                  <p>
                    Your previous application was not approved. You may submit
                    a new application if you wish.
                  </p>
                  {application.review_notes && (
                    <p className="mt-1 text-muted-foreground">
                      Review note: {application.review_notes}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              {assigned ? (
                <Link
                  to="/workspace/$role"
                  params={{ role }}
                  className="btn btn-primary"
                >
                  Open workspace
                </Link>
              ) : pending ? (
                <span className="rounded-full border border-gold/40 px-3 py-2 text-sm">
                  Awaiting review
                </span>
              ) : approved ? (
                <span className="rounded-full border border-gold/40 px-3 py-2 text-sm">
                  Approved — role check needed
                </span>
              ) : userId ? (
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={loading || submitting !== null}
                  onClick={() => void applyForRole(role)}
                >
                  {submitting === role
                    ? "Submitting..."
                    : role === "delivery"
                      ? rejected
                        ? "Apply again"
                        : "Apply for Delivery"
                      : rejected
                        ? "Apply again"
                        : "Apply"}
                </button>
              ) : (
                <Link to="/sign-in" className="btn btn-outline">
                  Sign in to apply
                </Link>
              )}

              {application && (
                <span className="text-xs text-muted-foreground">
                  Latest status: {STATUS_LABELS[application.status]}
                </span>
              )}
            </div>
          </section>
        );
      })}

      {userId && deliveryFormOpen && !roles.includes("delivery") && !deliveryPending && (
        <form
          id="delivery-application-form"
          onSubmit={(event) => void submitDeliveryApplication(event)}
          className="surface space-y-5 rounded-2xl border border-gold/40 p-4 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                FleJexa Delivery
              </p>
              <h2 className="mt-1 text-xl font-bold">Delivery Partner Application</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Complete all required sections. Your application will be reviewed before any Delivery access is granted.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline shrink-0"
              onClick={() => {
                setDeliveryFormOpen(false);
                setError("");
              }}
              disabled={submitting !== null}
            >
              Cancel
            </button>
          </div>

          <div className="rounded-xl border border-border p-3">
            <h3 className="font-semibold">1. Legal details</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Enter your names exactly as they appear on your official documents.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Legal first name *
                <input
                  className="field mt-1 w-full"
                  autoComplete="given-name"
                  maxLength={100}
                  required
                  value={deliveryForm.legal_first_name}
                  onChange={(event) =>
                    setDeliveryForm((current) => ({
                      ...current,
                      legal_first_name: event.target.value,
                    }))
                  }
                  disabled={submitting !== null}
                />
              </label>
              <label className="block text-sm font-medium">
                Legal last name *
                <input
                  className="field mt-1 w-full"
                  autoComplete="family-name"
                  maxLength={100}
                  required
                  value={deliveryForm.legal_last_name}
                  onChange={(event) =>
                    setDeliveryForm((current) => ({
                      ...current,
                      legal_last_name: event.target.value,
                    }))
                  }
                  disabled={submitting !== null}
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-border p-3">
            <h3 className="font-semibold">2. Delivery vehicle and licence</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              A current driver’s licence is required for every vehicle type offered here.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Vehicle type *
                <select
                  className="field mt-1 w-full"
                  required
                  value={deliveryForm.vehicle_type}
                  onChange={(event) =>
                    setDeliveryForm((current) => ({
                      ...current,
                      vehicle_type: event.target.value as DeliveryApplicationForm["vehicle_type"],
                    }))
                  }
                  disabled={submitting !== null}
                >
                  <option value="">Select vehicle type</option>
                  <option value="motorcycle">Motorcycle</option>
                  <option value="scooter">Scooter</option>
                  <option value="car">Car</option>
                </select>
              </label>
              <label className="block text-sm font-medium">
                Vehicle make and model *
                <input
                  className="field mt-1 w-full"
                  maxLength={120}
                  placeholder="e.g. Honda CB125F"
                  required
                  value={deliveryForm.vehicle_make_model}
                  onChange={(event) =>
                    setDeliveryForm((current) => ({
                      ...current,
                      vehicle_make_model: event.target.value,
                    }))
                  }
                  disabled={submitting !== null}
                />
              </label>
              <label className="block text-sm font-medium">
                Vehicle registration number *
                <input
                  className="field mt-1 w-full"
                  maxLength={40}
                  autoCapitalize="characters"
                  placeholder="Vehicle registration"
                  required
                  value={deliveryForm.vehicle_registration}
                  onChange={(event) =>
                    setDeliveryForm((current) => ({
                      ...current,
                      vehicle_registration: event.target.value,
                    }))
                  }
                  disabled={submitting !== null}
                />
              </label>
              <label className="block text-sm font-medium">
                Driver’s licence expiry date *
                <input
                  className="field mt-1 w-full"
                  type="date"
                  min={localDateString()}
                  required
                  value={deliveryForm.licence_expiry_date}
                  onChange={(event) =>
                    setDeliveryForm((current) => ({
                      ...current,
                      licence_expiry_date: event.target.value,
                    }))
                  }
                  disabled={submitting !== null}
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-border p-3">
            <h3 className="font-semibold">3. Delivery experience</h3>
            <label className="mt-3 block text-sm font-medium">
              Describe your previous delivery experience *
              <textarea
                className="field mt-1 min-h-28 w-full"
                maxLength={3000}
                required
                placeholder="Tell us about any delivery, driving, logistics or customer-service experience. If you have no previous delivery experience, explain any relevant skills."
                value={deliveryForm.delivery_experience}
                onChange={(event) =>
                  setDeliveryForm((current) => ({
                    ...current,
                    delivery_experience: event.target.value,
                  }))
                }
                disabled={submitting !== null}
              />
            </label>
          </div>

          <div className="rounded-xl border border-border p-3">
            <h3 className="font-semibold">4. Suitability</h3>
            <label className="mt-3 block text-sm font-medium">
              Why do you believe you are suitable to become a FleJexa Delivery Partner? *
              <textarea
                className="field mt-1 min-h-28 w-full"
                maxLength={3000}
                required
                placeholder="Tell us about your reliability, road safety, availability and how you would provide a good delivery experience."
                value={deliveryForm.suitability_statement}
                onChange={(event) =>
                  setDeliveryForm((current) => ({
                    ...current,
                    suitability_statement: event.target.value,
                  }))
                }
                disabled={submitting !== null}
              />
            </label>
          </div>

          <div className="rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm">
            <h3 className="font-semibold">What happens after you apply?</h3>
            <p className="mt-1 text-muted-foreground">
              FleJexa will review your application. If approved, you will receive a notification in your Customer Dashboard and can then complete your Delivery profile and submit the required private verification documents. Applying does not activate Delivery operations.
            </p>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setDeliveryFormOpen(false);
                setError("");
              }}
              disabled={submitting !== null}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting !== null || loading}
            >
              {submitting === "delivery" ? "Submitting application..." : "Submit Delivery Application"}
            </button>
          </div>
        </form>
      )}

      <p className="text-xs text-muted-foreground">
        Administration, CEO, Finance and Security roles are assigned by FleJexa
        leadership and cannot be requested through this page. An approved
        application is not, by itself, a login permission: the assigned role
        must also be present in the access-control records.
      </p>

      <button
        type="button"
        className="btn btn-outline"
        onClick={() => void loadApplications()}
        disabled={loading || submitting !== null}
      >
        Refresh application status
      </button>
    </AccountPage>
  );
}
