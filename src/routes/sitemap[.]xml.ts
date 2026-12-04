/**
 * Dynamic sitemap endpoint.
 *
 * Reads public pages from the central feature registry, every eligible
 * product from the live public catalogue, and every open published job.
 */

import { createFileRoute } from "@tanstack/react-router";
import { buildSitemapXml } from "@/lib/seo-sitemap";
import { fetchPublicSitemapProducts } from "@/lib/preview-data";
import { fetchPublicSitemapJobs, type SitemapJob } from "@/lib/seo-jobs";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const products = await fetchPublicSitemapProducts();

          // Jobs are optional: a jobs error must never break the sitemap.
          let jobs: SitemapJob[] = [];
          try {
            jobs = await fetchPublicSitemapJobs();
          } catch (jobsError) {
            console.error("Unable to add jobs to the FleJexa sitemap:", jobsError);
          }

          const xml = buildSitemapXml(products, undefined, jobs);

          return new Response(xml, {
            status: 200,
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control": "public, max-age=900, s-maxage=900",
            },
          });
        } catch (error) {
          console.error(
            "Unable to generate the complete FleJexa sitemap:",
            error,
          );

          return new Response(
            "The sitemap is temporarily unavailable. Please try again later.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-store",
                "Retry-After": "300",
              },
            },
          );
        }
      },
    },
  },
});
