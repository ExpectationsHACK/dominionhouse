import { livePostWhere } from "@/lib/blog";
import { db } from "@/lib/db";

const SITE = (process.env.APP_URL ?? "https://dominionhouse.org").replace(/\/$/, "");

export const revalidate = 600;

const xml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** /blog/rss.xml: the newest 30 articles, for feed readers and podcast-style apps. */
export async function GET() {
  const posts = await db.blogPost.findMany({
    where: livePostWhere(),
    orderBy: { publishedAt: "desc" },
    take: 30,
    select: { slug: true, title: true, excerpt: true, seoDescription: true, category: true, authorName: true, publishedAt: true },
  });

  const items = posts
    .map((post) => {
      const link = `${SITE}/blog/${post.slug}`;
      return `    <item>
      <title>${xml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${xml(post.seoDescription || post.excerpt)}</description>
      <dc:creator>${xml(post.authorName)}</dc:creator>${post.category ? `\n      <category>${xml(post.category)}</category>` : ""}
      <pubDate>${(post.publishedAt ?? new Date()).toUTCString()}</pubDate>
    </item>`;
    })
    .join("\n");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Dominion House blog</title>
    <link>${SITE}/blog</link>
    <description>Teaching, prayer and stories from Dominion House.</description>
    <language>en</language>
    <atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
