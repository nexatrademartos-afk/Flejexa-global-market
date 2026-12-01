
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "Welcome to FleJexa Global Market",
      },
      {
        name: "description",
        content:
          "Shop with FleJexa, explore work opportunities, or register as an employer looking for workers.",
      },
    ],
  }),
  component: FleJexaWelcomePage,
});

function FleJexaWelcomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-16">
      <section className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold">
          Welcome to FleJexa Global Market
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
            Explore the worker journey, create your worker
            profile and prepare to apply for employment opportunities.
          </p>

          <Link
            to="/job-seeker-sign-up"
            className="btn btn-primary mt-6 w-full justify-center"
          >
            Create worker profile
          </Link>

          <p className="mt-3 text-xs text-muted-foreground">
            Public vacancy browsing will be connected through
            the Jobs Portal in the next implementation step.
          </p>
        </article>

        <article className="surface flex flex-col rounded-2xl border border-gold/30 p-6 shadow-sm">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-soft text-xl">
            🏢
          </div>

          <h2 className="mt-5 text-xl font-bold">
            Hire workers through FleJexa
          </h2>

          <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
            Register as an individual employer or as a
            company or organisation looking for workforce services.
          </p>

          <Link
            to="/employer-sign-up"
            className="btn btn-primary mt-6 w-full justify-center"
          >
            Register as employer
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
