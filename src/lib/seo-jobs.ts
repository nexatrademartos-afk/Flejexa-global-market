/**
 * FleJexa Workforce — public job data + Google for Jobs structured data.
 *
 * Used by:
 * - /jobs           (job list, server-rendered)
 * - /job/$id        (one indexable page per vacancy)
 * - /sitemap.xml    (every open, published vacancy)
 *
 * Only vacancies with status = "published" are ever returned.
 */

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { BRAND } from "@/lib/brand";
import { absoluteUrl, getSiteUrl } from "@/lib/site";
import type { JsonLdObject } from "@/lib/seo-jsonld";

export type PublicVacancy =
  Database["public"]["Tables"]["workforce_job_vacancies"]["Row"];

export interface SitemapJob {
  id: string;
  updated_at: string;
}

/** Country used for job locations and remote-applicant requirements. */
const JOB_COUNTRY_CODE = "ZA";
const JOB_COUNTRY_NAME = "South Africa";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function normaliseKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function textToHtml(value: string): string {
  return escapeHtml(value.trim()).replace(/\r?\n/g, "<br>");
}

/** Public path for a single vacancy page. */
export function jobPath(id: string): string {
  return `/job/${encodeURIComponent(id)}`;
}

/** Absolute canonical URL for a single vacancy page. */
export function jobUrl(id: string): string {
  return absoluteUrl(jobPath(id));
}

/** A vacancy is open when it has no deadline or the deadline is today or later. */
export function isVacancyOpen(
  vacancy: Pick<PublicVacancy, "application_deadline">,
): boolean {
  if (!vacancy.application_deadline) return true;
  return vacancy.application_deadline.slice(0, 10) >= todayIsoDate();
}

export function formatEmploymentType(value: string): string {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatDeadline(value: string): string {
  return new Date(value).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatSalary(vacancy: PublicVacancy): string {
  if (vacancy.salary_min === null && vacancy.salary_max === null) {
    return vacancy.salary_frequency === "not_disclosed"
      ? "Salary not disclosed"
      : "Salary information not provided";
  }

  const currency =
    vacancy.salary_currency === "ZAR" ? "R" : `${vacancy.salary_currency} `;

  const formatAmount = (amount: number) =>
    `${currency}${amount.toLocaleString("en-ZA", {
      maximumFractionDigits: 2,
    })}`;

  let salary = "";

  if (vacancy.salary_min !== null && vacancy.salary_max !== null) {
    salary = `${formatAmount(vacancy.salary_min)} – ${formatAmount(vacancy.salary_max)}`;
  } else if (vacancy.salary_min !== null) {
    salary = `From ${formatAmount(vacancy.salary_min)}`;
  } else if (vacancy.salary_max !== null) {
    salary = `Up to ${formatAmount(vacancy.salary_max)}`;
  }

  const frequency =
    vacancy.salary_frequency && vacancy.salary_frequency !== "not_disclosed"
      ? ` / ${vacancy.salary_frequency}`
      : "";

  return `${salary}${frequency}`;
}

/** Short meta description (max 160 characters) for a vacancy. */
export function buildJobMetaDescription(vacancy: PublicVacancy): string {
  const base =
    vacancy.summary?.replace(/\s+/g, " ").trim() ||
    `${vacancy.title} vacancy in ${vacancy.work_location}, ${vacancy.province}.`;

  const text = `${base} Apply through ${BRAND.name}.`;
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;
}

/* ------------------------------------------------------------------ */
/* Data access                                                         */
/* ------------------------------------------------------------------ */

/** Every published vacancy, newest first (used by /jobs). */
export async function fetchPublishedJobs(): Promise<PublicVacancy[]> {
  const { data, error } = await supabase
    .from("workforce_job_vacancies")
    .select("*")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/** One published vacancy by id, or null when it doesn't exist / isn't public. */
export async function fetchPublicJobById(
  id: string,
): Promise<PublicVacancy | null> {
  if (!id || !id.trim()) return null;

  const { data, error } = await supabase
    .from("workforce_job_vacancies")
    .select("*")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    // Invalid ids (e.g. not a UUID) are treated as "not found".
    console.error("Unable to load public job vacancy:", error);
    return null;
  }

  return data ?? null;
}

/** Open, published vacancies for the sitemap. */
export async function fetchPublicSitemapJobs(): Promise<SitemapJob[]> {
  const pageSize = 500;
  const jobs: SitemapJob[] = [];
  const today = todayIsoDate();

  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;

    const { data, error } = await supabase
      .from("workforce_job_vacancies")
      .select("id,updated_at")
      .eq("status", "published")
      .or(`application_deadline.is.null,application_deadline.gte.${today}`)
      .order("id", { ascending: true })
      .range(from, to);

    if (error) throw error;

    const page = (data ?? []) as SitemapJob[];
    jobs.push(...page);

    if (page.length < pageSize) break;
  }

  return jobs;
}

/* ------------------------------------------------------------------ */
/* Google for Jobs (schema.org/JobPosting)                             */
/* ------------------------------------------------------------------ */

const EMPLOYMENT_TYPE_MAP: Record<string, string> = {
  full_time: "FULL_TIME",
  fulltime: "FULL_TIME",
  permanent: "FULL_TIME",
  part_time: "PART_TIME",
  parttime: "PART_TIME",
  contract: "CONTRACTOR",
  contractor: "CONTRACTOR",
  freelance: "CONTRACTOR",
  temporary: "TEMPORARY",
  temp: "TEMPORARY",
  fixed_term: "TEMPORARY",
  seasonal: "TEMPORARY",
  internship: "INTERN",
  intern: "INTERN",
  learnership: "INTERN",
  apprenticeship: "INTERN",
  volunteer: "VOLUNTEER",
  per_diem: "PER_DIEM",
  casual: "PER_DIEM",
};

const SALARY_UNIT_MAP: Record<string, string> = {
  hour: "HOUR",
  hourly: "HOUR",
  per_hour: "HOUR",
  day: "DAY",
  daily: "DAY",
  per_day: "DAY",
  week: "WEEK",
  weekly: "WEEK",
  per_week: "WEEK",
  month: "MONTH",
  monthly: "MONTH",
  per_month: "MONTH",
  year: "YEAR",
  yearly: "YEAR",
  annual: "YEAR",
  annually: "YEAR",
  per_year: "YEAR",
  per_annum: "YEAR",
};

function toGoogleEmploymentType(value: string): string {
  return EMPLOYMENT_TYPE_MAP[normaliseKey(value)] ?? "OTHER";
}

function toValidThrough(deadline: string): string {
  // Date-only values run until the end of that day in South Africa (UTC+2).
  return deadline.length === 10 ? `${deadline}T23:59:59+02:00` : deadline;
}

function buildJobDescriptionHtml(vacancy: PublicVacancy): string {
  const parts: string[] = [];

  if (vacancy.description?.trim()) {
    parts.push(`<p>${textToHtml(vacancy.description)}</p>`);
  } else if (vacancy.summary?.trim()) {
    parts.push(`<p>${textToHtml(vacancy.summary)}</p>`);
  }

  if (vacancy.responsibilities?.trim()) {
    parts.push(
      `<h3>Responsibilities</h3><p>${textToHtml(vacancy.responsibilities)}</p>`,
    );
  }

  if (vacancy.requirements?.trim()) {
    parts.push(
      `<h3>Requirements</h3><p>${textToHtml(vacancy.requirements)}</p>`,
    );
  }

  return parts.join("");
}

function buildBaseSalary(vacancy: PublicVacancy): JsonLdObject | null {
  const unitText = SALARY_UNIT_MAP[normaliseKey(vacancy.salary_frequency)];
  const { salary_min: min, salary_max: max } = vacancy;

  if (!unitText || (min === null && max === null)) return null;

  const value: JsonLdObject = { "@type": "QuantitativeValue", unitText };

  if (min !== null && max !== null && min !== max) {
    value["minValue"] = min;
    value["maxValue"] = max;
  } else {
    value["value"] = min ?? max;
  }

  return {
    "@type": "MonetaryAmount",
    currency: vacancy.salary_currency || "ZAR",
    value,
  };
}

/**
 * JobPosting structured data for one vacancy.
 * Returns null for closed vacancies so Google doesn't show expired jobs.
 */
export function buildJobPostingJsonLd(
  vacancy: PublicVacancy,
): JsonLdObject | null {
  if (!isVacancyOpen(vacancy)) return null;

  const siteUrl = getSiteUrl();
  const isRemote = normaliseKey(vacancy.workplace_type) === "remote";
  const baseSalary = buildBaseSalary(vacancy);

  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: vacancy.title,
    description: buildJobDescriptionHtml(vacancy),
    identifier: {
      "@type": "PropertyValue",
      name: BRAND.name,
      value: vacancy.id,
    },
    url: jobUrl(vacancy.id),
    datePosted: vacancy.published_at ?? vacancy.created_at,
    ...(vacancy.application_deadline
      ? { validThrough: toValidThrough(vacancy.application_deadline) }
      : {}),
    employmentType: toGoogleEmploymentType(vacancy.employment_type),
    industry: vacancy.category,
    hiringOrganization: {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: BRAND.name,
      sameAs: siteUrl,
      logo: absoluteUrl(BRAND.logoPath),
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: vacancy.work_location,
        addressRegion: vacancy.province,
        addressCountry: JOB_COUNTRY_CODE,
      },
    },
    ...(isRemote
      ? {
          jobLocationType: "TELECOMMUTE",
          applicantLocationRequirements: {
            "@type": "Country",
            name: JOB_COUNTRY_NAME,
          },
        }
      : {}),
    ...(baseSalary ? { baseSalary } : {}),
    directApply: false,
  };
}
