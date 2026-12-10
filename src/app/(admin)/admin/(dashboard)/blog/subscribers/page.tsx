import type { Metadata } from "next";
import Link from "next/link";
import { addSubscribers, removeSubscriber } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { TableEmpty, TableWrap, Td, Th } from "@/components/admin/table";
import { Badge, ButtonLink, Eyebrow, Panel, PanelHeader, Stat } from "@/components/ui";
import { Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { daysAgo } from "@/lib/bootcamp";
import { dateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Subscribers", robots: { index: false } };

const PAGE = 50;
const FILTERS = [
  { key: "", label: "All" },
  { key: "ACTIVE", label: "Active" },
  { key: "PENDING", label: "Not confirmed" },
  { key: "UNSUBSCRIBED", label: "Unsubscribed" },
] as const;
const TONE = { ACTIVE: "brass", PENDING: "warn", UNSUBSCRIBED: "neutral" } as const;
const LABEL = { ACTIVE: "active", PENDING: "not confirmed", UNSUBSCRIBED: "unsubscribed" } as const;

export default async function SubscribersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  await requireAdmin([...BLOG_ROLES]);
  const { status = "", q = "", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const where: Prisma.SubscriberWhereInput = {
    ...(status === "ACTIVE" || status === "PENDING" || status === "UNSUBSCRIBED" ? { status } : {}),
    ...(q.trim() ? { OR: [{ email: { contains: q.trim(), mode: "insensitive" } }, { name: { contains: q.trim(), mode: "insensitive" } }] } : {}),
  };
  const monthAgo = daysAgo(30);

  const [rows, total, active, pending, unsubscribed, newThisMonth, leftThisMonth, topSources] = await Promise.all([
    db.subscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    db.subscriber.count({ where }),
    db.subscriber.count({ where: { status: "ACTIVE" } }),
    db.subscriber.count({ where: { status: "PENDING" } }),
    db.subscriber.count({ where: { status: "UNSUBSCRIBED" } }),
    db.subscriber.count({ where: { status: "ACTIVE", confirmedAt: { gte: monthAgo } } }),
    db.subscriber.count({ where: { unsubscribedAt: { gte: monthAgo } } }),
    db.subscriber.groupBy({ by: ["source"], where: { status: "ACTIVE" }, _count: true, orderBy: { _count: { source: "desc" } }, take: 6 }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (changes: Record<string, string | number>) => {
    const query = new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) });
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value === 1) query.delete(key);
      else query.set(key, String(value));
    }
    return `/admin/blog/subscribers${query.size ? `?${query}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>
            <Link href="/admin/blog" className="hover:text-ink">
              Blog
            </Link>{" "}
            / Subscribers
          </Eyebrow>
          <h1 className="display mt-2 text-5xl">Subscribers</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-70">
            People who get new articles by email. They sign up on the blog and confirm from their inbox; every email has an unsubscribe link.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/admin/blog/subscribers/export?status=ACTIVE" variant="outline" size="sm">
            Download active (CSV)
          </ButtonLink>
          <ButtonLink href="/admin/blog/subscribers/export" variant="ghost" size="sm">
            Download all
          </ButtonLink>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active" value={active} hint="Get every new article" tone="brass" />
        <Stat label="New in 30 days" value={newThisMonth} hint={leftThisMonth ? `${leftThisMonth} unsubscribed in 30 days` : "No one left this month"} />
        <Stat label="Not confirmed" value={pending} hint="Signed up, haven't tapped the link" />
        <Stat label="Unsubscribed" value={unsubscribed} hint="Never emailed again" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Filter subscribers" className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => (
                <Link
                  key={filter.key}
                  href={href({ status: filter.key, page: 1 })}
                  aria-current={status === filter.key ? "page" : undefined}
                  className={cn("border px-3.5 py-2 text-sm font-medium", status === filter.key ? "border-ink bg-ink text-white" : "border-ink/15 bg-paper text-ink hover:border-ink/40")}
                >
                  {filter.label}
                </Link>
              ))}
            </nav>
            <form action="/admin/blog/subscribers" className="flex gap-2">
              {status ? <input type="hidden" name="status" value={status} /> : null}
              <Input name="q" defaultValue={q} placeholder="Search email or name" className="w-56 py-2" aria-label="Search subscribers" />
            </form>
          </div>

          <TableWrap>
            <thead>
              <tr>
                <Th>Email</Th>
                <Th>Status</Th>
                <Th>Signed up from</Th>
                <Th>Signed up</Th>
                <Th align="right"> </Th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <TableEmpty colSpan={5} message={q || status ? "No one matches." : "No subscribers yet. The subscribe boxes are on the blog and under every article."} />
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-t border-ink/10">
                    <Td>
                      <span className="font-medium">{row.email}</span>
                      {row.name ? <span className="block text-xs text-ink-45">{row.name}</span> : null}
                    </Td>
                    <Td>
                      <Badge tone={TONE[row.status]}>{LABEL[row.status]}</Badge>
                    </Td>
                    <Td className="max-w-[220px] truncate text-ink-70">{row.source ?? "Unknown"}</Td>
                    <Td className="whitespace-nowrap text-ink-45">{dateOnly.format(row.createdAt)}</Td>
                    <Td align="right">
                      <ActionForm action={removeSubscriber} confirm={`Remove ${row.email} completely? (To stop emails but keep the record, they can unsubscribe.)`}>
                        <input type="hidden" name="id" value={row.id} />
                        <SubmitButton size="sm" variant="ghost" withArrow={false} pendingLabel="…" className="text-danger">
                          Remove
                        </SubmitButton>
                      </ActionForm>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </TableWrap>

          {pages > 1 ? (
            <nav aria-label="Pages" className="flex items-center justify-between text-sm">
              {page > 1 ? <Link href={href({ page: page - 1 })} className="font-semibold text-brass">← Newer</Link> : <span />}
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-45">
                Page {page} of {pages} · {total} people
              </span>
              {page < pages ? <Link href={href({ page: page + 1 })} className="font-semibold text-brass">Older →</Link> : <span />}
            </nav>
          ) : null}
        </div>

        <div className="space-y-6">
          <Panel>
            <PanelHeader title="Add people" description="For people who asked in person or on WhatsApp. They're active at once, with no confirmation email." />
            <div className="p-5">
              <ActionForm action={addSubscribers}>
                <Field label="Email addresses" htmlFor="emails" hint="One per line, or separated by commas. Anyone who unsubscribed is left alone.">
                  <Textarea id="emails" name="emails" rows={6} placeholder={"ada@example.com\nchidi@example.com"} />
                </Field>
                <SubmitButton className="w-full" pendingLabel="Adding…">
                  Add subscribers
                </SubmitButton>
              </ActionForm>
            </div>
          </Panel>

          {topSources.length ? (
            <Panel>
              <PanelHeader title="Where active subscribers signed up" />
              <ul className="divide-y divide-ink/10">
                {topSources.map((row) => (
                  <li key={row.source ?? "unknown"} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <span className="truncate text-ink-70">{row.source ?? "Unknown"}</span>
                    <span className="font-mono text-xs">{row._count}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
