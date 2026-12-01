import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/workforce")({
  component: WorkforceLandingPage,
});

function WorkforceLandingPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (error || !user) {
        setAuthenticated(false);
        setChecking(false);
        await navigate({ to: "/sign-in", replace: true });
        return;
      }

      setAuthenticated(true);
      setChecking(false);
    }

    void verifySession();

    return () => {
      active = false;
    };
  }, [navigate]);

  if (checking || !authenticated) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p role="status" className="text-sm text-muted-foreground">
          {checking
            ? "Verifying your workforce account..."
            : "Taking you to sign in..."}
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <section className="rounded-2xl border border-gold/30 bg-card p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-gold">
          FleJexa Workforce
        </p>

        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
          Welcome to your workforce account
        </h1>

        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          Your account is connected to the FleJexa platform.
          Your dedicated workforce portal is being prepared.
        </p>

        <div className="mt-6 rounded-xl border p-4">
          <h2 className="font-semibold">
            Your workforce journey
          </h2>

          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            This is your secure starting point. Worker and employer
            services will become available as their respective
            portal features are completed and verified.
          </p>
        </div>

        <Link
          to="/"
          className="btn btn-outline mt-6 inline-flex"
        >
          Return to FleJexa
        </Link>
      </section>
    </main>
  );
}
