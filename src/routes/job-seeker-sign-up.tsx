import { absoluteUrl } from "@/lib/site";

import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, brandPageTitle } from "@/lib/brand";
import { AuthForm } from "@/components/AuthForm";
import { getFeatureRobotsMeta } from "@/lib/feature-seo";

const canonicalUrl =
  absoluteUrl("/job-seeker-sign-up");

export const Route = createFileRoute("/job-seeker-sign-up")({
  head: () => ({
    meta: [
      { title: brandPageTitle("Job Seeker Registration") },
      {
        name: "description",
        content: `Create a job seeker profile with ${BRAND.name} and apply for available opportunities.`,
      },
      ...getFeatureRobotsMeta("/job-seeker-sign-up"),
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:title",
        content: brandPageTitle("Job Seeker Registration"),
      },
      {
        property: "og:description",
        content:
          "Create your FleJexa job seeker profile and prepare to apply for available work opportunities.",
      },
      {
        property: "og:site_name",
        content: BRAND.name,
      },
      {
        property: "og:url",
        content: canonicalUrl,
      },
    ],
    links: [{ rel: "canonical", href: canonicalUrl }],
  }),

  component: () => (
    <AuthForm
      title="Register as a Job Seeker"
      cta="Create Job Seeker Account"
      withName
      registrationType="job_seeker"
      note="Create your job seeker profile to apply for available opportunities. You do not need a customer marketplace account to apply for jobs."
      footer={
        <>
          Already have an account?{" "}
                    <Link
            to="/job-seeker-sign-in"
            className="font-semibold underline"
          >
            Sign in
          </Link>
        </>
      }
    />
  ),
});
  
