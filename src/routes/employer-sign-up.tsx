import { absoluteUrl } from "@/lib/site";

import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, brandPageTitle } from "@/lib/brand";
import { AuthForm } from "@/components/AuthForm";
import { getFeatureRobotsMeta } from "@/lib/feature-seo";

const canonicalUrl =
  absoluteUrl("/employer-sign-up");

export const Route = createFileRoute("/employer-sign-up")({
  head: () => ({
    meta: [
      { title: brandPageTitle("Employer Registration") },
      {
        name: "description",
        content: `Register as an individual employer or organisation with ${BRAND.name}.`,
      },
      ...getFeatureRobotsMeta("/employer-sign-up"),
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:title",
        content: brandPageTitle("Employer Registration"),
      },
      {
        property: "og:description",
        content:
          "Create an employer profile with FleJexa and prepare to manage your workforce requirements.",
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
      title="Register as an Employer"
      cta="Create Employer Account"
      withName
      registrationType="employer"
      note="Register as an individual employer or as a business or organisation. You can complete additional employer information after registration."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/sign-in" className="font-semibold underline">
            Sign in
          </Link>
        </>
      }
    />
  ),
});
