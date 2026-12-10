import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink, Eyebrow } from "@/components/ui";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

async function unsubscribe(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  if (token) {
    await db.subscriber.updateMany({
      where: { token, status: { not: "UNSUBSCRIBED" } },
      data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
    });
  }
  redirect(`/blog/unsubscribe?token=${encodeURIComponent(token)}&done=1`);
}

/** Reached from the link at the foot of every newsletter. Unsubscribing takes one button. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token = "", done } = await searchParams;
  const subscriber = token ? await db.subscriber.findUnique({ where: { token }, select: { email: true, status: true } }) : null;
  const finished = Boolean(done) || subscriber?.status === "UNSUBSCRIBED";

  return (
    <section className="border-b border-ink/12 bg-sky">
      <div className="mx-auto max-w-2xl px-5 py-24 text-center sm:px-8 sm:py-32">
        <Eyebrow>The Dominion House blog</Eyebrow>
        {!subscriber ? (
          <>
            <h1 className="display mt-5 text-[clamp(2.5rem,8vw,5rem)]">Link not recognised</h1>
            <p className="mt-6 text-lg text-ink-70">Reply to any of our emails with &ldquo;unsubscribe&rdquo; and we&apos;ll take you off the list.</p>
          </>
        ) : finished ? (
          <>
            <h1 className="display mt-5 text-[clamp(2.5rem,8vw,5rem)]">You&apos;ve unsubscribed</h1>
            <p className="mt-6 text-lg text-ink-70">{subscriber.email} won&apos;t get any more articles from us. You&apos;re always welcome back.</p>
            <div className="mt-10 flex justify-center">
              <ButtonLink href="/blog" variant="outline">
                Back to the blog
              </ButtonLink>
            </div>
          </>
        ) : (
          <>
            <h1 className="display mt-5 text-[clamp(2.5rem,8vw,5rem)]">Unsubscribe?</h1>
            <p className="mt-6 text-lg text-ink-70">Stop sending new articles to {subscriber.email}.</p>
            <form action={unsubscribe} className="mt-10 flex justify-center">
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="cursor-pointer border border-ink bg-ink px-6 py-3.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:border-brass hover:bg-brass">
                Unsubscribe
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
