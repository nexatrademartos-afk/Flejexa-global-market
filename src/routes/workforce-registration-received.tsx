
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/workforce-registration-received")({
  component: WorkforceRegistrationReceived,
});

function WorkforceRegistrationReceived() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [registrationType, setRegistrationType] = useState<
    "employer" | "job_seeker" | null
  >(null);

  useEffect(() => {
    let active = true;

    async function verifyAccount() {
      const { data, error } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !data.user) {
        await navigate({ to: "/sign-in", replace: true });
        return;
      }

      const type = data.user.user_metadata?.registration_type;

      if (type !== "employer" && type !== "job_seeker") {
        await navigate({ to: "/account", replace: true });
        return;
      }

      setRegistrationType(type);
      setChecking(false);
    }

    void verifyAccount();

    return () => {
      active = false;
    };
  }, [navigate]);

  if (checking || !registrationType) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          Checking your registration...
        </p>
      </main>
    );
  }

  const isEmployer = registrationType === "employer";

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <section className="rounded-2xl border p-6 text-center shadow-sm">
        <div
          className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-gold-soft text-2xl"
          aria-hidden="true"
        >
          ✓
        </div>

        <h1 className="text-2xl font-bold">
          Registration received
        </h1>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your FleJexa {isEmployer ? "employer" : "job seeker"} account
          has been created successfully.
        </p>

        <p className="mt-3 text-sm leading-6">
          {isEmployer
            ? "You can continue with your employer profile and organisation details as the employer portal is developed."
            : "Your worker profile has been created. You can continue to the public opportunities area as the Workers Portal is developed."}
        </p>

        <p className="mt-4 rounded-lg border p-3 text-xs leading-5 text-muted-foreground">
          Account registration does not mean that an employment offer,
          job placement or work assignment has been approved. Any
          operational onboarding will follow the required checks,
          agreements and applicable terms.
        </p>

        <Link to="/" className="btn btn-primary mt-6 inline-flex">
          Return to FleJexa
        </Link>
      </section>
    </main>
  );
}
