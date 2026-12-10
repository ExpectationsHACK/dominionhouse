import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { db } from "@/lib/db";
import { articleEmail } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

/** The saved article exactly as the newsletter email will look. Staff only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin([...BLOG_ROLES]);
  const { id } = await params;
  const post = await db.blogPost.findUnique({ where: { id } });
  if (!post) return new Response("Not found", { status: 404 });
  return new Response(articleEmail(post, null), { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
