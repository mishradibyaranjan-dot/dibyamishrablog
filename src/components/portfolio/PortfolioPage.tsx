import { shareImageMeta } from "@/lib/og-images";
import { ResumeDownloadLink } from "@/components/portfolio/ResumeDownloadLink";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Section } from "@/components/layout/Section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const NAV = [
  { to: "/about", label: "Executive Profile" },
  { to: "/experience", label: "Experience" },
  { to: "/leadership", label: "Leadership" },
  { to: "/achievements", label: "Achievements" },
  { to: "/certifications", label: "Certifications" },
] as const;

export function PortfolioPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children: ReactNode }) {
  return (
    <>
      <Section className="portfolio-heading pb-6 pt-16 lg:pt-24">
        <Badge variant="secondary" className="mb-4">{eyebrow}</Badge>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{intro}</p>
        <nav aria-label="Portfolio sections" className="mt-8 flex flex-wrap gap-2">
          {NAV.map((n) => (
            <Button asChild variant="outline" key={n.to}><Link to={n.to} activeProps={{ className: "bg-primary text-primary-foreground border-primary", 'aria-current':'page' }}>{n.label}</Link></Button>
          ))}
        </nav>
      </Section>
      <Section className="portfolio-content pt-4">{children}</Section>
      <Section className="pt-0">
        <div className="flex flex-wrap gap-3 rounded-2xl border border-border bg-card p-6">
          <Button asChild><ResumeDownloadLink location="portfolio_footer">Download Resume</ResumeDownloadLink></Button>
          <Button asChild variant="outline"><Link to="/blog">Leadership Insights</Link></Button>
          <Button asChild variant="outline"><Link to="/contact">Contact Me</Link></Button>
        </div>
      </Section>
    </>
  );
}

export function pageHead(path: string, title: string, description: string) {
  const url = `https://www.dibyamishra.co.in${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:type", content: "profile" },
      ...shareImageMeta(),
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
