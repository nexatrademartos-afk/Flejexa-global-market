import { absoluteUrl } from "@/lib/site";

import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, brandPageTitle } from "@/lib/brand";
import { AuthForm } from "@/components/AuthForm";
import { getFeatureRobotsMeta } from "@/lib/feature-seo";

const canonicalUrl =
  absoluteUrl("/job-seeker-sign-in");

export const Route = createFileRoute("/job-seeker-sign-in")({
  head: () => ({
    meta: [
      { title: brandPageTitle("Job Seeker Sign In") },
      {
        name: "description",
        content: `Sign in to your existing ${BRAND.name} identity to continue your job seeker journey.`,
      },
      ...getFeatureRobotsMeta("/job-seeker-sign-in"),
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:title",
        content: brandPageTitle("Job Seeker Sign In"),
      },
      {
        property: "og:description",
        content:
          "Access your FleJexa identity and continue your workforce journey.",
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
      title="Sign in to your Workforce Account"
      cta="Continue to Workforce"
       signInDestination="/worker-role-setup"
      note="Use your existing FleJexa account. Your identity and FJX ID remain the same."
      footer={
        <>
          Don't have a job seeker account yet?{" "}
          <Link
            to="/job-seeker-sign-up"
            className="font-semibold underline"
          >
            Register as a Job Seeker
          </Link>
        </>
      }
    />
  ),
});
    
