"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { addComment, likePost, recordView, subscribe, type FormState } from "./actions";
import { cn } from "@/lib/utils";

/** Bots fill in every field; people never see this one. */
function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

/**
 * The subscribe box. `card` is the large one under an article and on the
 * blog page; `inline` is a single row for tighter spaces.
 */
export function SubscribeForm({ source, variant = "card", dark = false }: { source: string; variant?: "card" | "inline"; dark?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(subscribe, {});

  if (state.ok) {
    return (
      <p role="status" className={cn("border-l-2 border-brass py-1 pl-4 text-base leading-relaxed", dark ? "text-white" : "text-ink")}>
        {state.ok}
      </p>
    );
  }

  return (
    <form action={action} className="relative">
      <Honeypot />
      <input type="hidden" name="source" value={source} />
      <div className={cn("flex flex-col gap-2", variant === "inline" ? "sm:flex-row" : "sm:flex-row")}>
        <label className="sr-only" htmlFor={`subscribe-email-${source}`}>
          Email address
        </label>
        <input
          id={`subscribe-email-${source}`}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Your email address"
          className={cn(
            "min-w-0 flex-1 border px-4 py-3.5 text-[15px] focus:outline-none",
            dark ? "border-white/25 bg-white/10 text-white placeholder:text-white/50 focus:border-white" : "border-ink/20 bg-paper text-ink placeholder:text-ink-45 focus:border-brass",
          )}
        />
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer border border-brass bg-brass px-6 py-3.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:border-ink hover:bg-ink disabled:opacity-60"
        >
          {pending ? "Subscribing…" : "Subscribe"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

/** The heart. Remembers in this browser that you've liked it. */
export function LikeButton({ slug, initial }: { slug: string; initial: number }) {
  const key = `dh-liked:${slug}`;
  const [likes, setLikes] = useState(initial);
  const [liked, setLiked] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    try {
      // Read once after mounting; the server can't know what this browser liked.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLiked(window.localStorage.getItem(key) === "1");
    } catch {}
    // The bars above and below the article share one count.
    const sync = (event: Event) => {
      setLiked(true);
      setLikes((event as CustomEvent<number>).detail);
    };
    window.addEventListener(key, sync);
    return () => window.removeEventListener(key, sync);
  }, [key]);

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={`${liked ? "Liked" : "Like this article"}, ${likes} ${likes === 1 ? "like" : "likes"}`}
      onClick={() => {
        if (liked) return;
        const next = likes + 1;
        window.dispatchEvent(new CustomEvent(key, { detail: next }));
        try {
          window.localStorage.setItem(key, "1");
        } catch {}
        startTransition(async () => {
          const result = await likePost(slug);
          if (result) window.dispatchEvent(new CustomEvent(key, { detail: Math.max(result.likes, next) }));
        });
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2 border px-3.5 py-2 text-sm font-semibold transition-colors",
        liked ? "border-brass bg-brass text-white" : "border-ink/15 text-ink hover:border-brass hover:text-brass",
      )}
    >
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" className={cn("transition-transform", liked && "scale-110")}>
        <path
          d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 2.9 1.4-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
          fill={liked ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      {likes}
    </button>
  );
}

/** Counts the read once the page has been open a few seconds (people, not link previews). */
export function ViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const timer = window.setTimeout(() => void recordView(slug), 4000);
    return () => window.clearTimeout(timer);
  }, [slug]);
  return null;
}

export function CommentForm({ postId }: { postId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addComment, {});

  if (state.ok) {
    return (
      <p role="status" className="border-l-2 border-brass bg-paper py-4 pl-5 pr-4 text-base leading-relaxed text-ink">
        {state.ok}
      </p>
    );
  }

  return (
    <form action={action} className="relative space-y-3 border border-ink/12 bg-paper p-5 sm:p-6">
      <Honeypot />
      <input type="hidden" name="postId" value={postId} />
      <label className="block">
        <span className="sr-only">Your comment</span>
        <textarea
          name="body"
          required
          rows={4}
          maxLength={3000}
          placeholder="Share what this stirred in you, or a testimony…"
          className="block w-full resize-y border border-ink/20 bg-paper px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-45 focus:border-brass focus:outline-none"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="eyebrow text-ink-70">Name</span>
          <input name="name" required maxLength={80} autoComplete="name" className="mt-1.5 block w-full border border-ink/20 bg-paper px-4 py-3 text-[15px] focus:border-brass focus:outline-none" />
        </label>
        <label className="block">
          <span className="eyebrow text-ink-70">Email (never shown)</span>
          <input name="email" type="email" required autoComplete="email" className="mt-1.5 block w-full border border-ink/20 bg-paper px-4 py-3 text-[15px] focus:border-brass focus:outline-none" />
        </label>
      </div>
      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-70">
        <input type="checkbox" name="subscribe" className="h-4 w-4 accent-[#0b57de]" />
        Email me new articles too
      </label>
      {state.error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-45">Comments appear once a member of the team has approved them.</p>
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer border border-ink bg-ink px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:border-brass hover:bg-brass disabled:opacity-60"
        >
          {pending ? "Posting…" : "Post comment"}
        </button>
      </div>
    </form>
  );
}
