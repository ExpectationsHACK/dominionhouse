import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArticleView, SITE_URL } from "../article-view";
import { approvedComments, getLivePost, relatedPosts } from "@/lib/blog";
import { SEO_TITLE_MAX, categoryPath, trimText, wordCount } from "@/lib/blog-text";

/** Cached for five minutes; saving an article in the admin refreshes it at once. */
export const revalidate = 300;

const loadPost = cache((slug: string) => getLivePost(decodeURIComponent(slug)));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (!post) return { title: "Article not found", robots: { index: false } };

  const title = post.seoTitle || post.title;
  const description = trimText(post.seoDescription || post.excerpt);
  const path = `/blog/${post.slug}`;
  const images = [
    post.coverImageUrl
      ? { url: post.coverImageUrl, alt: post.coverImageAlt ?? post.title }
      : { url: `${path}/share-image`, width: 1200, height: 630, alt: post.title },
  ];
  // A chosen search title is used whole; otherwise " · Dominion House" is added when it still fits.
  const tooLong = `${post.title} · Dominion House`.length > SEO_TITLE_MAX;
  const fullTitle = post.seoTitle || tooLong ? { absolute: title } : title;

  return {
    title: fullTitle,
    description,
    keywords: [post.focusKeyword, post.category, ...post.tags].filter((value): value is string => Boolean(value)),
    authors: [{ name: post.authorName }],
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      url: path,
      title,
      description,
      siteName: "Dominion House",
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.authorName],
      section: post.category ?? undefined,
      tags: post.tags,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((image) => image.url) },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (!post) notFound();

  const [related, comments] = await Promise.all([relatedPosts(post), post.allowComments ? approvedComments(post.id) : []]);
  const commentCount = comments.reduce((n, comment) => n + 1 + comment.replies.length, 0);
  const url = `${SITE_URL}/blog/${post.slug}`;
  const cover = post.coverImageUrl ? new URL(post.coverImageUrl, SITE_URL).toString() : `${url}/share-image`;

  // Structured data: lets Google show the article with its date, image and author,
  // and the Blog › Category breadcrumb under the link.
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.seoTitle || post.title,
      description: trimText(post.seoDescription || post.excerpt),
      image: [cover],
      datePublished: post.publishedAt?.toISOString(),
      dateModified: post.updatedAt.toISOString(),
      author: { "@type": "Person", name: post.authorName },
      publisher: {
        "@type": "Organization",
        name: "Dominion House",
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/dominion-house-logo.png` },
      },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      articleSection: post.category ?? undefined,
      keywords: [post.focusKeyword, ...post.tags].filter(Boolean).join(", ") || undefined,
      wordCount: wordCount(post.body),
      commentCount,
      interactionStatistic: [
        { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: post.likes },
        { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: commentCount },
      ],
      inLanguage: "en",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        ...(post.category
          ? [{ "@type": "ListItem", position: 3, name: post.category, item: `${SITE_URL}${categoryPath(post.category)}` }]
          : []),
        { "@type": "ListItem", position: post.category ? 4 : 3, name: post.title, item: url },
      ],
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ArticleView post={post} related={related} comments={comments} />
    </>
  );
}
