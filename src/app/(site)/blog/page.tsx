import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { BlogListing, pageFrom, pageHref } from "./listing";
import { categoryPath } from "@/lib/blog-text";

const INTRO = "Teaching, prayer and stories to help you grow in God, all through the week.";
const DESCRIPTION =
  "Teaching, prayer and stories from Dominion House: articles to help you grow in God, with news from Fresh Fire Camp Meeting and the Spiritual Growth Bootcamp.";

type Search = { category?: string; page?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const page = pageFrom((await searchParams).page);
  const title = page > 1 ? `Blog, page ${page}` : "Blog: teaching, prayer and stories";
  const image = { url: "/blog/share-image", width: 1200, height: 630, alt: "The Dominion House blog" };
  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: pageHref("/blog", page), types: { "application/rss+xml": "/blog/rss.xml" } },
    openGraph: { type: "website", title: `${title} · Dominion House`, description: DESCRIPTION, url: pageHref("/blog", page), images: [image] },
    twitter: { card: "summary_large_image", title: `${title} · Dominion House`, description: DESCRIPTION, images: [image.url] },
  };
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { category, page } = await searchParams;
  // Old ?category= links move to the category's own page, which search engines index.
  if (category) permanentRedirect(categoryPath(category));
  return <BlogListing heading="Blog" eyebrow="The Dominion House blog" intro={INTRO} basePath="/blog" page={pageFrom(page)} />;
}
