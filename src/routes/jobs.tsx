
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BriefcaseBusiness, MapPin, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BRAND, brandPageTitle } from "@/lib/brand";
import { getFeatureRobotsMeta } from "@/lib/feature-seo";

type Vacancy =
  import("@/integrations/supabase/types").Database["public"]["Tables"]["workforce_job_vacancies"]["Row"];

export const Route = createFileRoute("/jobs")({
  head: () => ({
    meta: [
      { title: brandPageTitle("Find Jobs") },
      {
        name: "description",
        content: `Explore published job opportunities and workforce vacancies with ${BRAND.name}.`,
      },
      ...getFeatureRobotsMeta("/jobs"),
    ],
  }),
  component: JobsPage,
});

function formatEmploymentType(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatSalary(vacancy: Vacancy) {
  if (
    vacancy.salary_min === null &&
    vacancy.salary_max === null
  ) {
    return vacancy.salary_frequency === "not_disclosed"
      ? "Salary not disclosed"
      : "Salary information not provided";
  }

  const currency =
    vacancy.salary_currency === "ZAR"
      ? "R"
      : `${vacancy.salary_currency} `;

  const formatAmount = (amount: number) =>
    `${currency}${amount.toLocaleString("en-ZA", {
      maximumFractionDigits: 2,
    })}`;

  let salary = "";

  if (
    vacancy.salary_min !== null &&
    vacancy.salary_max !== null
  ) {
    salary = `${formatAmount(vacancy.salary_min)} – ${formatAmount(vacancy.salary_max)}`;
  } else if (vacancy.salary_min !== null) {
    salary = `From ${formatAmount(vacancy.salary_min)}`;
  } else if (vacancy.salary_max !== null) {
    salary = `Up to ${formatAmount(vacancy.salary_max)}`;
  }

  const frequency =
    vacancy.salary_frequency &&
    vacancy.salary_frequency !== "not_disclosed"
      ? ` / ${vacancy.salary_frequency}`
      : "";

  return `${salary}${frequency}`;
}

function JobsPage() {
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    let active = true;

    async function loadVacancies() {
      setLoading(true);
      setLoadError(false);

      try {
        const { data, error } = await supabase
          .from("workforce_job_vacancies")
          .select("*")
          .eq("status", "published")
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (active) {
          setVacancies(data ?? []);
        }
      } catch (error) {
        console.error("Unable to load published job vacancies:", error);

        if (active) {
          setVacancies([]);
          setLoadError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadVacancies();

    return () => {
      active = false;
    };
  }, []);

  
  useEffect(() => {
    const initialSearch = new URLSearchParams(window.location.search).get("q");

    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, []);
  
  const categories = useMemo(
    () =>
      Array.from(
        new Set(vacancies.map((vacancy) => vacancy.category)),
      ).sort((a, b) => a.localeCompare(b)),
    [vacancies],
  );

  const filteredVacancies = useMemo(() => {
    const term = search.trim().toLowerCase();

    return vacancies.filter((vacancy) => {
      const matchesCategory =
        selectedCategory === "all" ||
        vacancy.category === selectedCategory;

      const searchableText = [
        vacancy.title,
        vacancy.summary,
        vacancy.category,
        vacancy.work_location,
        vacancy.province,
        vacancy.employment_type,
      ]
        .join(" ")
        .toLowerCase();

      return (
        matchesCategory &&
        (!term || searchableText.includes(term))
      );
    });
  }, [vacancies, search, selectedCategory]);

  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-8 px-4 py-8 sm:py-12">
      <section className="rounded-3xl border border-gold/30 bg-card p-6 shadow-sm sm:p-10">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-gold">
            <BriefcaseBusiness className="h-4 w-4" />
            FleJexa Workforce
          </span>

          <h1 className="mt-5 text-3xl font-bold sm:text-5xl">
            Find your next opportunity
          </h1>

          <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">
            Explore job opportunities published through {BRAND.name}.
            Browse available vacancies and discover where your next
            opportunity could begin.
          </p>

          <Link
            to="/job-seeker-sign-up"
            className="btn btn-primary mt-6 inline-flex justify-center"
          >
            Create your worker profile
          </Link>
        </div>
      </section>

      <section aria-label="Search job vacancies" className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search jobs, locations or categories..."
            aria-label="Search jobs"
            className="field w-full pl-12"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="job-category"
            className="text-sm font-medium"
          >
            Category:
          </label>

          <select
            id="job-category"
            value={selectedCategory}
            onChange={(event) =>
              setSelectedCategory(event.target.value)
            }
            className="field min-w-0 flex-1 sm:max-w-xs"
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section aria-label="Published job vacancies" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold sm:text-2xl">
            Available opportunities
          </h2>

          {!loading && !loadError && (
            <span className="text-sm text-muted-foreground">
              {filteredVacancies.length}{" "}
              {filteredVacancies.length === 1
                ? "opportunity"
                : "opportunities"}{" "}
              found
            </span>
          )}
        </div>

        {loading ? (
          <div role="status" className="rounded-2xl border p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Loading published opportunities...
            </p>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/40 p-6"
          >
            <h3 className="font-semibold">
              We couldn't load the job vacancies
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please try again. No customer orders or account
              information has been changed.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-outline mt-4"
            >
              Try again
            </button>
          </div>
        ) : filteredVacancies.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center sm:p-12">
            <BriefcaseBusiness className="mx-auto h-10 w-10 text-muted-foreground" />

            <h3 className="mt-4 text-lg font-semibold">
              {vacancies.length === 0
                ? "No vacancies published yet"
                : "No matching opportunities found"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {vacancies.length === 0
                ? "New opportunities will appear here when FleJexa publishes them."
                : "Try another search term or choose a different category."}
            </p>

            {vacancies.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("all");
                }}
                className="btn btn-outline mt-5"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredVacancies.map((vacancy) => (
              <article
                key={vacancy.id}
                className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition hover:border-gold/50 sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold">
                    {vacancy.category}
                  </span>

                  <span className="rounded-full border px-3 py-1 text-xs">
                    {formatEmploymentType(vacancy.employment_type)}
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-bold">
                  {vacancy.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {vacancy.summary}
                </p>

                <div className="mt-5 space-y-2 text-sm">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>
                      {vacancy.work_location}, {vacancy.province}
                    </span>
                  </p>

                  <p>
                    <span className="font-medium">Workplace:</span>{" "}
                    {formatEmploymentType(vacancy.workplace_type)}
                  </p>

                  <p>
                    <span className="font-medium">Salary:</span>{" "}
                    {formatSalary(vacancy)}
                  </p>

                  {vacancy.application_deadline && (
                    <p>
                      <span className="font-medium">
                        Application deadline:
                      </span>{" "}
                      {new Date(
                        vacancy.application_deadline,
                      ).toLocaleDateString("en-ZA", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  )}
                </div>

                {vacancy.description && (
                  <details className="mt-5 border-t pt-4">
                    <summary className="cursor-pointer text-sm font-semibold text-gold">
                      View job details
                    </summary>

                    <div className="mt-4 space-y-4 text-sm leading-6">
                      <p className="whitespace-pre-line">
                        {vacancy.description}
                      </p>

                      {vacancy.responsibilities && (
                        <div>
                          <h4 className="font-semibold">
                            Responsibilities
                          </h4>
                          <p className="mt-1 whitespace-pre-line text-muted-foreground">
                            {vacancy.responsibilities}
                          </p>
                        </div>
                      )}

                      {vacancy.requirements && (
                        <div>
                          <h4 className="font-semibold">
                            Requirements
                          </h4>
                          <p className="mt-1 whitespace-pre-line text-muted-foreground">
                            {vacancy.requirements}
                          </p>
                        </div>
                      )}
                    </div>
                  </details>
                )}

                <p className="mt-5 border-t pt-4 text-xs leading-5 text-muted-foreground">
                  Applications will be enabled when the FleJexa
                  worker application journey is connected.
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
  }
