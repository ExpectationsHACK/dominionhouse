import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogListing, pageFrom, pageHref } from "../../listing";
import { categoryBySlug } from "@/lib/blog";
import { categoryPath } from "@/lib/blog-text";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<{ page?: string }> };

const describe = (name: string, count: number) =>
  `${count} ${count === 1 ? "article" : "articles"} on ${name} from Dominion House: teaching, prayer and stories to help you grow in God.`;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ category }, { page }] = await Promise.all([params, searchParams]);
  const found = await categoryBySlug(category);
  if (!found) return { title: "Category not found", robots: { index: false } };
  const n = pageFrom(page);
  const path = categoryPath(found.name);
  const title = n > 1 ? `${found.name}, page ${n} · Blog` : `${found.name} · Blog`;
  const description = describe(found.name, found.count);
  const image = { url: `${path}/share-image`, width: 1200, height: 630, alt: `${found.name} on the Dominion House blog` };
  return {
    title,
    description,
    alternates: { canonical: pageHref(path, n), types: { "application/rss+xml": "/blog/rss.xml" } },
    openGraph: { type: "website", title: `${title} · Dominion House`, description, url: pageHref(path, n), images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ category }, { page }] = await Promise.all([params, searchParams]);
  const found = await categoryBySlug(category);
  if (!found) notFound();
  return (
    <BlogListing
      heading={found.name}
      eyebrow="The Dominion House blog"
      intro={describe(found.name, found.count)}
      category={found.name}
      basePath={categoryPath(found.name)}
      page={pageFrom(page)}
    />
  );
}
