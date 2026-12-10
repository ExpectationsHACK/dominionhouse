import type { Metadata } from "next";
import Link from "next/link";
import { TableEmpty, TableWrap, Td, Th } from "@/components/admin/table";
import { Badge, ButtonLink, Eyebrow, Notice, Stat } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { readingMinutes, seoChecks } from "@/lib/blog-text";
import { dateOnly, dateTimeLabel } from "@/lib/dates";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Blog", robots: { index: false } };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Drafts" },
] as const;

export default async function AdminBlogPage({ searchParams }: { searchParams: Promise<{ show?: string; deleted?: string }> }) {
  await requireAdmin([...BLOG_ROLES]);
  const { show = "all", deleted } = await searchParams;
  const now = new Date();

  const [posts, publishedCount, draftCount] = await Promise.all([
    db.blogPost.findMany({
      where: show === "published" ? { status: "PUBLISHED" } : show === "draft" ? { status: "DRAFT" } : {},
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    }),
    db.blogPost.count({ where: { status: "PUBLISHED", publishedAt: { lte: now } } }),
    db.blogPost.count({ where: { status: "DRAFT" } }),
  ]);
  const [scheduledCount, subscribers, pendingComments, commentCounts] = await Promise.all([
    db.blogPost.count({ where: { status: "PUBLISHED", publishedAt: { gt: now } } }),
    db.subscriber.count({ where: { status: "ACTIVE" } }),
    db.blogComment.count({ where: { status: "PENDING" } }),
    db.blogComment.groupBy({ by: ["postId"], where: { status: "APPROVED", isStaff: false }, _count: true }),
  ]);
  const commentsFor = (id: string) => commentCounts.find((row) => row.postId === id)?._count ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Church · dominionhouse.org/blog</Eyebrow>
          <h1 className="display mt-2 text-5xl">Blog</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/blog" variant="outline" size="sm" target="_blank">
            View blog ↗
          </ButtonLink>
          <ButtonLink href="/admin/blog/new" variant="brass" size="sm">
            New article
          </ButtonLink>
        </div>
      </header>

      {deleted ? <Notice tone="success">Article deleted.</Notice> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Live" value={publishedCount} hint={scheduledCount ? `${scheduledCount} scheduled · ${draftCount} drafts` : `${draftCount} drafts`} tone="brass" />
        <Link href="/admin/blog/subscribers" className="block hover:opacity-80">
          <Stat label="Subscribers" value={subscribers} hint="Get new articles by email →" />
        </Link>
        <Link href="/admin/blog/comments" className="block hover:opacity-80">
          <Stat label="Comments waiting" value={pendingComments} hint={pendingComments ? "Approve or reply →" : "All caught up"} />
        </Link>
        <Stat label="Views, all articles" value={posts.reduce((sum, post) => sum + post.views, 0).toLocaleString("en-GB")} hint={`${posts.reduce((sum, post) => sum + post.likes, 0)} likes`} />
      </div>

      <nav aria-label="Filter articles" className="flex gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter.key}
            href={filter.key === "all" ? "/admin/blog" : `/admin/blog?show=${filter.key}`}
            aria-current={show === filter.key ? "page" : undefined}
            className={cn(
              "border px-3.5 py-2 text-sm font-medium",
              show === filter.key ? "border-ink bg-ink text-white" : "border-ink/15 bg-paper text-ink hover:border-ink/40",
            )}
          >
            {filter.label}
          </Link>
        ))}
      </nav>

      <TableWrap>
        <thead>
          <tr>
            <Th>Article</Th>
            <Th>Status</Th>
            <Th>Category</Th>
            <Th>SEO</Th>
            <Th align="right">Views</Th>
            <Th align="right">Likes</Th>
            <Th align="right">Comments</Th>
            <Th>Emailed</Th>
            <Th>Published</Th>
          </tr>
        </thead>
        <tbody>
          {posts.length === 0 ? (
            <TableEmpty colSpan={9} message="No articles yet. Write the first one with New article." />
          ) : (
            posts.map((post) => {
              const checks = seoChecks(
                {
                ...post,
                seoTitle: post.seoTitle ?? "",
                seoDescription: post.seoDescription ?? "",
                focusKeyword: post.focusKeyword ?? "",
                coverImageUrl: post.coverImageUrl ?? "",
                coverImageAlt: post.coverImageAlt ?? "",
                },
                posts.filter((other) => other.id !== post.id).map((other) => other.title),
              );
              const passed = checks.filter((check) => check.ok).length;
              const scheduled = post.status === "PUBLISHED" && post.publishedAt && post.publishedAt > now;
              return (
                <tr key={post.id} className="border-t border-ink/10 hover:bg-ink/[0.02]">
                  <Td>
                    <Link href={`/admin/blog/${post.id}`} className="font-semibold text-ink hover:text-brass">
                      {post.title}
                    </Link>
                    {post.featured ? <Badge tone="brand" className="ml-2">featured</Badge> : null}
                    <p className="mt-0.5 font-mono text-[11px] text-ink-45">
                      /blog/{post.slug} · {readingMinutes(post.body)} min
                    </p>
                  </Td>
                  <Td>
                    <Badge tone={post.status === "PUBLISHED" ? (scheduled ? "warn" : "brass") : "neutral"}>
                      {post.status === "PUBLISHED" ? (scheduled ? "scheduled" : "live") : "draft"}
                    </Badge>
                  </Td>
                  <Td>{post.category ?? <span className="text-ink-45">None</span>}</Td>
                  <Td>
                    <span className={cn("font-mono text-xs", passed === checks.length ? "text-brass" : passed >= checks.length - 3 ? "text-ink-70" : "text-warn")}>
                      {passed}/{checks.length}
                    </span>
                  </Td>
                  <Td align="right" className="font-mono text-xs">{post.views.toLocaleString("en-GB")}</Td>
                  <Td align="right" className="font-mono text-xs">{post.likes}</Td>
                  <Td align="right" className="font-mono text-xs">{commentsFor(post.id)}</Td>
                  <Td className="whitespace-nowrap text-xs text-ink-70">
                    {post.emailedAt ? (post.emailedCount === null ? "Sending…" : `${post.emailedCount} people`) : <span className="text-ink-45">No</span>}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {post.publishedAt ? dateOnly.format(post.publishedAt) : <span className="text-ink-45">Not yet</span>}
                    <span className="block text-xs text-ink-45">saved {dateTimeLabel.format(post.updatedAt)}</span>
                  </Td>
                </tr>
              );
            })
          )}
        </tbody>
      </TableWrap>
    </div>
  );
}
