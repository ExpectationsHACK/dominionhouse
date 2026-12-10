import { getLivePost } from "@/lib/blog";
import { blogShareImage } from "@/lib/blog-share-image";

export const runtime = "nodejs";

/** /blog/{slug}/share-image: the article's share card, used when it has no cover photo. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getLivePost(decodeURIComponent(slug));
  if (!post) return new Response("Not found", { status: 404 });
  return blogShareImage({ eyebrow: post.category ?? "Blog", title: post.title });
}
