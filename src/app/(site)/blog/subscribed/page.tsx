import type { Metadata } from "next";
import { ButtonLink, Eyebrow } from "@/components/ui";

export const metadata: Metadata = { title: "Subscribed", robots: { index: false, follow: false } };

export default async function SubscribedPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const invalid = (await searchParams).status === "invalid";
  return (
    <section className="border-b border-ink/12 bg-sky">
      <div className="mx-auto max-w-2xl px-5 py-24 text-center sm:px-8 sm:py-32">
        <Eyebrow>The Dominion House blog</Eyebrow>
        <h1 className="display rise-in mt-5 text-[clamp(2.5rem,8vw,5rem)]">{invalid ? "That link has expired" : "You're subscribed"}</h1>
        <p className="mt-6 text-lg leading-relaxed text-ink-70">
          {invalid
            ? "It may have been used already. Subscribe again from any article and we'll send a fresh link."
            : "Thank you. Every new article will come straight to your inbox, and we've sent a welcome email with a few to start with."}
        </p>
        <div className="mt-10 flex justify-center">
          <ButtonLink href="/blog" variant="brass">
            Read the blog
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
