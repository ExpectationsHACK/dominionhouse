import type { Metadata } from "next";
import Link from "next/link";
import { moderateComment, replyToComment } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Eyebrow, Panel } from "@/components/ui";
import { Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { dateTimeLabel } from "@/lib/dates";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Comments", robots: { index: false } };

const FILTERS = [
  { key: "PENDING", label: "Waiting" },
  { key: "APPROVED", label: "Approved" },
  { key: "HIDDEN", label: "Hidden" },
] as const;

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin([...BLOG_ROLES]);
  const raw = (await searchParams).status;
  const status = raw === "APPROVED" || raw === "HIDDEN" ? raw : "PENDING";

  const [comments, counts] = await Promise.all([
    db.blogComment.findMany({
      where: { status, isStaff: false },
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      take: 100,
      include: {
        post: { select: { title: true, slug: true } },
      },
    }),
    db.blogComment.groupBy({ by: ["status"], where: { isStaff: false }, _count: true }),
  ]);
  const countOf = (key: string) => counts.find((row) => row.status === key)?._count ?? 0;
  const replies = await db.blogComment.findMany({
    where: { parentId: { in: comments.map((comment) => comment.id) }, isStaff: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <header>
        <Eyebrow>
          <Link href="/admin/blog" className="hover:text-ink">
            Blog
          </Link>{" "}
          / Comments
        </Eyebrow>
        <h1 className="display mt-2 text-5xl">Comments</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-70">
          Readers&apos; comments wait here until someone approves them. A reply from here shows under the comment as &ldquo;Dominion House&rdquo; and approves it.
        </p>
      </header>

      <nav aria-label="Filter comments" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter.key}
            href={filter.key === "PENDING" ? "/admin/blog/comments" : `/admin/blog/comments?status=${filter.key}`}
            aria-current={status === filter.key ? "page" : undefined}
            className={cn("border px-3.5 py-2 text-sm font-medium", status === filter.key ? "border-ink bg-ink text-white" : "border-ink/15 bg-paper text-ink hover:border-ink/40")}
          >
            {filter.label} <span className={status === filter.key ? "text-white/60" : "text-ink-45"}>{countOf(filter.key)}</span>
          </Link>
        ))}
      </nav>

      {comments.length === 0 ? (
        <Panel>
          <p className="px-5 py-14 text-center text-sm text-ink-45">{status === "PENDING" ? "Nothing waiting. You're all caught up." : "None here."}</p>
        </Panel>
      ) : (
        <ul className="space-y-4">
          {comments.map((comment) => (
            <li key={comment.id}>
              <Panel>
                <div className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {comment.name} <span className="font-normal text-ink-45">· {comment.email}</span>
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-45">
                        {dateTimeLabel.format(comment.createdAt)} · on{" "}
                        <a href={`/blog/${comment.post.slug}#comments`} target="_blank" rel="noopener" className="text-brass hover:underline">
                          {comment.post.title}
                        </a>
                      </p>
                    </div>
                    <Badge tone={comment.status === "APPROVED" ? "brass" : comment.status === "PENDING" ? "warn" : "neutral"}>
                      {comment.status === "PENDING" ? "waiting" : comment.status.toLowerCase()}
                    </Badge>
                  </div>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{comment.body}</p>

                  {replies
                    .filter((reply) => reply.parentId === comment.id)
                    .map((reply) => (
                      <div key={reply.id} className="border-l-2 border-brass pl-4 text-sm">
                        <p className="font-semibold text-brass">Dominion House ({reply.name})</p>
                        <p className="mt-1 whitespace-pre-line text-ink-70">{reply.body}</p>
                      </div>
                    ))}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {comment.status !== "APPROVED" ? <Decision id={comment.id} decision="approve" label="Approve" /> : null}
                    {comment.status !== "HIDDEN" ? <Decision id={comment.id} decision="hide" label="Hide" /> : null}
                    <Decision id={comment.id} decision="delete" label="Delete" danger />
                  </div>
                  <ActionForm action={replyToComment} className="border-t border-ink/10 pt-3">
                    <input type="hidden" name="id" value={comment.id} />
                    <Textarea name="body" rows={2} placeholder="Reply as Dominion House…" aria-label={`Reply to ${comment.name}`} />
                    <SubmitButton size="sm" pendingLabel="Posting…">
                      Reply and approve
                    </SubmitButton>
                  </ActionForm>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Decision({ id, decision, label, danger = false }: { id: string; decision: string; label: string; danger?: boolean }) {
  return (
    <ActionForm action={moderateComment} confirm={decision === "delete" ? "Delete this comment for good?" : undefined}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
      <SubmitButton size="sm" variant={decision === "approve" ? "brass" : "outline"} withArrow={false} pendingLabel="…" className={danger ? "text-danger" : undefined}>
        {label}
      </SubmitButton>
    </ActionForm>
  );
}
