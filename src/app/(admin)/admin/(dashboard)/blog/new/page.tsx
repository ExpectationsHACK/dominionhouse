import type { Metadata } from "next";
import Link from "next/link";
import { PostForm } from "../post-form";
import { emptyPost, otherTitles, usedCategories } from "../shared";
import { Eyebrow } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "New article", robots: { index: false } };

export default async function NewPostPage() {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const [categories, titles, subscribers] = await Promise.all([usedCategories(), otherTitles(), db.subscriber.count({ where: { status: "ACTIVE" } })]);

  return (
    <div className="space-y-6">
      <header>
        <Eyebrow>
          <Link href="/admin/blog" className="hover:text-ink">
            Blog
          </Link>{" "}
          / New article
        </Eyebrow>
        <h1 className="display mt-2 text-5xl">New article</h1>
      </header>
      <PostForm initial={emptyPost(admin.name)} categories={categories} otherTitles={titles}
        canDelete={false}
        reach={{ subscribers, views: 0, likes: 0, comments: 0, pendingComments: 0, emailedAt: null, emailedCount: null, adminEmail: admin.email }}
      />
    </div>
  );
}
