
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/worker-role-setup")({
  component: WorkerRoleSetupPage,
});

function WorkerRoleSetupPage() {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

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

      setChecking(false);
    }

    void checkWorkerProfile();

    return () => {
      active = false;
    };
  }, [navigate]);

  async function connectWorkerProfile() {
    if (connecting) return;

    setConnecting(true);
    setActionError("");

    try {
      const { data: profileId, error: createError } =
        await supabase.rpc("workforce_create_worker_profile", {
          p_profile_summary: null,
          p_preferred_categories: [],
          p_preferred_regions: [],
        });

      if (createError) throw createError;

      if (!profileId) {
        throw new Error("Worker profile creation returned no profile ID.");
      }

      await navigate({
        to: "/workforce",
        replace: true,
      });
    } catch (err) {
      console.error("Unable to connect worker profile:", err);
      setActionError(
        "We couldn't connect your worker profile right now. Your existing account has not been replaced. Please try again.",
      );
    } finally {
      setConnecting(false);
    }
  }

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
          We recognise your existing FleJexa account. You do not
          need to register for another account or receive a new
          FJX identity.
        </p>

        <div className="mt-5 rounded-xl border p-4">
          <h2 className="font-semibold">
            Your existing identity stays the same
          </h2>

          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your customer account and its existing services remain
            unchanged. Connecting a worker profile adds the
            workforce role to this same login.
          </p>
        </div>

        <p className="mt-5 text-sm leading-6 text-muted-foreground">
          Continue below to create your worker profile using your
          existing FleJexa identity. You can complete your worker
          information as the Workers Portal develops.
        </p>

        {actionError && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {actionError}
          </p>
        )}

        <button
          type="button"
          onClick={connectWorkerProfile}
          disabled={connecting}
          className="btn btn-primary mt-6 w-full"
        >
          {connecting
            ? "Connecting your worker profile..."
            : "Connect my worker profile"}
        </button>

        <Link to="/" className="btn btn-outline mt-3 inline-flex w-full justify-center">
          Return to FleJexa
        </Link>
      </section>
    </main>
  );
}
