import Link from "next/link";
import { PostCard } from "./post-card";
import { SubscribeForm } from "./reader";
import { SITE_URL } from "./article-view";
import { HillContours } from "@/components/site/hill-contours";
import { Reveal } from "@/components/site/reveal";
import { ButtonLink, Eyebrow } from "@/components/ui";
import { BLOG_PAGE_SIZE, POST_CARD_SELECT, liveCategories, livePostWhere } from "@/lib/blog";
import { categoryPath } from "@/lib/blog-text";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

/** "?page=2" → 2; anything else → 1. */
export const pageFrom = (page?: string) => Math.max(1, Math.floor(Number(page)) || 1);

export const pageHref = (basePath: string, page: number) => (page > 1 ? `${basePath}?page=${page}` : basePath);

/**
 * The article listing behind /blog and /blog/category/{slug}: the featured
 * article (first page of /blog only), the grid, numbered pages, the category
 * bar and the page's structured data.
 */
export async function BlogListing({
  heading,
  intro,
  eyebrow,
  category,
  basePath,
  page,
}: {
  heading: string;
  intro: string;
  eyebrow: string;
  category?: string;
  basePath: string;
  page: number;
}) {
  const where = { ...livePostWhere(), ...(category ? { category } : {}) };
  const showFeatured = !category && page === 1;

  const [featured, categories] = await Promise.all([
    showFeatured
      ? db.blogPost.findFirst({ where: livePostWhere(), orderBy: [{ featured: "desc" }, { publishedAt: "desc" }], select: POST_CARD_SELECT })
      : null,
    liveCategories(),
  ]);

  const listWhere = featured ? { ...where, id: { not: featured.id } } : where;
  const [posts, total] = await Promise.all([
    db.blogPost.findMany({
      where: listWhere,
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * BLOG_PAGE_SIZE,
      take: BLOG_PAGE_SIZE,
      select: POST_CARD_SELECT,
    }),
    db.blogPost.count({ where: listWhere }),
  ]);
  const pages = Math.max(1, Math.ceil(total / BLOG_PAGE_SIZE));
  const shown = [...(featured ? [featured] : []), ...posts];
  const empty = shown.length === 0;

  const url = `${SITE_URL}${pageHref(basePath, page)}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": category ? "CollectionPage" : "Blog",
      "@id": url,
      url,
      name: category ? `${category} · Dominion House blog` : "Dominion House blog",
      description: intro,
      inLanguage: "en",
      publisher: { "@type": "Organization", name: "Dominion House", url: SITE_URL },
      [category ? "hasPart" : "blogPost"]: shown.map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        url: `${SITE_URL}/blog/${post.slug}`,
        datePublished: post.publishedAt?.toISOString(),
        image: post.coverImageUrl ? new URL(post.coverImageUrl, SITE_URL).toString() : `${SITE_URL}/blog/${post.slug}/share-image`,
        author: { "@type": "Person", name: post.authorName },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        ...(category ? [{ "@type": "ListItem", position: 3, name: category, item: `${SITE_URL}${basePath}` }] : []),
      ],
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative overflow-hidden border-b border-ink/12 bg-ink text-white">
        <HillContours className="absolute inset-x-0 bottom-0 h-full w-full text-brass" lines={16} />
        <div className="relative mx-auto max-w-[1400px] px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20">
          {category ? (
            <nav aria-label="Breadcrumb" className="rise-in eyebrow text-white/55">
              <Link href="/blog" className="hover:text-white">
                Blog
              </Link>
              <span aria-hidden="true"> / </span>
              <span className="text-brass">{category}</span>
            </nav>
          ) : (
            <Eyebrow className="rise-in text-brass">{eyebrow}</Eyebrow>
          )}
          <h1 className="display rise-in mt-5 text-[clamp(2.5rem,9vw,7.5rem)]" style={{ animationDelay: "120ms" }}>
            {heading}
          </h1>
          <p className="rise-in mt-8 max-w-2xl text-lg leading-relaxed text-white/70" style={{ animationDelay: "240ms" }}>
            {intro}
          </p>
          {page > 1 ? <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-white/55">Page {page} of {pages}</p> : null}
          <div className="rise-in mt-10 max-w-xl" style={{ animationDelay: "320ms" }}>
            <p className="mb-3 text-sm font-medium text-white/80">Get every new article in your inbox. Free, and you can leave any time.</p>
            <SubscribeForm source={basePath} dark />
          </div>
        </div>
      </section>

      {categories.length > 0 ? (
        <nav aria-label="Blog categories" className="border-b border-ink/12 bg-paper">
          <ul className="mx-auto flex max-w-[1400px] gap-2 overflow-x-auto px-5 py-4 sm:px-8">
            <li>
              <CategoryLink href="/blog" active={!category}>
                All
              </CategoryLink>
            </li>
            {categories.map((item) => (
              <li key={item.name}>
                <CategoryLink href={categoryPath(item.name)} active={category === item.name}>
                  {item.name} <span className="text-ink-45">{item.count}</span>
                </CategoryLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <section className="border-b border-ink/12 bg-bone">
        <div className="mx-auto max-w-[1400px] px-5 py-16 sm:px-8 sm:py-24">
          {empty ? (
            <Reveal className="mx-auto max-w-xl py-10 text-center">
              <Eyebrow>Coming soon</Eyebrow>
              <h2 className="display mt-4 text-[clamp(2rem,5vw,3.5rem)]">The first articles are on their way</h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-70">While you wait, join us at a gathering this week or get ready for Fresh Fire.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/events" variant="brass">
                  What&apos;s on
                </ButtonLink>
                <ButtonLink href="/camp" variant="outline">
                  Fresh Fire 27
                </ButtonLink>
              </div>
            </Reveal>
          ) : (
            <>
              {featured ? (
                <Reveal className="mb-10">
                  <PostCard post={featured} large headingLevel="h2" />
                </Reveal>
              ) : null}
              {posts.length > 0 ? (
                <Reveal as="div" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {posts.map((post) => (
                    <PostCard key={post.slug} post={post} headingLevel={featured ? "h3" : "h2"} />
                  ))}
                </Reveal>
              ) : null}
              {pages > 1 ? (
                <nav aria-label="Pages" className="mt-12 flex flex-wrap items-center justify-center gap-2 border-t border-ink/12 pt-6">
                  {page > 1 ? <PageLink href={pageHref(basePath, page - 1)} rel="prev">← Newer</PageLink> : null}
                  {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                    <PageLink key={n} href={pageHref(basePath, n)} current={n === page}>
                      {n}
                    </PageLink>
                  ))}
                  {page < pages ? <PageLink href={pageHref(basePath, page + 1)} rel="next">Older →</PageLink> : null}
                </nav>
              ) : null}
            </>
          )}
        </div>
      </section>
    </>
  );
}

function CategoryLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex whitespace-nowrap border px-4 py-2 text-sm font-medium transition-colors",
        active ? "border-brass bg-brass text-white [&_span]:text-white/70" : "border-ink/15 text-ink hover:border-brass hover:text-brass",
      )}
    >
      {children}
    </Link>
  );
}

function PageLink({ href, current, rel, children }: { href: string; current?: boolean; rel?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      rel={rel}
      aria-current={current ? "page" : undefined}
      className={cn(
        "min-w-10 border px-3 py-2 text-center text-sm font-medium",
        current ? "border-brass bg-brass text-white" : "border-ink/15 bg-paper text-ink hover:border-brass hover:text-brass",
      )}
    >
      {children}
    </Link>
  );
}
