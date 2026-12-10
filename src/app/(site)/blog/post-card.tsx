import Link from "next/link";
import { readingMinutes } from "@/lib/blog-text";
import { dateOnly } from "@/lib/dates";
import { cn } from "@/lib/utils";

export type PostCardData = {
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  category: string | null;
  publishedAt: Date | null;
  body: string;
};

/** One article in a listing. `large` is the featured card at the top of /blog. */
export function PostCard({ post, large = false, headingLevel = "h3" }: { post: PostCardData; large?: boolean; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <article className={cn("group relative flex flex-col border border-ink/12 bg-paper transition-colors hover:border-brass", large && "lg:grid lg:grid-cols-[1.25fr_1fr]")}>
      <div className={cn("relative overflow-hidden bg-brass-soft", large ? "aspect-[16/10] lg:aspect-auto lg:min-h-[420px]" : "aspect-[16/10]")}>
        {post.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- covers can be any address the admin pastes
          <img
            src={post.coverImageUrl}
            alt={post.coverImageAlt ?? ""}
            loading={large ? "eager" : "lazy"}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]"
          />
        ) : (
          <div aria-hidden="true" className="absolute inset-0 flex items-end bg-brass p-6">
            <span className="display text-[clamp(2rem,5vw,3.5rem)] leading-[1.08] text-white/90">{post.category ?? "Dominion House"}</span>
          </div>
        )}
      </div>
      <div className={cn("flex flex-1 flex-col p-6", large && "lg:justify-center lg:p-10")}>
        <p className="eyebrow text-brass">
          {post.category ?? "Article"}
          {post.publishedAt ? <span className="text-ink-45"> · {dateOnly.format(post.publishedAt)}</span> : null}
        </p>
        <Heading className={cn("mt-3 font-semibold tracking-[-0.02em] text-ink", large ? "text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.15]" : "text-xl leading-snug")}>
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {post.title}
          </Link>
        </Heading>
        <p className={cn("mt-3 leading-relaxed text-ink-70", large ? "text-lg" : "line-clamp-3 text-[15px]")}>{post.excerpt}</p>
        <p className="mt-auto pt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-45">
          {readingMinutes(post.body)} min read <span className="text-brass transition-transform group-hover:translate-x-1 inline-block">→</span>
        </p>
      </div>
    </article>
  );
}
