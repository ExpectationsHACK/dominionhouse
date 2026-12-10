"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { db } from "@/lib/db";

export type CommentState = { ok?: string; error?: string };

async function refreshPost(postId: string) {
  const post = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true } });
  revalidatePath("/admin/blog/comments");
  if (post) revalidatePath(`/blog/${post.slug}`);
}

export async function moderateComment(_previous: CommentState, formData: FormData): Promise<CommentState> {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const comment = await db.blogComment.findUnique({ where: { id } });
  if (!comment) return { error: "That comment no longer exists." };

  if (decision === "delete") {
    await db.blogComment.deleteMany({ where: { OR: [{ id }, { parentId: id }] } });
  } else if (decision === "approve" || decision === "hide") {
    await db.blogComment.update({ where: { id }, data: { status: decision === "approve" ? "APPROVED" : "HIDDEN" } });
  } else {
    return { error: "Unknown action." };
  }
  await audit({ actor: admin, action: `blog.comment-${decision}`, entity: "BlogComment", entityId: id, meta: { name: comment.name } });
  await refreshPost(comment.postId);
  return { ok: decision === "approve" ? "Approved: it's on the article." : decision === "hide" ? "Hidden from the article." : "Deleted." };
}

/** A reply from the team, shown under the comment as "Dominion House". It approves the comment too. */
export async function replyToComment(_previous: CommentState, formData: FormData): Promise<CommentState> {
  const admin = await requireAdmin([...BLOG_ROLES]);
  const parsed = z
    .object({ id: z.string().min(1), body: z.string().trim().min(2, "Write a reply first.").max(3000) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the reply." };

  const comment = await db.blogComment.findUnique({ where: { id: parsed.data.id } });
  if (!comment) return { error: "That comment no longer exists." };
  const parentId = comment.parentId ?? comment.id;

  await db.$transaction([
    db.blogComment.update({ where: { id: parentId }, data: { status: "APPROVED" } }),
    db.blogComment.create({
      data: { postId: comment.postId, parentId, name: admin.name, body: parsed.data.body, status: "APPROVED", isStaff: true },
    }),
  ]);
  await audit({ actor: admin, action: "blog.comment-reply", entity: "BlogComment", entityId: parentId });
  await refreshPost(comment.postId);
  return { ok: "Reply posted, and the comment is approved." };
}
