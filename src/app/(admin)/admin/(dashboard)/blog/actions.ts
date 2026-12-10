"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { categoryPath, slugify } from "@/lib/blog-text";
import { notifySearchEngines } from "@/lib/indexnow";
import { db } from "@/lib/db";
import { sendNewsletter, sendTestNewsletter } from "@/lib/newsletter";

export type PostState = { ok?: string; error?: string };

const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .transform((value) => value || null);

/** Addresses under /blog/ that belong to the blog's own pages. */
const RESERVED_SLUGS = ["category", "share-image", "rss-xml", "page", "subscribed", "unsubscribe"];

const postSchema = z
  .object({
  title: z.string().trim().min(3, "Give the article a title.").max(200, "The title is too long."),
  slug: z
    .string()
    .trim()
    .transform((value) => slugify(value))
    .pipe(z.string().min(3, "The web address needs at least 3 letters or numbers."))
    .refine((value) => !RESERVED_SLUGS.includes(value), "That web address is used by the blog itself. Choose another."),
  excerpt: z.string().trim().min(20, "Write a summary of at least a sentence (20+ characters).").max(320, "Keep the summary under 320 characters."),
  body: z.string().trim().min(1, "The article has no text yet."),
  coverImageUrl: optional(600, "The cover address").refine(
    (value) => !value || /^(https:\/\/|\/)/.test(value),
    "The cover image address must start with https:// or /.",
  ),
  coverImageAlt: optional(200, "The cover description"),
  category: optional(40, "The category"),
  tags: z
    .string()
    .default("")
    .transform((value) =>
      [...new Set(value.split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 12).map((tag) => tag.slice(0, 40)),
    ),
  authorName: z.string().trim().min(2, "Add the author's name.").max(80),
  seoTitle: optional(70, "The search title"),
  seoDescription: optional(200, "The search description"),
  focusKeyword: optional(80, "The focus phrase"),
  publishedAt: z.string().trim().default(""),
  intent: z.enum(["draft", "publish", "unpublish", "test"]).default("draft"),
  })
  .refine((post) => !post.coverImageUrl || post.coverImageAlt, {
    message: "Describe the cover image (for search engines and screen readers).",
  });

/** "2026-11-20T09:30" from the date box, read as Lagos time. */
function lagosDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+01:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Clears the cached pages an article appears on, and tells search engines when public pages changed. */
async function refresh(post: { slug: string; category: string | null }, before?: { slug: string; category: string | null } | null, isPublic = true) {
  revalidatePath("/admin/blog");
  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/blog/rss.xml");
  revalidatePath("/sitemap.xml");
  const paths = new Set<string>(["/blog"]);
  for (const item of [post, before]) {
    if (!item) continue;
    revalidatePath(`/blog/${item.slug}`);
    paths.add(`/blog/${item.slug}`);
    if (item.category) {
      revalidatePath(categoryPath(item.category));
      paths.add(categoryPath(item.category));
    }
  }
  if (isPublic) await notifySearchEngines([...paths]);
}

export async function savePost(_previous: PostState, formData: FormData): Promise<PostState> {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const parsed = postSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details." };

  const { intent, publishedAt: dateInput, ...fields } = parsed.data;
  const id = String(formData.get("id") ?? "");
  const featured = formData.get("featured") === "on";
  const allowComments = formData.get("allowComments") === "on";
  const emailSubscribers = formData.get("emailSubscribers") === "on";
  const existing = id ? await db.blogPost.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: "That article no longer exists." };

  const clash = await db.blogPost.findFirst({ where: { slug: fields.slug, ...(id ? { id: { not: id } } : {}) }, select: { title: true } });
  if (clash) return { error: `"${clash.title}" already uses the address /blog/${fields.slug}. Change the web address.` };

  const chosenDate = dateInput ? lagosDate(dateInput) : null;
  if (dateInput && !chosenDate) return { error: "Check the publish date." };

  const status = intent === "publish" ? "PUBLISHED" : intent === "unpublish" ? "DRAFT" : (existing?.status ?? "DRAFT");
  const publishedAt =
    status === "PUBLISHED" ? (chosenDate ?? existing?.publishedAt ?? new Date()) : (chosenDate ?? existing?.publishedAt ?? null);

  const data = { ...fields, featured, allowComments, status, publishedAt } as const;

  if (featured) {
    // One featured article at a time: it leads the blog page.
    await db.blogPost.updateMany({ where: { featured: true, ...(id ? { id: { not: id } } : {}) }, data: { featured: false } });
  }

  const saved = existing
    ? await db.blogPost.update({ where: { id: existing.id }, data })
    : await db.blogPost.create({ data });

  await audit({
    actor: admin,
    action: existing ? `blog.${intent === "publish" ? "published" : intent === "unpublish" ? "unpublished" : "updated"}` : `blog.created`,
    entity: "BlogPost",
    entityId: saved.id,
    meta: { title: saved.title, slug: saved.slug, status: saved.status },
  });
  // Search engines only hear about it when the change is public (or just stopped being).
  const wasLive = existing?.status === "PUBLISHED";
  await refresh(saved, existing, saved.status === "PUBLISHED" || wasLive);

  const scheduled = Boolean(saved.status === "PUBLISHED" && saved.publishedAt && saved.publishedAt > new Date());

  // The newsletter: only for a live article, and only once. Claiming emailedAt
  // first means two quick presses can't send it twice; the sending itself runs
  // after the reply so a long list doesn't keep the writer waiting.
  let emailing = 0;
  if (emailSubscribers && saved.status === "PUBLISHED" && !scheduled && !saved.emailedAt) {
    const claimed = await db.blogPost.updateMany({ where: { id: saved.id, emailedAt: null }, data: { emailedAt: new Date(), emailedCount: null } });
    if (claimed.count === 1) {
      emailing = await db.subscriber.count({ where: { status: "ACTIVE" } });
      await audit({ actor: admin, action: "blog.emailed", entity: "BlogPost", entityId: saved.id, meta: { title: saved.title, subscribers: emailing } });
      after(async () => {
        await sendNewsletter(saved);
        revalidatePath(`/admin/blog/${saved.id}`);
      });
    }
  }
  const emailNote = emailing ? ` Emailing it to ${emailing} ${emailing === 1 ? "subscriber" : "subscribers"} now.` : "";

  if (intent === "test") {
    const result = await sendTestNewsletter(saved, admin.email);
    return result.ok ? { ok: `Saved, and a test copy is on its way to ${admin.email}.` } : { error: `Saved, but the test email failed: ${result.error}` };
  }

  if (!existing) {
    const savedAs = saved.status === "PUBLISHED" ? (scheduled ? "scheduled" : "published") : "draft";
    redirect(`/admin/blog/${saved.id}?saved=${savedAs}${emailing ? `&emailing=${emailing}` : ""}`);
  }

  if (intent === "publish") {
    if (scheduled && emailSubscribers && !saved.emailedAt) return { ok: "Scheduled. It goes live on the publish date. Come back then to email it to subscribers." };
    return { ok: (scheduled ? "Scheduled. It goes live on the publish date." : saved.status === "PUBLISHED" && wasLive ? "Saved. The live article is updated." : "Published. It's live on the blog.") + emailNote };
  }
  if (intent === "unpublish") return { ok: "Moved back to drafts. It's no longer on the blog." };
  return { ok: saved.status === "PUBLISHED" ? "Saved. The live article is updated." : "Draft saved." };
}

export async function deletePost(_previous: PostState, formData: FormData): Promise<PostState> {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const id = String(formData.get("id") ?? "");
  const post = await db.blogPost.findUnique({ where: { id } });
  if (!post) return { error: "That article no longer exists." };

  await db.blogPost.delete({ where: { id } });
  await audit({ actor: admin, action: "blog.deleted", entity: "BlogPost", entityId: id, meta: { title: post.title, slug: post.slug } });
  await refresh(post, null, post.status === "PUBLISHED");
  redirect("/admin/blog?deleted=1");
}
