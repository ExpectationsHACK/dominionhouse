import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleView } from "@/app/(site)/blog/article-view";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Article preview", robots: { index: false, follow: false } };

/** The saved article as readers will see it, drafts included. Staff only. */
export default async function PreviewPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin([...BLOG_ROLES]);
  const { id } = await params;
  const post = await db.blogPost.findUnique({ where: { id } });
  if (!post) notFound();

  return (
    <div className="-mx-5 -my-7 sm:-mx-8 sm:-my-9">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-warn-soft px-5 py-3 text-sm text-warn sm:px-8">
        <span>
          <strong>Preview.</strong> {post.status === "PUBLISHED" ? "This is the saved, live version." : "This draft is not on the site yet."}
        </span>
        <Link href={`/admin/blog/${post.id}`} className="font-semibold underline">
          Back to editing
        </Link>
      </div>
      <div className="bg-bone text-ink">
        <ArticleView post={{ ...post, publishedAt: post.publishedAt ?? new Date() }} interactive={false} />
      </div>
    </div>
  );
}
