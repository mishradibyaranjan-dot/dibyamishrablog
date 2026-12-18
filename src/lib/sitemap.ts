// Shared sitemap builders. /sitemap.xml is an index of four section sitemaps so
// portfolio pages are never buried under job listings. Dynamic rows are read with
// public credentials only, so the database policies decide what is listed.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { posts, caseStudies } from "@/lib/content";

export const SITEMAP_BASE_URL = "https://www.dibyamishra.co.in";

export const SITEMAP_SECTIONS = ["profile", "projects", "insights", "jobs"] as const;
export type SitemapSection = (typeof SITEMAP_SECTIONS)[number];

export interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "hourly" | "daily" | "weekly" | "monthly" | "yearly";
  priority?: string;
}

const staticEntries: Record<SitemapSection, SitemapEntry[]> = {
  profile: [
    { path: "/", changefreq: "weekly", priority: "1.0" },
    { path: "/about", changefreq: "monthly", priority: "0.9" },
    { path: "/experience", changefreq: "monthly", priority: "0.9" },
    { path: "/leadership", changefreq: "monthly", priority: "0.8" },
    { path: "/achievements", changefreq: "monthly", priority: "0.8" },
    { path: "/certifications", changefreq: "monthly", priority: "0.7" },
    { path: "/expertise", changefreq: "monthly", priority: "0.9" },
    { path: "/advisory", changefreq: "monthly", priority: "0.9" },
    { path: "/ai-transformation", changefreq: "monthly", priority: "0.8" },
    { path: "/enterprise-agentic-ai", changefreq: "monthly", priority: "0.8" },
    { path: "/enterprise-rag", changefreq: "monthly", priority: "0.8" },
    { path: "/cloud-modernization", changefreq: "monthly", priority: "0.8" },
    { path: "/engineering-transformation", changefreq: "monthly", priority: "0.8" },
    { path: "/gcc-technology-strategy", changefreq: "monthly", priority: "0.8" },
    { path: "/multi-tenant-saas", changefreq: "monthly", priority: "0.8" },
    { path: "/supply-chain-ai", changefreq: "monthly", priority: "0.8" },
    { path: "/contact", changefreq: "monthly", priority: "0.7" },
    { path: "/guide", changefreq: "monthly", priority: "0.6" },
    { path: "/trust", changefreq: "monthly", priority: "0.5" },
    { path: "/privacy", changefreq: "yearly", priority: "0.4" },
    { path: "/copyright", changefreq: "yearly", priority: "0.4" },
    { path: "/terms", changefreq: "yearly", priority: "0.4" },
  ],
  projects: [
    { path: "/projects", changefreq: "monthly", priority: "0.8" },
    { path: "/case-studies", changefreq: "monthly", priority: "0.7" },
  ],
  insights: [
    // /blog is the same page as /research and points its canonical there, so only /research is listed.
    { path: "/research", changefreq: "weekly", priority: "0.8" },
    { path: "/newsletter", changefreq: "weekly", priority: "0.8" },
    { path: "/learn", changefreq: "weekly", priority: "0.8" },
    { path: "/playbook", changefreq: "monthly", priority: "0.8" },
    { path: "/white-paper/agentic-ai-enterprise-automation", changefreq: "monthly", priority: "0.8" },
  ],
  jobs: [
    { path: "/jobs", changefreq: "hourly", priority: "0.7" },
    { path: "/jobs/remote", changefreq: "hourly", priority: "0.5" },
    { path: "/jobs/sources", changefreq: "daily", priority: "0.3" },
    { path: "/jobs/about-verification", changefreq: "monthly", priority: "0.4" },
  ],
};

function publicDb() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("authorization") === `Bearer ${key}`) h.delete("authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

const day = (value: string | null | undefined) => (value ? new Date(value).toISOString().slice(0, 10) : undefined);
const withLastmod = (entry: SitemapEntry, lastmod: string | undefined): SitemapEntry => (lastmod ? { ...entry, lastmod } : entry);

/** Entries for one section. Throws when a database read fails so callers never serve partial XML. */
export async function sectionEntries(section: SitemapSection): Promise<SitemapEntry[]> {
  const entries = [...staticEntries[section]];
  if (section === "projects") {
    for (const cs of caseStudies) entries.push({ path: `/case-study/${cs.slug}`, changefreq: "monthly", priority: "0.7" });
  }
  if (section === "insights") {
    for (const post of posts) {
      entries.push({ path: `/blog/${post.slug}`, lastmod: post.date, changefreq: "monthly", priority: post.featured ? "0.8" : "0.6" });
    }
    const db = publicDb();
    for (let page = 0; ; page++) {
      const { data, error } = await db
        .from("newsletter_issues")
        .select("slug, published_at, updated_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .order("slug")
        .range(page * 500, page * 500 + 499);
      if (error) throw error;
      for (const issue of data ?? []) {
        entries.push(withLastmod({ path: `/newsletter/${issue.slug}`, changefreq: "monthly", priority: "0.7" }, day(issue.updated_at ?? issue.published_at)));
      }
      if ((data?.length ?? 0) < 500) break;
    }
  }
  if (section === "jobs") {
    // The public jobs policy returns only verified, open, primary (de-duplicated) jobs posted
    // within the visibility window with a recently checked application link, so expired,
    // closed and duplicate postings never appear here. lastmod is the employer's posting
    // time: the row's updated_at changes on every refresh and says nothing about the page.
    const db = publicDb();
    const seen = new Set<string>();
    for (let page = 0; ; page++) {
      const { data, error } = await db.from("jobs").select("slug,original_posted_at").order("slug").range(page * 500, page * 500 + 499);
      if (error) throw error;
      for (const job of data ?? []) {
        if (seen.has(job.slug)) continue;
        seen.add(job.slug);
        entries.push(withLastmod({ path: `/jobs/${job.slug}`, changefreq: "daily", priority: "0.5" }, day(job.original_posted_at)));
      }
      if ((data?.length ?? 0) < 500) break;
    }
  }
  return entries;
}

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderUrlset(entries: SitemapEntry[]): string {
  const urls = entries.map((e) =>
    [
      "  <url>",
      `    <loc>${SITEMAP_BASE_URL}${esc(e.path)}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      "  </url>",
    ].filter(Boolean).join("\n"),
  );
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, "</urlset>"].join("\n");
}

export function renderSitemapIndex(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...SITEMAP_SECTIONS.map((s) => `  <sitemap><loc>${SITEMAP_BASE_URL}/sitemap-${s}.xml</loc></sitemap>`),
    "</sitemapindex>",
  ].join("\n");
}

const xmlHeaders = { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" };

export async function sectionResponse(section: SitemapSection): Promise<Response> {
  try {
    return new Response(renderUrlset(await sectionEntries(section)), { headers: xmlHeaders });
  } catch (err) {
    console.error(`Failed to load ${section} sitemap content`, err);
    return new Response("Sitemap temporarily unavailable", { status: 503, headers: { "Retry-After": "300" } });
  }
}

export const indexResponse = () => new Response(renderSitemapIndex(), { headers: xmlHeaders });
