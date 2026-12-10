import { NextResponse } from "next/server";
import { appUrl } from "@/lib/camp";
import { db } from "@/lib/db";

/**
 * One-click unsubscribe (RFC 8058): Gmail, Apple Mail and others POST here from
 * their own "Unsubscribe" button. A plain visit is sent to the page with a
 * button instead, so link scanners can't unsubscribe anyone by following it.
 */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (token) {
    await db.subscriber.updateMany({
      where: { token, status: { not: "UNSUBSCRIBED" } },
      data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
    });
  }
  return new NextResponse(null, { status: 200 });
}

export function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return NextResponse.redirect(appUrl(`/blog/unsubscribe?token=${encodeURIComponent(token)}`), 303);
}
