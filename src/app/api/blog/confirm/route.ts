import { after } from "next/server";
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/camp";
import { db } from "@/lib/db";
import { sendWelcome } from "@/lib/newsletter";

/** The link in the confirmation email: turns a sign-up into an active subscription. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const subscriber = token ? await db.subscriber.findUnique({ where: { token } }) : null;
  if (!subscriber) return NextResponse.redirect(appUrl("/blog/subscribed?status=invalid"), 303);

  if (subscriber.status !== "ACTIVE") {
    await db.subscriber.update({
      where: { id: subscriber.id },
      data: { status: "ACTIVE", confirmedAt: new Date(), unsubscribedAt: null },
    });
    after(() => sendWelcome(subscriber).then(() => undefined));
  }
  return NextResponse.redirect(appUrl("/blog/subscribed"), 303);
}
