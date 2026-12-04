
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Home,
  Users,
} from "lucide-react";
import { BRAND, brandPageTitle } from "@/lib/brand";
import { getFeatureRobotsMeta } from "@/lib/feature-seo";
import { absoluteUrl } from "@/lib/site";

export const Route = createFileRoute("/hire-workforce")({
  head: () => ({
    meta: [
      { title: brandPageTitle("Hire Workforce") },
      {
        name: "description",
        content:
          `Explore workforce services provided through ${BRAND.name}. Discuss your staffing requirements with our team.`,
      },
      ...getFeatureRobotsMeta("/hire-workforce"),
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: BRAND.name },
      { property: "og:title", content: brandPageTitle("Hire Workforce") },
      {
        property: "og:description",
        content: `Explore workforce services provided through ${BRAND.name}. Discuss your staffing requirements with our team.`,
      },
      { property: "og:url", content: absoluteUrl("/hire-workforce") },
      { property: "og:image", content: absoluteUrl("/og-image.png") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: brandPageTitle("Hire Workforce") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/hire-workforce") }],
  }),
  component: HireWorkforcePage,
});

const serviceAreas = [
  {
    title: "Household and domestic support",
    description:
      "Discuss staffing needs for household assistance and domestic support.",
    icon: Home,
  },
  {
    title: "Cleaning and facilities support",
    description:
      "Explore workforce requirements for cleaning and general facilities support.",
    icon: CheckCircle2,
  },
  {
    title: "Hospitality and event support",
    description:
      "Discuss staffing requirements for hospitality, events and related operations.",
    icon: Users,
  },
  {
    title: "General workforce support",
    description:
      "Tell us about other operational roles your individual or organisation may need.",
    icon: Building2,
  },
];

function HireWorkforcePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
      <section className="rounded-3xl border border-gold/30 bg-card p-6 shadow-sm sm:p-10 lg:p-14">
        <div className="max-w-3xl">
          <span className="inline-flex rounded-full border border-gold/30 px-3 py-1 text-xs font-semibold text-gold">
            FleJexa Workforce Services
          </span>

          <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">
            Hire through FleJexa. We manage the workforce.
          </h1>

          <p className="mt-5 text-base leading-8 text-muted-foreground sm:text-lg">
            Whether you are an individual or a business, FleJexa helps you
            explore workforce solutions for your needs. Tell us what kind of
            support you require and let us discuss how our managed workforce
            services may help.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/employer-sign-up"
              className="btn btn-primary justify-center"
            >
              Discuss your workforce needs
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>

            <Link
              to="/"
              className="btn btn-outline justify-center"
            >
              Back to FleJexa
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-14">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Workforce support for different needs
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            Explore examples of the workforce requirements you can discuss
            with FleJexa. The actual roles, availability and service scope
            are confirmed after we understand your requirements.
          </p>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          {serviceAreas.map(({ title, description, icon: Icon }) => (
            <article
              key={title}
              className="surface rounded-2xl border p-6"
            >
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-soft text-gold">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-14 rounded-3xl border p-6 sm:p-10">
        <h2 className="text-2xl font-bold">
          How working with FleJexa works
        </h2>

        <div className="mt-7 grid gap-6 sm:grid-cols-3">
          <div>
            <ClipboardList className="h-7 w-7 text-gold" />
            <h3 className="mt-3 font-bold">1. Share your requirements</h3>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              Tell us the type of work, number of workers, location and
              schedule you have in mind.
            </p>
          </div>

          <div>
            <Users className="h-7 w-7 text-gold" />
            <h3 className="mt-3 font-bold">2. FleJexa reviews your needs</h3>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              We assess the requirements, service scope and workforce
              availability before confirming a suitable arrangement.
            </p>
          </div>

          <div>
            <CheckCircle2 className="h-7 w-7 text-gold" />
            <h3 className="mt-3 font-bold">3. Agree on the arrangement</h3>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              We discuss the terms, responsibilities and next steps before
              any workforce placement begins.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-14 rounded-3xl bg-secondary/40 p-6 text-center sm:p-10">
        <h2 className="text-2xl font-bold">
          Ready to discuss your workforce needs?
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
          Create an individual or organisation employer profile when you
          are ready to take the next step. You can explore this page without
          registering.
        </p>
        <Link
          to="/employer-sign-up"
          className="btn btn-primary mt-6 justify-center"
        >
          Continue as an employer
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </section>
    </div>
  );
                }
      
