import "server-only";
import { slugify } from "@/lib/blog-text";
import { db } from "@/lib/db";

/** Who may write, publish and delete articles at /admin/blog. */
export const BLOG_ROLES = ["SUPER_ADMIN", "ADMIN"] as const;

export const BLOG_PAGE_SIZE = 9;

/** Only published articles whose date has come are public. */
export const livePostWhere = () => ({ status: "PUBLISHED" as const, publishedAt: { lte: new Date() } });

export const POST_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  coverImageUrl: true,
  coverImageAlt: true,
  category: true,
  authorName: true,
  publishedAt: true,
  body: true,
} as const;

export async function getLivePost(slug: string) {
  return db.blogPost.findFirst({ where: { slug, ...livePostWhere() } });
}

/** Up to three other articles, same category or tags first, then the newest. */
export async function relatedPosts(post: { id: string; category: string | null; tags: string[] }) {
  const sameTopic = await db.blogPost.findMany({
    where: {
      ...livePostWhere(),
      id: { not: post.id },
      OR: [
        ...(post.category ? [{ category: post.category }] : []),
        ...(post.tags.length ? [{ tags: { hasSome: post.tags } }] : []),
      ],
    },
    orderBy: { publishedAt: "desc" },
    take: 3,
    select: POST_CARD_SELECT,
  });
  if (sameTopic.length >= 3 || (!post.category && !post.tags.length && sameTopic.length)) return sameTopic;
  const newest = await db.blogPost.findMany({
    where: { ...livePostWhere(), id: { notIn: [post.id, ...sameTopic.map((p) => p.id)] } },
    orderBy: { publishedAt: "desc" },
    take: 3 - sameTopic.length,
    select: POST_CARD_SELECT,
  });
  return [...sameTopic, ...newest];
}

export async function liveCategories() {
  const rows = await db.blogPost.groupBy({
    by: ["category"],
    where: { ...livePostWhere(), category: { not: null } },
    _count: true,
    orderBy: { category: "asc" },
  });
  return rows.filter((row) => row.category).map((row) => ({ name: row.category as string, count: row._count }));
}

/** The category whose address is /blog/category/{slug}, if it has live articles. */
export async function categoryBySlug(slug: string) {
  const categories = await liveCategories();
  return categories.find((category) => slugify(category.name) === slug) ?? null;
}

/** The newest live articles, for the homepage. */
export async function latestPosts(take = 3) {
  return db.blogPost.findMany({ where: livePostWhere(), orderBy: { publishedAt: "desc" }, take, select: POST_CARD_SELECT });
}

/** Approved comments, oldest first, each with its approved replies. */
export async function approvedComments(postId: string) {
  const rows = await db.blogComment.findMany({
    where: { postId, status: "APPROVED" },
    orderBy: { createdAt: "asc" },
    select: { id: true, parentId: true, name: true, body: true, isStaff: true, createdAt: true },
  });
  const top = rows.filter((row) => !row.parentId).map((row) => ({ ...row, replies: [] as typeof rows }));
  const byId = new Map(top.map((row) => [row.id, row]));
  for (const row of rows) if (row.parentId) byId.get(row.parentId)?.replies.push(row);
  return top;
}
