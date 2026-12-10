import Link from "next/link";
import { CopyLinkButton } from "./copy-link";
import { PostCard, type PostCardData } from "./post-card";
import { CommentForm, LikeButton, SubscribeForm, ViewBeacon } from "./reader";
import { HillContours } from "@/components/site/hill-contours";
import { Reveal } from "@/components/site/reveal";
import { ButtonLink, Eyebrow } from "@/components/ui";
import { categoryPath, readingMinutes, renderArticle } from "@/lib/blog-text";
import { dateOnly } from "@/lib/dates";

export const SITE_URL = (process.env.APP_URL ?? "https://dominionhouse.org").replace(/\/$/, "");

export type ArticleData = PostCardData & {
  id: string;
  authorName: string;
  tags: string[];
  updatedAt: Date;
  likes: number;
  allowComments: boolean;
};

export type ArticleComment = {
  id: string;
  name: string;
  body: string;
  isStaff: boolean;
  createdAt: Date;
  replies: { id: string; name: string; body: string; isStaff: boolean; createdAt: Date }[];
};

/**
 * The article page. Also used by the admin preview, so it takes the post as
 * data; `interactive` is off there (no view counting, liking or commenting).
 */
export function ArticleView({
  post,
  related = [],
  comments = [],
  interactive = true,
}: {
  post: ArticleData;
  related?: PostCardData[];
  comments?: ArticleComment[];
  interactive?: boolean;
}) {
  const { html, headings } = renderArticle(post.body);
  const url = `${SITE_URL}/blog/${post.slug}`;
  const share = encodeURIComponent(url);
  const text = encodeURIComponent(post.title);
  const contents = headings.filter((h) => h.level === 2);
  const commentCount = comments.reduce((n, comment) => n + 1 + comment.replies.length, 0);
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {interactive ? <LikeButton slug={post.slug} initial={post.likes} /> : null}
      {post.allowComments ? (
        <a href="#comments" className="inline-flex items-center gap-2 border border-ink/15 px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:border-brass hover:text-brass">
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
          {commentCount}
          <span className="sr-only"> comments</span>
        </a>
      ) : null}
      <ShareLink href={`https://wa.me/?text=${text}%20${share}`}>Share</ShareLink>
    </div>
  );

  return (
    <article>
      <header className="relative overflow-hidden border-b border-ink/12 bg-ink text-white">
        <HillContours className="absolute inset-x-0 bottom-0 h-full w-full text-brass" lines={14} />
        <div className="relative mx-auto max-w-[1100px] px-5 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-16">
          <nav aria-label="Breadcrumb" className="rise-in eyebrow text-white/55">
            <Link href="/blog" className="hover:text-white">
              Blog
            </Link>
            {post.category ? (
              <>
                <span aria-hidden="true"> / </span>
                <Link href={categoryPath(post.category)} className="text-brass hover:text-white">
                  {post.category}
                </Link>
              </>
            ) : null}
          </nav>
          <h1 className="rise-in mt-6 max-w-4xl text-[clamp(2.25rem,5.5vw,4.25rem)] font-semibold leading-[1.08] tracking-[-0.035em]" style={{ animationDelay: "120ms" }}>
            {post.title}
          </h1>
          <p className="rise-in mt-6 max-w-2xl text-lg leading-relaxed text-white/70" style={{ animationDelay: "240ms" }}>
            {post.excerpt}
          </p>
          <p className="rise-in mt-8 font-mono text-[11px] uppercase tracking-[0.14em] text-white/55" style={{ animationDelay: "320ms" }}>
            By <span className="text-white">{post.authorName}</span>
            {post.publishedAt ? (
              <>
                {" · "}
                <time dateTime={post.publishedAt.toISOString()}>{dateOnly.format(post.publishedAt)}</time>
              </>
            ) : null}
            {post.publishedAt && post.updatedAt.getTime() - post.publishedAt.getTime() > 86_400_000 ? (
              <>
                {" · Updated "}
                <time dateTime={post.updatedAt.toISOString()}>{dateOnly.format(post.updatedAt)}</time>
              </>
            ) : null}
            {" · "}
            {readingMinutes(post.body)} min read
          </p>
        </div>
      </header>

      {post.coverImageUrl ? (
        <div className="border-b border-ink/12 bg-bone">
          <div className="mx-auto max-w-[1100px] px-5 pt-10 sm:px-8 sm:pt-14">
            {/* eslint-disable-next-line @next/next/no-img-element -- covers can be any address the admin pastes */}
            <img src={post.coverImageUrl} alt={post.coverImageAlt ?? ""} width={1600} height={900} className="aspect-[16/9] h-auto w-full object-cover" fetchPriority="high" />
          </div>
        </div>
      ) : null}

      <div className="border-b border-ink/12 bg-bone">
        <div className="mx-auto grid max-w-[1100px] gap-12 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_240px]">
          <div className="min-w-0">
            {interactive ? <ViewBeacon slug={post.slug} /> : null}
            <div className="mb-10 border-b border-ink/12 pb-6">{actions}</div>
            <div className="article-body" dangerouslySetInnerHTML={{ __html: html }} />
            <div className="mt-12 border-t border-ink/12 pt-6">{actions}</div>

            {post.tags.length ? (
              <ul className="mt-12 flex flex-wrap gap-2 border-t border-ink/12 pt-6" aria-label="Topics">
                {post.tags.map((tag) => (
                  <li key={tag} className="border border-ink/15 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-70">
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}

            <section aria-labelledby="subscribe-heading" className="mt-12 bg-ink p-6 text-white sm:p-9">
              <p className="eyebrow text-brass">The Dominion House blog</p>
              <h2 id="subscribe-heading" className="mt-3 text-[clamp(1.5rem,3vw,2rem)] font-semibold leading-tight tracking-[-0.025em]">
                Get every new article in your inbox
              </h2>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/70">Teaching, prayer and stories, free. Unsubscribe whenever you like.</p>
              <div className="mt-6 max-w-lg">{interactive ? <SubscribeForm source={`/blog/${post.slug}`} dark /> : <p className="text-sm text-white/50">(The subscribe box shows here.)</p>}</div>
            </section>

            {post.allowComments ? (
              <section id="comments" aria-labelledby="comments-heading" className="mt-14 scroll-mt-28">
                <h2 id="comments-heading" className="text-2xl font-semibold tracking-[-0.02em]">
                  {commentCount ? `${commentCount} ${commentCount === 1 ? "comment" : "comments"}` : "Comments"}
                </h2>
                {comments.length ? (
                  <ol className="mt-6 space-y-6">
                    {comments.map((comment) => (
                      <li key={comment.id}>
                        <Comment comment={comment} />
                        {comment.replies.length ? (
                          <ol className="mt-4 space-y-4 border-l-2 border-brass/40 pl-5 sm:ml-6">
                            {comment.replies.map((reply) => (
                              <li key={reply.id}>
                                <Comment comment={reply} />
                              </li>
                            ))}
                          </ol>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-ink-70">Be the first to share what this stirred in you.</p>
                )}
                <div id="respond" className="mt-8 scroll-mt-28">
                  {interactive ? <CommentForm postId={post.id} /> : <p className="text-sm text-ink-45">(The comment form shows here.)</p>}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="space-y-8 lg:sticky lg:top-28 lg:self-start">
            {contents.length > 1 ? (
              <nav aria-label="In this article">
                <p className="eyebrow text-ink-45">In this article</p>
                <ol className="mt-3 space-y-2 border-l border-ink/15">
                  {contents.map((heading) => (
                    <li key={heading.id}>
                      <a href={`#${heading.id}`} className="-ml-px block border-l border-transparent pl-4 text-sm leading-snug text-ink-70 hover:border-brass hover:text-brass">
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}
            <div>
              <p className="eyebrow text-ink-45">Share</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ShareLink href={`https://wa.me/?text=${text}%20${share}`}>WhatsApp</ShareLink>
                <ShareLink href={`https://www.facebook.com/sharer/sharer.php?u=${share}`}>Facebook</ShareLink>
                <ShareLink href={`https://twitter.com/intent/tweet?url=${share}&text=${text}`}>X</ShareLink>
                <CopyLinkButton url={url} />
              </div>
            </div>
          </aside>
        </div>
      </div>

      <section className="border-b border-ink/12 bg-sky">
        <Reveal as="div" className="mx-auto flex max-w-[1100px] flex-col items-start gap-6 px-5 py-14 sm:px-8 sm:py-20 md:flex-row md:items-center md:justify-between">
          <div>
            <Eyebrow>Grow with us</Eyebrow>
            <p className="display mt-3 text-[clamp(1.75rem,4vw,3rem)]">Come as you are this week</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/events" variant="brass">
              What&apos;s on
            </ButtonLink>
            <ButtonLink href="/locations" variant="outline">
              Find a lighthouse
            </ButtonLink>
          </div>
        </Reveal>
      </section>

      {related.length ? (
        <section className="border-b border-ink/12 bg-bone" aria-labelledby="related-heading">
          <div className="mx-auto max-w-[1400px] px-5 py-16 sm:px-8 sm:py-20">
            <h2 id="related-heading" className="display text-[clamp(2rem,5vw,3.5rem)]">
              Keep reading
            </h2>
            <Reveal as="div" className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <PostCard key={item.slug} post={item} />
              ))}
            </Reveal>
          </div>
        </section>
      ) : null}
    </article>
  );
}

function ShareLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="border border-ink/15 px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:border-brass hover:text-brass">
      {children}
    </a>
  );
}

function Comment({ comment }: { comment: { name: string; body: string; isStaff: boolean; createdAt: Date } }) {
  return (
    <article className="border border-ink/10 bg-paper p-5">
      <header className="flex flex-wrap items-center gap-2">
        <span className={comment.isStaff ? "font-semibold text-brass" : "font-semibold text-ink"}>{comment.isStaff ? "Dominion House" : comment.name}</span>
        {comment.isStaff ? <span className="bg-brass px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white">Team</span> : null}
        <time dateTime={comment.createdAt.toISOString()} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-45">
          {dateOnly.format(comment.createdAt)}
        </time>
      </header>
      <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-70">{comment.body}</p>
    </article>
  );
}
