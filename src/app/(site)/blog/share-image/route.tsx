import { blogShareImage } from "@/lib/blog-share-image";

export const runtime = "nodejs";
export const revalidate = 86400;

/** /blog/share-image: the blog page's share card. */
export function GET() {
  return blogShareImage({ eyebrow: "The Dominion House blog", title: "Teaching, prayer and stories to help you grow in God" });
}
