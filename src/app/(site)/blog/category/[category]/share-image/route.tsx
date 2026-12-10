import { categoryBySlug } from "@/lib/blog";
import { blogShareImage } from "@/lib/blog-share-image";

export const runtime = "nodejs";

/** /blog/category/{slug}/share-image: a category page's share card. */
export async function GET(_request: Request, { params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const found = await categoryBySlug(category);
  if (!found) return new Response("Not found", { status: 404 });
  return blogShareImage({ eyebrow: "Dominion House blog", title: found.name });
}
