import "server-only";
import { randomBytes } from "node:crypto";
import { appUrl } from "@/lib/camp";
import { readingMinutes, renderArticle } from "@/lib/blog-text";
import { db } from "@/lib/db";
import { EMAIL_REPLY_TO, emailMode, resend, sendEmail } from "@/lib/email/send";

/**
 * The blog's newsletter: double opt-in subscriptions, the confirmation email,
 * and each article sent to every active subscriber with a one-click
 * unsubscribe. Every send is written to the email outbox (EmailLog). With no
 * Resend key (local work, the mock preview) nothing leaves the building.
 */

const FROM = process.env.BLOG_EMAIL_FROM?.trim() || "Dominion House <blog@dominionhouse.org>";
const BATCH = 100; // Resend's batch limit

const INK = "#0b0b0c";
const BLUE = "#0b57de";
const BONE = "#eef7ff";

export const newSubscriberToken = () => randomBytes(24).toString("base64url");

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const confirmUrl = (token: string) => appUrl(`/api/blog/confirm?token=${encodeURIComponent(token)}`);
export const unsubscribeUrl = (token: string) => appUrl(`/blog/unsubscribe?token=${encodeURIComponent(token)}`);
/** The address mail apps POST to for one-click unsubscribe (RFC 8058). */
const oneClickUrl = (token: string) => appUrl(`/api/blog/unsubscribe?token=${encodeURIComponent(token)}`);

function unsubscribeHeaders(token: string) {
  return {
    "List-Unsubscribe": `<${oneClickUrl(token)}>, <mailto:${EMAIL_REPLY_TO}?subject=Unsubscribe>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

function shell(inner: string, preheader: string, footer: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${BONE};font-family:Georgia,'Times New Roman',serif;color:${INK};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BONE};padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid rgba(11,11,12,.1);">
<tr><td style="padding:22px 32px;border-bottom:1px solid rgba(11,11,12,.08);">
  <a href="${appUrl("/blog")}" style="text-decoration:none;color:${BLUE};font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;">Dominion House</a>
</td></tr>
<tr><td style="padding:32px 32px 36px;">${inner}</td></tr>
<tr><td style="padding:22px 32px;background:${BONE};font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#5c5c63;">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 6px;"><tr><td style="background:${BLUE};">
  <a href="${href}" style="display:inline-block;padding:14px 24px;color:#fff;text-decoration:none;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">${label}</a>
</td></tr></table>`;
}

/** The article's HTML with inline styles, since mail apps ignore style sheets. */
function emailBody(markdown: string) {
  const sans = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
  return renderArticle(markdown)
    .html.replace(/<h2 id="[^"]*">/g, `<h2 style="${sans}margin:30px 0 10px;font-size:22px;line-height:1.25;color:${INK};">`)
    .replace(/<h3 id="[^"]*">/g, `<h3 style="${sans}margin:24px 0 8px;font-size:18px;line-height:1.3;color:${INK};">`)
    .replace(/<h4 id="[^"]*">/g, `<h4 style="${sans}margin:20px 0 8px;font-size:16px;color:${INK};">`)
    .replace(/<p>/g, `<p style="margin:0 0 18px;font-size:18px;line-height:1.65;color:#2f2f35;">`)
    .replace(/<a /g, `<a style="color:${BLUE};text-decoration:underline;" `)
    .replace(/<blockquote>/g, `<blockquote style="margin:22px 0;padding:2px 0 2px 18px;border-left:3px solid ${BLUE};font-style:italic;color:${INK};">`)
    .replace(/<ul>/g, `<ul style="margin:0 0 18px;padding-left:22px;font-size:18px;line-height:1.6;color:#2f2f35;">`)
    .replace(/<ol>/g, `<ol style="margin:0 0 18px;padding-left:22px;font-size:18px;line-height:1.6;color:#2f2f35;">`)
    .replace(/<li>/g, `<li style="margin:0 0 6px;">`)
    .replace(/<figure>/g, `<figure style="margin:22px 0;">`)
    .replace(/<img /g, `<img style="display:block;width:100%;height:auto;border:0;" `)
    .replace(/<figcaption>/g, `<figcaption style="${sans}margin-top:8px;font-size:13px;color:#74747c;">`)
    .replace(/<hr>/g, `<hr style="border:0;border-top:1px solid rgba(11,11,12,.12);margin:28px 0;">`);
}

// ── subscribing ─────────────────────────────────────────────────────────────

export async function sendConfirmation(subscriber: { email: string; name: string | null; token: string }) {
  const hello = subscriber.name ? `Hi ${esc(subscriber.name.split(" ")[0]!)},` : "Hi,";
  const html = shell(
    `<h1 style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;margin:0 0 16px;font-size:26px;line-height:1.2;">Confirm your subscription</h1>
<p style="margin:0 0 16px;font-size:18px;line-height:1.6;color:#2f2f35;">${hello} thank you for subscribing to the Dominion House blog. Tap below to confirm, and new articles will come straight to your inbox.</p>
${button(confirmUrl(subscriber.token), "Confirm subscription")}
<p style="margin:18px 0 0;font-size:14px;line-height:1.6;color:#74747c;">Didn't ask for this? Ignore this email and you won't hear from us.</p>`,
    "One tap to confirm your subscription.",
    "You're getting this because this address was entered at dominionhouse.org/blog.",
  );
  return sendEmail({ to: subscriber.email, subject: "Confirm your subscription to the Dominion House blog", html, template: "blog-confirm", from: FROM });
}

export async function sendWelcome(subscriber: { email: string; token: string }) {
  const latest = await db.blogPost.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: new Date() } },
    orderBy: { publishedAt: "desc" },
    take: 3,
    select: { slug: true, title: true, excerpt: true },
  });
  const list = latest
    .map(
      (post) =>
        `<p style="margin:0 0 16px;font-size:17px;line-height:1.5;"><a href="${appUrl(`/blog/${post.slug}`)}" style="color:${BLUE};font-weight:bold;text-decoration:none;">${esc(post.title)}</a><br><span style="color:#5c5c63;font-size:15px;">${esc(post.excerpt)}</span></p>`,
    )
    .join("");
  const html = shell(
    `<h1 style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;margin:0 0 16px;font-size:26px;line-height:1.2;">You're subscribed</h1>
<p style="margin:0 0 22px;font-size:18px;line-height:1.6;color:#2f2f35;">Welcome. Every new article from Dominion House will arrive here. Just reply if you'd like to say hello or ask for prayer.</p>
${list ? `<p style="margin:0 0 14px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#74747c;">Start here</p>${list}` : ""}`,
    "Welcome to the Dominion House blog.",
    `You subscribed at dominionhouse.org/blog. <a href="${unsubscribeUrl(subscriber.token)}" style="color:#5c5c63;">Unsubscribe</a>`,
  );
  return sendEmail({ to: subscriber.email, subject: "Welcome to the Dominion House blog", html, template: "blog-welcome", from: FROM, headers: unsubscribeHeaders(subscriber.token) });
}

// ── sending an article ──────────────────────────────────────────────────────

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  authorName: string;
  allowComments: boolean;
};

/** The article as subscribers get it (token null: a preview, without the unsubscribe link). */
export function articleEmail(post: Post, token: string | null) {
  const url = appUrl(`/blog/${post.slug}`);
  const cover = post.coverImageUrl
    ? `<img src="${esc(new URL(post.coverImageUrl, appUrl("/")).toString())}" alt="${esc(post.coverImageAlt ?? "")}" width="556" style="display:block;width:100%;height:auto;border:0;margin:0 0 26px;">`
    : "";
  const inner = `${cover}<h1 style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;margin:0 0 12px;font-size:30px;line-height:1.15;letter-spacing:-.02em;"><a href="${url}" style="color:${INK};text-decoration:none;">${esc(post.title)}</a></h1>
<p style="margin:0 0 14px;font-size:19px;line-height:1.5;color:#5c5c63;">${esc(post.excerpt)}</p>
<p style="margin:0 0 26px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;color:#74747c;">${esc(post.authorName)} · ${readingMinutes(post.body)} min read · <a href="${url}" style="color:${BLUE};">Read on the site</a></p>
${emailBody(post.body)}
${button(`${url}#respond`, post.allowComments ? "Like and comment" : "Read on the site")}`;
  const footer = token
    ? `You're receiving this because you subscribed to the Dominion House blog. <a href="${unsubscribeUrl(token)}" style="color:#5c5c63;">Unsubscribe</a>`
    : "Test send: this is how subscribers will see the article.";
  return shell(inner, post.excerpt, footer);
}

/** One copy to a staff member, so they can check the article before it goes out. */
export async function sendTestNewsletter(post: Post, to: string) {
  return sendEmail({ to, subject: `[Test] ${post.title}`, html: articleEmail(post, null), template: "blog-newsletter-test", from: FROM });
}

/**
 * Emails the article to every active subscriber, a hundred at a time, and
 * stamps the article so it can't go out twice. Returns how many were sent.
 */
export async function sendNewsletter(post: Post): Promise<{ sent: number; failed: number }> {
  const subscribers = await db.subscriber.findMany({ where: { status: "ACTIVE" }, select: { email: true, token: true } });
  const subject = post.title;
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < subscribers.length; i += BATCH) {
    const chunk = subscribers.slice(i, i + BATCH);
    let status: "SENT" | "FAILED" = "SENT";
    let error: string | null = null;
    let ids: string[] = [];

    if (resend) {
      try {
        const result = await resend.batch.send(
          chunk.map((subscriber) => ({
            from: FROM,
            replyTo: EMAIL_REPLY_TO,
            to: subscriber.email,
            subject,
            html: articleEmail(post, subscriber.token),
            headers: unsubscribeHeaders(subscriber.token),
          })),
        );
        if (result.error) throw new Error(result.error.message);
        ids = result.data?.data.map((item) => item.id) ?? [];
      } catch (caught) {
        status = "FAILED";
        error = caught instanceof Error ? caught.message : "Unknown email failure";
        console.error(`[newsletter:failed] batch ${i / BATCH + 1}, ${error}`);
      }
    } else {
      console.info(`[email:console] newsletter "${subject}" → ${chunk.length} subscribers`);
    }

    await db.emailLog.createMany({
      data: chunk.map((subscriber, index) => ({
        to: subscriber.email,
        subject,
        template: "blog-newsletter",
        status,
        error,
        sentAt: status === "SENT" ? new Date() : null,
        providerId: resend ? (ids[index] ?? null) : "console",
      })),
    });
    if (status === "SENT") sent += chunk.length;
    else failed += chunk.length;
  }

  await db.blogPost.update({ where: { id: post.id }, data: { emailedAt: new Date(), emailedCount: sent } });
  return { sent, failed };
}

export const newsletterIsLive = () => emailMode === "live";
