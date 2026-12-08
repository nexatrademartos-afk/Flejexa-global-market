import { describe, expect, it } from "vitest";
import { buildSitemapXml } from "@/lib/seo-sitemap";

describe("FleJexa sitemap", () => {
  it("does not stamp today's date on static pages", () => {
    const xml = buildSitemapXml([], undefined, []);
    const homeBlock = xml
      .split("<url>")
      .find((block) => block.includes("<loc>") && block.match(/<loc>[^<]*\/<\/loc>/));
    expect(homeBlock).toBeDefined();
    expect(homeBlock).not.toContain("<lastmod>");
  });

  it("lists each product and job once with its own lastmod", () => {
    const xml = buildSitemapXml(
      [
        { id: "p1", updated_at: "2026-11-01T10:00:00Z" },
        { id: "p1", updated_at: "2026-11-01T10:00:00Z" },
      ],
      undefined,
      [{ id: "j1", updated_at: "2026-11-02T10:00:00Z" }],
    );
    expect(xml.match(/\/product\/p1</g)).toHaveLength(1);
    expect(xml).toContain("<lastmod>2026-11-01</lastmod>");
    expect(xml).toContain("/job/j1</loc>");
    expect(xml).toContain("<lastmod>2026-11-02</lastmod>");
  });

  it("never lists private or noindex routes", () => {
    const xml = buildSitemapXml();
    for (const path of [
      "/sign-in",
      "/sign-up",
      "/account",
      "/cart",
      "/admin",
      "/support",
      "/policies",
    ]) {
      expect(xml).not.toContain(`${path}</loc>`);
    }
  });
});
