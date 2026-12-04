
import { useEffect, useState } from "react";
import {
  createFileRoute,
  Link,
  useNavigate,
} from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { absoluteUrl } from "@/lib/site";
import { BRAND, brandPageTitle } from "@/lib/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: brandPageTitle("Welcome"),
      },
      {
        name: "description",
        content: `${BRAND.name} brings shopping, work opportunities and workforce services together.`,
      },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: absoluteUrl("/") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/") }],
  }),
  component: FleJexaWelcomePage,
});

function FleJexaWelcomePage() {
  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      setSignedIn(!error && Boolean(data.session));
      setCheckingSession(false);
    }

    void checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      setSignedIn(Boolean(session));
      setCheckingSession(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Public visitors and Google see the welcome page straight away.
  // Signed-in customers switch to the "Welcome back" view once the
  // session check finishes.
  if (!checkingSession && signedIn) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <section className="rounded-2xl border border-gold/30 bg-card p-6 text-center shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
            {BRAND.name}
          </p>

          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            Welcome back!
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
            You're already signed in. Continue to your existing
            FleJexa services or switch to another workspace
            available to your account.
          </p>

          <div className="mt-6 flex flex-col items-center gap-4">
            <Link
              to="/account"
              className="btn btn-primary inline-flex justify-center"
            >
              Open customer dashboard
            </Link>

            <div className="flex items-center gap-3 rounded-xl border border-gold/30 p-3">
              <WorkspaceSwitcher />
              <span className="text-sm text-muted-foreground">
                Switch to an approved workspace
              </span>
            </div>

            <button
              type="button"
              onClick={() => void navigate({ to: "/shop" })}
              className="text-sm font-semibold underline underline-offset-4"
            >
              Continue shopping
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-16">
      <section className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold">
          Welcome to {BRAND.name}
        </p>

        <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-5xl">
          One platform.
          <span className="block text-gold">
            More opportunities.
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
          Whether you want to shop, find work, or hire workers,
          FleJexa brings these services together in one place.
          Choose how you would like to get started.
        </p>
      </section>

      <section className="mt-10 grid gap-5 md:grid-cols-3">
        <article className="surface flex flex-col rounded-2xl border border-gold/30 p-6 shadow-sm">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-soft text-xl">
            🛍️
          </div>

          <h2 className="mt-5 text-xl font-bold">
            Shop with FleJexa
          </h2>

          <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
            Discover products, explore the marketplace,
            manage your orders and enjoy your customer account.
          </p>

          <Link
            to="/shop"
            className="btn btn-primary mt-6 w-full justify-center"
          >
            Explore marketplace
          </Link>
        </article>

        <article className="surface flex flex-col rounded-2xl border border-gold/30 p-6 shadow-sm">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-soft text-xl">
            💼
          </div>

          <h2 className="mt-5 text-xl font-bold">
            Find work with FleJexa
          </h2>

                    <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
            Explore opportunities to work with FleJexa. Browse available
            vacancies, learn about our workforce and discover opportunities
            before creating your worker profile.
          </p>

          <Link
            to="/jobs"
            className="btn btn-primary mt-6 w-full justify-center"
          >
            Explore jobs
          </Link>
        </article>

        <article className="surface flex flex-col rounded-2xl border border-gold/30 p-6 shadow-sm">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-soft text-xl">
            🏢
          </div>

          <h2 className="mt-5 text-xl font-bold">
            Hire workers through FleJexa
          </h2>

                    <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
            Explore workforce services from FleJexa. Discover the types
            of staffing support available to individuals and organisations
            before creating an employer profile.
          </p>

          <Link
            to="/hire-workforce"
            className="btn btn-primary mt-6 w-full justify-center"
          >
            Explore workforce services
          </Link>
        </article>
      </section>

      <section className="mt-10 rounded-2xl border p-6 text-center">
        <h2 className="text-lg font-bold">
          Already part of FleJexa?
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Sign in to access your existing account and services.
        </p>

        <Link
          to="/sign-in"
          className="btn btn-outline mt-5 inline-flex justify-center"
        >
          Sign in to FleJexa
        </Link>
      </section>
    </main>
  );
}
