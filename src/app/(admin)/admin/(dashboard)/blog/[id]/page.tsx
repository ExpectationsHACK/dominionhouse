import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostForm } from "../post-form";
import { otherTitles, toLagosInput, usedCategories } from "../shared";
import { Badge, Eyebrow, Notice } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { dateTimeLabel } from "@/lib/dates";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Edit article", robots: { index: false } };

const SAVED: Record<string, string> = {
  draft: "Draft saved. Publish it when it's ready.",
  published: "Published. It's live on the blog.",
  scheduled: "Scheduled. It goes live on the publish date.",
};

export default async function EditPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; emailing?: string }>;
}) {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const [{ id }, { saved, emailing }] = await Promise.all([params, searchParams]);
  const [post, categories, titles] = await Promise.all([db.blogPost.findUnique({ where: { id } }), usedCategories(), otherTitles(id)]);
  if (!post) notFound();
  const [subscribers, comments, pendingComments] = await Promise.all([
    db.subscriber.count({ where: { status: "ACTIVE" } }),
    db.blogComment.count({ where: { postId: post.id, status: "APPROVED" } }),
    db.blogComment.count({ where: { postId: post.id, status: "PENDING" } }),
  ]);

  const scheduled = post.status === "PUBLISHED" && post.publishedAt && post.publishedAt > new Date();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Eyebrow>
            <Link href="/admin/blog" className="hover:text-ink">
              Blog
            </Link>{" "}
            / Edit
          </Eyebrow>
          <h1 className="display mt-2 text-4xl sm:text-5xl">{post.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-45">
            <Badge tone={post.status === "PUBLISHED" ? (scheduled ? "warn" : "brass") : "neutral"}>
              {post.status === "PUBLISHED" ? (scheduled ? "scheduled" : "published") : "draft"}
            </Badge>
            Last saved {dateTimeLabel.format(post.updatedAt)}
          </p>
        </div>
      </header>
      {saved && SAVED[saved] ? (
        <Notice tone="success">
          {SAVED[saved]}
          {emailing ? ` Emailing it to ${emailing} subscribers now.` : ""}
        </Notice>
      ) : null}
      <PostForm
        key={post.updatedAt.toISOString()}
        canDelete
        categories={categories}
        otherTitles={titles}
        reach={{
          subscribers,
          views: post.views,
          likes: post.likes,
          comments,
          pendingComments,
          emailedAt: post.emailedAt?.toISOString() ?? null,
          emailedCount: post.emailedCount,
          adminEmail: admin.email,
        }}
        initial={{
          id: post.id,
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          body: post.body,
          coverImageUrl: post.coverImageUrl ?? "",
          coverImageAlt: post.coverImageAlt ?? "",
          category: post.category ?? "",
          tags: post.tags.join(", "),
          authorName: post.authorName,
          seoTitle: post.seoTitle ?? "",
          seoDescription: post.seoDescription ?? "",
          focusKeyword: post.focusKeyword ?? "",
          featured: post.featured,
          allowComments: post.allowComments,
          status: post.status,
          publishedAt: toLagosInput(post.publishedAt),
        }}
      />
    </div>
  );
}
