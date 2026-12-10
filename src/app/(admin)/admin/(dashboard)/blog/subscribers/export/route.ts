import { requireAdmin } from "@/lib/auth";
import { BLOG_ROLES } from "@/lib/blog";
import { toDateInput } from "@/lib/dates";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Every subscriber as CSV (?status=ACTIVE for just the active ones). */
export async function GET(request: Request) {
  await requireAdmin([...BLOG_ROLES]);
  const status = new URL(request.url).searchParams.get("status");
  const rows = await db.subscriber.findMany({
    where: status === "ACTIVE" || status === "PENDING" || status === "UNSUBSCRIBED" ? { status } : {},
    orderBy: { createdAt: "asc" },
  });
  const lines = [
    ["Email", "Name", "Status", "Signed up from", "Signed up", "Confirmed", "Unsubscribed"].map(csvCell).join(","),
    ...rows.map((row) => [row.email, row.name, row.status, row.source, row.createdAt, row.confirmedAt, row.unsubscribedAt].map(csvCell).join(",")),
  ];
  return new Response(`﻿${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="blog-subscribers-${toDateInput(new Date())}.csv"`,
    },
  });
}
