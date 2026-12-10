"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { db } from "@/lib/db";
import { newSubscriberToken } from "@/lib/newsletter";
import { normalizeEmail } from "@/lib/utils";

export type SubscriberState = { ok?: string; error?: string };

const isEmail = (value: string) => z.string().email().safeParse(value).success;

/**
 * Adds people who asked in person (a card at church, a WhatsApp message).
 * They're active straight away, with no confirmation email, so only add people
 * who really asked: every newsletter has an unsubscribe link either way.
 */
export async function addSubscribers(_previous: SubscriberState, formData: FormData): Promise<SubscriberState> {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const entries = String(formData.get("emails") ?? "")
    .split(/[\s,;]+/)
    .map(normalizeEmail)
    .filter(Boolean);
  const valid = [...new Set(entries.filter(isEmail))];
  const invalid = entries.filter((email) => !isEmail(email));
  if (!valid.length) {
    return { error: invalid.length ? `Not email addresses: ${invalid.slice(0, 5).join(", ")}` : "Paste at least one email address." };
  }

  const existing = await db.subscriber.findMany({ where: { email: { in: valid } }, select: { email: true, status: true } });
  const known = new Map(existing.map((row) => [row.email, row.status]));
  const fresh = valid.filter((email) => !known.has(email));
  // Someone who unsubscribed stays unsubscribed: that was their choice.
  const pending = valid.filter((email) => known.get(email) === "PENDING");

  await db.subscriber.createMany({
    data: fresh.map((email) => ({ email, status: "ACTIVE" as const, token: newSubscriberToken(), source: "admin", confirmedAt: new Date() })),
    skipDuplicates: true,
  });
  if (pending.length) {
    await db.subscriber.updateMany({ where: { email: { in: pending } }, data: { status: "ACTIVE", confirmedAt: new Date() } });
  }
  await audit({ actor: admin, action: "blog.subscribers-added", entity: "Subscriber", meta: { added: fresh.length + pending.length } });
  revalidatePath("/admin/blog/subscribers");

  const added = fresh.length + pending.length;
  const skipped = valid.length - added;
  return {
    ok: [
      `${added} added.`,
      skipped ? `${skipped} already on the list (or unsubscribed, and left alone).` : "",
      invalid.length ? `Skipped ${invalid.length} that aren't email addresses.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export async function removeSubscriber(_previous: SubscriberState, formData: FormData): Promise<SubscriberState> {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const id = String(formData.get("id") ?? "");
  const subscriber = await db.subscriber.findUnique({ where: { id } });
  if (!subscriber) return { error: "Already removed." };
  await db.subscriber.delete({ where: { id } });
  await audit({ actor: admin, action: "blog.subscriber-removed", entity: "Subscriber", entityId: id, meta: { email: subscriber.email } });
  revalidatePath("/admin/blog/subscribers");
  return { ok: `${subscriber.email} removed.` };
}
