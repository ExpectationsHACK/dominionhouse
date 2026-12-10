import type { MetadataRoute } from "next";
import { liveCategories, livePostWhere } from "@/lib/blog";
import { categoryPath } from "@/lib/blog-text";
import { db } from "@/lib/db";

/** The live address, https://dominionhouse.org (APP_URL), without a trailing slash. */
const SITE = (process.env.APP_URL ?? "https://dominionhouse.org").replace(/\/$/, "");

/**
 * The public pages, for search engines (served at /sitemap.xml). Private and
 * one-off pages (Admin desk, camp profile, payment and thank-you pages,
 * ticket links) are left out; robots.ts asks crawlers to skip them too.
 * Add a page here when a new public page goes live.
 */
const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/camp", priority: 0.9, changeFrequency: "weekly" },
  { path: "/camp/register", priority: 0.8, changeFrequency: "monthly" },
  { path: "/spiritual-growth-bootcamp", priority: 0.8, changeFrequency: "weekly" },
  { path: "/events", priority: 0.7, changeFrequency: "weekly" },
  { path: "/blog", priority: 0.7, changeFrequency: "weekly" },
  { path: "/give", priority: 0.7, changeFrequency: "monthly" },
  { path: "/about", priority: 0.6, changeFrequency: "monthly" },
  { path: "/vision", priority: 0.6, changeFrequency: "monthly" },
  { path: "/locations", priority: 0.6, changeFrequency: "monthly" },
];

/** Re-read hourly; publishing an article also refreshes it (admin blog actions). */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const pages = PAGES.map((page) => ({
    url: `${SITE}${page.path === "/" ? "" : page.path}`,
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
  // Every published article (with its cover, for Google Images) and every category page.
  const [posts, categories] = await Promise.all([
    db.blogPost
      .findMany({
        where: livePostWhere(),
        select: { slug: true, updatedAt: true, coverImageUrl: true },
        orderBy: { publishedAt: "desc" },
      })
      .catch(() => []),
    liveCategories().catch(() => []),
  ]);
  const newest = posts.reduce<Date | undefined>((latest, post) => (!latest || post.updatedAt > latest ? post.updatedAt : latest), undefined);
  return [
    ...pages.map((page) => (page.url.endsWith("/blog") && newest ? { ...page, lastModified: newest } : page)),
    ...categories.map((category) => ({
      url: `${SITE}${categoryPath(category.name)}`,
      lastModified: newest ?? lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    ...posts.map((post) => ({
      url: `${SITE}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
      images: post.coverImageUrl ? [new URL(post.coverImageUrl, SITE).toString()] : undefined,
    })),
  ];
}
