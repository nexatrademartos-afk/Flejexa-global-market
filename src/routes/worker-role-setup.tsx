
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/worker-role-setup")({
  component: WorkerRoleSetupPage,
});

function WorkerRoleSetupPage() {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [hasWorkerProfile, setHasWorkerProfile] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkWorkerProfile() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (authError || !user) {
        await navigate({
          to: "/job-seeker-sign-in",
          replace: true,
        });
        return;
      }

      const { data: workerProfile, error: profileError } =
        await supabase
          .from("workforce_worker_profiles")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (!active) return;

      if (profileError) {
        setError(
          "We couldn't verify your worker profile. Please try again.",
        );
        setChecking(false);
        return;
      }

      if (workerProfile) {
        await navigate({
          to: "/workforce",
          replace: true,
        });
        return;
      }

      setHasWorkerProfile(false);
      setChecking(false);
    }

    void checkWorkerProfile();

    return () => {
      active = false;
    };
  }, [navigate]);

  if (checking) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p role="status" className="text-sm text-muted-foreground">
          Checking your existing FleJexa identity...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <section className="rounded-2xl border p-6">
          <h1 className="text-xl font-bold">
            We couldn't verify your account
          </h1>

          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary mt-5 w-full"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (!hasWorkerProfile) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <section className="rounded-2xl border border-gold/30 bg-card p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">
            FleJexa Workforce
          </p>

          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
            Connect your worker profile
          </h1>

          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            We recognise your existing FleJexa account.
            You do not need to register for another account
            or receive a new FJX identity.
          </p>

          <div className="mt-5 rounded-xl border p-4">
            <h2 className="font-semibold">
              Your existing identity stays the same
            </h2>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Your customer account and its existing services
              remain unchanged. A separate worker profile can
              be connected to this same login.
            </p>
          </div>

          <p className="mt-5 text-sm leading-6">
            Your worker profile has not been connected yet.
            You can continue with the worker-profile setup
            when it becomes available.
          </p>

          <Link to="/" className="btn btn-outline mt-6 inline-flex">
            Return to FleJexa
          </Link>
        </section>
      </main>
    );
  }

  return null;
}
