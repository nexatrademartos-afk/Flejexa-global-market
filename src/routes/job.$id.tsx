/**
 * Public, indexable page for one job vacancy.
 *
 * URL: /job/<vacancy id>
 * Server-rendered with JobPosting structured data so the vacancy
 * can appear in Google Search and Google for Jobs.
 */

import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  MapPin,
  Wallet,
} from "lucide-react";
import { BRAND, brandPageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site";
import {
  buildJobMetaDescription,
  buildJobPostingJsonLd,
  fetchPublicJobById,
  formatDeadline,
  formatEmploymentType,
  formatSalary,
  isVacancyOpen,
  jobUrl,
} from "@/lib/seo-jobs";

export const Route = createFileRoute("/job/$id")({
  loader: async ({ params }) => {
    const vacancy = await fetchPublicJobById(params.id);

    if (!vacancy) {
      throw notFound();
    }

    return { vacancy };
  },

  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: brandPageTitle("Job not found") },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    }

    const { vacancy } = loaderData;
    const open = isVacancyOpen(vacancy);
    const title = brandPageTitle(
      `${vacancy.title} – ${vacancy.work_location}, ${vacancy.province}`,
    );
    const description = buildJobMetaDescription(vacancy);
    const canonicalUrl = jobUrl(vacancy.id);
    const imageUrl = absoluteUrl("/og-image.png");
    const jobPosting = buildJobPostingJsonLd(vacancy);

    return {
      meta: [
        { title },
        { name: "description", content: description },
        {
          name: "robots",
          // Closed vacancies drop out of Google instead of showing as expired.
          content: open ? "index, follow" : "noindex, follow",
        },
        ...(jobPosting ? [{ "script:ld+json": jobPosting }] : []),
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: BRAND.name },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: canonicalUrl },
        { property: "og:image", content: imageUrl },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: imageUrl },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },

  notFoundComponent: JobNotFound,
  component: JobDetailPage,
});

function JobNotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Job not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This vacancy may have been filled or is no longer published.
      </p>
      <Link to="/jobs" className="btn btn-primary mt-6 inline-flex">
        Browse all jobs
      </Link>
    </main>
  );
}

function JobDetailPage() {
  const { vacancy } = Route.useLoaderData();
  const open = isVacancyOpen(vacancy);

  return (
    <main className="mx-auto min-h-screen max-w-4xl space-y-6 px-4 py-8 sm:py-12">
      <nav aria-label="Breadcrumb">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-gold"
        >
          <ChevronLeft className="h-4 w-4" />
          All jobs
        </Link>
      </nav>

      <article className="rounded-3xl border border-gold/30 bg-card p-6 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold">
            {vacancy.category}
          </span>
          <span className="rounded-full border px-3 py-1 text-xs">
            {formatEmploymentType(vacancy.employment_type)}
          </span>
          <span className="rounded-full border px-3 py-1 text-xs">
            {formatEmploymentType(vacancy.workplace_type)}
          </span>
          {!open && (
            <span className="rounded-full border border-red-500/40 px-3 py-1 text-xs text-red-500">
              Applications closed
            </span>
          )}
        </div>

        <h1 className="mt-5 text-3xl font-bold sm:text-4xl">
          {vacancy.title}
        </h1>

        <p className="mt-4 text-base leading-7 text-muted-foreground">
          {vacancy.summary}
        </p>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <div>
              <dt className="font-medium">Location</dt>
              <dd className="text-muted-foreground">
                {vacancy.work_location}, {vacancy.province}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <div>
              <dt className="font-medium">Salary</dt>
              <dd className="text-muted-foreground">
                {formatSalary(vacancy)}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <BriefcaseBusiness className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <div>
              <dt className="font-medium">Employment type</dt>
              <dd className="text-muted-foreground">
                {formatEmploymentType(vacancy.employment_type)}
              </dd>
            </div>
          </div>

          {vacancy.application_deadline && (
            <div className="flex items-start gap-2">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <div>
                <dt className="font-medium">Application deadline</dt>
                <dd className="text-muted-foreground">
                  {formatDeadline(vacancy.application_deadline)}
                </dd>
              </div>
            </div>
          )}
        </dl>

        <div className="mt-8 space-y-6 border-t pt-6 text-sm leading-7">
          {vacancy.description && (
            <section>
              <h2 className="text-lg font-semibold">About the role</h2>
              <p className="mt-2 whitespace-pre-line">
                {vacancy.description}
              </p>
            </section>
          )}

          {vacancy.responsibilities && (
            <section>
              <h2 className="text-lg font-semibold">Responsibilities</h2>
              <p className="mt-2 whitespace-pre-line text-muted-foreground">
                {vacancy.responsibilities}
              </p>
            </section>
          )}

          {vacancy.requirements && (
            <section>
              <h2 className="text-lg font-semibold">Requirements</h2>
              <p className="mt-2 whitespace-pre-line text-muted-foreground">
                {vacancy.requirements}
              </p>
            </section>
          )}
        </div>

        {open && (
          <div className="mt-8 rounded-2xl border border-gold/30 p-5">
            <h2 className="font-semibold">Interested in this job?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your free {BRAND.shortName} worker profile to apply for
              this and other opportunities.
            </p>
            <Link
              to="/job-seeker-sign-up"
              className="btn btn-primary mt-4 inline-flex"
            >
              Apply with a worker profile
            </Link>
          </div>
        )}
      </article>
    </main>
  );
}
