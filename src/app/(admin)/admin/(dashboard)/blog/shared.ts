import "server-only";
import { db } from "@/lib/db";
import type { PostFormValues } from "./post-form";

/** Categories already in use, for the writer's suggestions. */
export async function usedCategories() {
  const rows = await db.blogPost.findMany({ where: { category: { not: null } }, distinct: ["category"], select: { category: true } });
  return rows.map((row) => row.category as string);
}

/** Every other article's title, for the "no other article has this title" check. */
export async function otherTitles(exceptId?: string) {
  const rows = await db.blogPost.findMany({ where: exceptId ? { id: { not: exceptId } } : {}, select: { title: true } });
  return rows.map((row) => row.title);
}

/** A date as YYYY-MM-DDTHH:mm in Lagos time, for <input type="datetime-local">. */
export function toLagosInput(date: Date | null) {
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export const emptyPost = (authorName: string): PostFormValues => ({
  title: "",
  slug: "",
  excerpt: "",
  body: "",
  coverImageUrl: "",
  coverImageAlt: "",
  category: "",
  tags: "",
  authorName,
  seoTitle: "",
  seoDescription: "",
  focusKeyword: "",
  featured: false,
  allowComments: true,
  status: "DRAFT",
  publishedAt: "",
});
