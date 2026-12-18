import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ContentCopyright } from "@/components/legal/ContentCopyright";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Section } from "@/components/layout/Section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { posts } from "@/lib/content";
import { LeadMagnet } from "@/components/marketing/LeadMagnet";
import { ScrollDepthCta } from "@/components/marketing/ScrollDepthCta";
import { postOgImages, pageOgImages, SITE_ORIGIN } from "@/lib/og-images";
import { breadcrumbScript } from "@/lib/breadcrumbs";

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }) => {
    const post = posts.find((p) => p.slug === params.slug);
    if (!post) throw notFound();
    return { post };
  },
  head: ({ loaderData, params }) => {
    const post = loaderData?.post;
    const rawTitle = post?.title ?? "Article";
    const suffixed = `${rawTitle} — Dibya Ranjan Mishra`;
    const title = suffixed.length <= 60 ? suffixed : rawTitle.slice(0, 60);
    const summary = post?.summary?.trim() ?? "";
    const desc = (
      summary.length >= 50
        ? summary
        : `${rawTitle} — an in-depth article by Dibya Ranjan Mishra on AI, cloud architecture and enterprise engineering.`
    ).slice(0, 158);
    const url = `${SITE_ORIGIN}/blog/${params.slug}`;
    const image = postOgImages[params.slug] ?? pageOgImages.blog;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post?.title,
            description: post?.summary,
            image,
            datePublished: post?.date,
            dateModified: post?.date,
            author: { "@type": "Person", "@id": "https://www.dibyamishra.co.in/#person", name: "Dibya Ranjan Mishra", url: `${SITE_ORIGIN}/about` },
            publisher: { "@type": "Person", "@id": "https://www.dibyamishra.co.in/#person", name: "Dibya Ranjan Mishra", url: `${SITE_ORIGIN}/about` },
            mainEntityOfPage: { "@type": "WebPage", "@id": url },
            articleSection: post?.category,
            keywords: post?.category,
            url,
          }),
        },
        breadcrumbScript([
          { name: "Blog", path: "/blog" },
          { name: post?.title ?? "Article", path: `/blog/${params.slug}` },
        ]),
      ],
    };
  },

  notFoundComponent: () => (
    <Section>
      <p className="text-muted-foreground">Article not found.</p>
      <Button asChild className="mt-4" variant="outline">
        <Link to="/blog">Back to blog</Link>
      </Button>
    </Section>
  ),
  errorComponent: ({ reset }) => (
    <Section>
      <p>Something went wrong loading this article.</p>
      <Button onClick={reset} className="mt-4">Try again</Button>
    </Section>
  ),
  component: BlogPost,
});

function BlogPost() {
  const { post } = Route.useLoaderData();
  const related = posts.filter((p) => p.slug !== post.slug && p.category === post.category).slice(0, 3);

  const sections = [
    { id: "intro", title: "Introduction" },
    ...(post.sections ?? []).map((sec, i) => ({ id: `section-${i + 1}`, title: sec.heading })),
    ...(post.faqs?.length ? [{ id: "questions", title: "Common questions" }] : []),
    { id: "key-takeaways", title: "Key takeaways" },
    { id: "playbook", title: "Playbook" },
    { id: "related", title: "Related reading" },
  ];

  

  return (
    <article>
      <Section className="pb-6 pt-16 lg:pt-24">
        <Button asChild variant="ghost" size="sm" className="mb-6">
          <Link to="/blog"><ArrowLeft className="mr-1 h-4 w-4" /> Back to blog</Link>
        </Button>
        <Badge variant="secondary" className="mb-4">{post.category}</Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
          {post.title}
        </h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Dibya Ranjan Mishra</span>
          <span>· {post.readingTime}</span>
        </div>
      </Section>

      <Section className="grid gap-10 pt-0 lg:grid-cols-[1fr_220px]">
        <div className="min-w-0 space-y-6">
          <p id="intro" className="text-lg leading-relaxed text-muted-foreground">{post.summary}</p>
          <div className="prose prose-neutral max-w-none dark:prose-invert">
            <p className="text-base leading-relaxed">{post.content}</p>
            {post.sections?.map((sec, i) => (
              <section key={sec.heading} id={`section-${i + 1}`} className="mt-8">
                <h2 className="font-display text-2xl font-semibold text-foreground">{sec.heading}</h2>
                <p className="mt-3 text-base leading-relaxed">{sec.body}</p>
                {sec.points && (
                  <ul className="mt-3 space-y-2">
                    {sec.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-3 text-base">
                        <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-primary" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
            {post.faqs?.length ? (
              <section id="questions" className="mt-8">
                <h2 className="font-display text-2xl font-semibold text-foreground">Common questions</h2>
                <dl className="mt-3 space-y-4">
                  {post.faqs.map((f) => (
                    <div key={f.q}>
                      <dt className="font-semibold text-foreground">{f.q}</dt>
                      <dd className="mt-1 text-base leading-relaxed">{f.a}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
            {post.slug === "model-context-protocol-mcp-servers" && (
              <p className="mt-6 text-base leading-relaxed">
                Planning agent integrations? See{" "}
                <Link to="/enterprise-agentic-ai" className="font-semibold text-primary underline underline-offset-4">enterprise agentic AI advisory</Link>{" "}
                and{" "}
                <Link to="/enterprise-rag" className="font-semibold text-primary underline underline-offset-4">permission-aware enterprise RAG architecture</Link>.
              </p>
            )}
            <p className="text-base leading-relaxed">
              This is a working note — expect iteration as the field and our practice evolve. If you
              have feedback, counterexamples, or want to compare implementation notes, reach out.
            </p>
          </div>

          <ContentCopyright className="border-t border-border pt-4" />

          <div id="key-takeaways" className="card-flashy rounded-2xl glass-strong p-6">
            <h3 className="text-lg font-semibold">Key takeaways</h3>
            <ul className="mt-4 space-y-2.5">
              {post.takeaways.map((t: string) => (
                <li key={t} className="flex items-start gap-3 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>


          <div id="playbook">
          <LeadMagnet
            source={`blog-${post.slug}`}
            eyebrow="Executive playbook"
            title="Take the Enterprise AI Adoption Playbook with you"
            description="The five-stage operating model behind these notes — value framing, platform foundations, governance, delivery and scale."
            includes={[
              "Stage-by-stage adoption model",
              "Readiness checklist",
              "Outcome metrics for steering groups",
            ]}
            downloadHref="/api/download/pdf?doc=enterprise-brief"
          />
          </div>

          <div className="flex flex-wrap gap-3 text-sm">
            <Button asChild variant="outline" size="sm">
              <Link to="/playbook">Read the playbook</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/case-studies">See the case studies</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/advisory">Advisory engagements</Link>
            </Button>
          </div>

          {related.length > 0 && (
            <div id="related">
              <h3 className="text-lg font-semibold">Related posts</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    to="/blog/$slug"
                    params={{ slug: r.slug }}
                    className="card-flashy rounded-2xl glass-strong p-5 transition-all hover:-translate-y-0.5 hover:shadow-glow"
                  >
                    <Badge variant="secondary" className="mb-2">{r.category}</Badge>
                    <div className="font-semibold">{r.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{r.readingTime}</div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="card-flashy sticky top-24 rounded-2xl glass-strong p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</div>
            <ul className="mt-3 space-y-2 text-sm">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-muted-foreground hover:text-foreground">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </Section>
      <ScrollDepthCta />
    </article>
  );
}
