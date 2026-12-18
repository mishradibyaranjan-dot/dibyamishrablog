import { describe, expect, it } from "vitest";
import { renderSitemapIndex, renderUrlset, sectionEntries, SITEMAP_BASE_URL } from "@/lib/sitemap";

describe("sitemap sections", () => {
  it("indexes the four section sitemaps on the public domain", () => {
    const xml = renderSitemapIndex();
    for (const s of ["profile", "projects", "insights", "jobs"]) expect(xml).toContain(`<loc>${SITEMAP_BASE_URL}/sitemap-${s}.xml</loc>`);
    expect(xml.match(/<sitemap>/g)).toHaveLength(4);
  });

  it("keeps job pages out of the portfolio sitemaps", async () => {
    const profile = await sectionEntries("profile");
    const projects = await sectionEntries("projects");
    expect(profile[0]?.path).toBe("/");
    expect([...profile, ...projects].some((e) => e.path.startsWith("/jobs"))).toBe(false);
    expect(projects.some((e) => e.path.startsWith("/case-study/"))).toBe(true);
  });

  it("omits lastmod when no page-specific date is known and escapes paths", () => {
    const xml = renderUrlset([{ path: "/a&b" }, { path: "/c", lastmod: "2026-11-18" }]);
    expect(xml).toContain("<loc>https://www.dibyamishra.co.in/a&amp;b</loc>");
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });
});
