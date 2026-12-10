"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { livePostWhere } from "@/lib/blog";
import { db } from "@/lib/db";
import { newSubscriberToken, sendConfirmation } from "@/lib/newsletter";
import { rateLimit, requestIp } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/utils";

/**
 * What readers do on the blog: subscribe, like, comment, and the view count.
 * Each has a hidden "website" field that only bots fill in, and a per-address
 * speed limit, so the public forms can't be used to flood the inbox or database.
 */

export type FormState = { ok?: string; error?: string };

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse/i;

async function isBot() {
  return BOT.test((await headers()).get("user-agent") ?? "");
}

const emailField = z.string().trim().email("Enter a valid email address.").max(200).transform(normalizeEmail);

/** Signs someone up (double opt-in: they confirm from their inbox). */
export async function subscribe(_previous: FormState, formData: FormData): Promise<FormState> {
  if (String(formData.get("website") ?? "")) return { ok: "Check your inbox to confirm." };

  const parsed = z
    .object({
      email: emailField,
      name: z.string().trim().max(80).optional().transform((value) => value || null),
      source: z.string().trim().max(200).optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your email address." };

  const ip = await requestIp();
  if (!rateLimit(`subscribe:${ip}`, { max: 6, windowMs: 10 * 60_000 }).ok || !rateLimit(`subscribe:${parsed.data.email}`, { max: 3, windowMs: 60 * 60_000 }).ok) {
    return { error: "Too many tries. Please wait a few minutes." };
  }

  const { email, name, source } = parsed.data;
  const existing = await db.subscriber.findUnique({ where: { email } });
  if (existing?.status === "ACTIVE") return { ok: "You're already subscribed. New articles will keep coming to your inbox." };

  const subscriber = existing
    ? await db.subscriber.update({
        where: { id: existing.id },
        data: {
          status: "PENDING",
          name: name ?? existing.name,
          // A fresh link for anyone coming back after unsubscribing.
          token: existing.status === "UNSUBSCRIBED" ? newSubscriberToken() : existing.token,
          unsubscribedAt: null,
        },
      })
    : await db.subscriber.create({ data: { email, name, source: source || null, token: newSubscriberToken() } });

  await sendConfirmation(subscriber);
  return { ok: `Almost done. We've sent a link to ${email}: tap it to confirm your subscription.` };
}

/** A heart on an article. The browser remembers it too, so one person counts once. */
export async function likePost(slug: string): Promise<{ likes: number } | null> {
  const ip = await requestIp();
  if (!rateLimit(`like:${ip}:${slug}`, { max: 1, windowMs: 24 * 60 * 60_000 }).ok) return null;
  const post = await db.blogPost.findFirst({ where: { slug, ...livePostWhere() }, select: { id: true } });
  if (!post) return null;
  const updated = await db.blogPost.update({ where: { id: post.id }, data: { likes: { increment: 1 } }, select: { likes: true } });
  return { likes: updated.likes };
}

/** Counts a read: people only, and once per person per article every half hour. */
export async function recordView(slug: string) {
  if (await isBot()) return;
  const ip = await requestIp();
  if (!rateLimit(`view:${ip}:${slug}`, { max: 1, windowMs: 30 * 60_000 }).ok) return;
  await db.blogPost.updateMany({ where: { slug, ...livePostWhere() }, data: { views: { increment: 1 } } });
}

/** A reader's comment. It waits for a staff member to approve it. */
export async function addComment(_previous: FormState, formData: FormData): Promise<FormState> {
  if (String(formData.get("website") ?? "")) return { ok: "Thank you. Your comment will appear once it's approved." };

  const parsed = z
    .object({
      postId: z.string().min(1),
      name: z.string().trim().min(2, "Add your name.").max(80),
      email: emailField,
      body: z.string().trim().min(2, "Write a comment first.").max(3000, "Keep comments under 3,000 characters."),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your comment." };

  const ip = await requestIp();
  if (!rateLimit(`comment:${ip}`, { max: 5, windowMs: 10 * 60_000 }).ok) return { error: "Too many comments at once. Please wait a few minutes." };

  const post = await db.blogPost.findFirst({ where: { id: parsed.data.postId, ...livePostWhere() }, select: { id: true, allowComments: true, slug: true } });
  if (!post || !post.allowComments) return { error: "Comments are closed on this article." };

  await db.blogComment.create({ data: { postId: post.id, name: parsed.data.name, email: parsed.data.email, body: parsed.data.body } });
  revalidatePath("/admin/blog/comments");

  if (formData.get("subscribe") === "on") {
    const subscribed = await subscribe({}, (() => {
      const data = new FormData();
      data.set("email", parsed.data.email);
      data.set("name", parsed.data.name);
      data.set("source", `/blog/${post.slug} (comment)`);
      return data;
    })());
    if (subscribed.ok && !subscribed.ok.startsWith("You're already")) {
      return { ok: "Thank you. Your comment will appear once it's approved, and we've sent you a link to confirm your subscription." };
    }
  }
  return { ok: "Thank you. Your comment will appear once it's approved." };
}
