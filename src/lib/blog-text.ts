import { Marked, type Tokens } from "marked";

/**
 * Blog text helpers shared by the public pages and the admin writer (its live
 * preview runs in the browser), so nothing here may be server-only.
 */

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;

/** Suggested categories in the writer; any other is allowed. */
export const BLOG_CATEGORIES = ["Teaching", "Prayer", "Fresh Fire", "Spiritual Growth", "Testimonies", "News"];

/** "Walking in Dominion: Part 1!" → "walking-in-dominion-part-1" */
export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Markdown with the formatting stripped, for word counts and checks. */
export function plainText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordCount(markdown: string) {
  const text = plainText(markdown);
  return text ? text.split(" ").length : 0;
}

/** Minutes at 220 words a minute, at least one. */
export function readingMinutes(markdown: string) {
  return Math.max(1, Math.round(wordCount(markdown) / 220));
}

export type Heading = { id: string; text: string; level: 2 | 3 };

const SAFE_HREF = /^(https?:|mailto:|tel:|\/|#)/i;

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Markdown → HTML for an article. Raw HTML in the text is shown as text (never
 * run), links only go to web, mail, phone or on-site addresses, outside links
 * open in a new tab, images load lazily, and h2/h3 get ids for the contents list.
 */
export function renderArticle(markdown: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const used = new Map<string, number>();
  const marked = new Marked({ gfm: true, breaks: false });

  marked.use({
    renderer: {
      html({ text }: Tokens.HTML | Tokens.Tag) {
        return escapeHtml(text);
      },
      heading({ tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        // h1 belongs to the page title, so an article's "#" becomes an h2.
        const level = Math.min(4, Math.max(2, depth));
        const text = inner.replace(/<[^>]+>/g, "");
        let id = slugify(text) || "section";
        const seen = used.get(id) ?? 0;
        used.set(id, seen + 1);
        if (seen) id = `${id}-${seen + 1}`;
        if (level === 2 || level === 3) headings.push({ id, text, level });
        return `<h${level} id="${id}">${inner}</h${level}>\n`;
      },
      link({ href, title, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        if (!SAFE_HREF.test(href.trim())) return inner;
        const external = /^https?:/i.test(href) && !/^https?:\/\/(www\.)?dominionhouse\.org/i.test(href);
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        const rel = external ? ` target="_blank" rel="noopener noreferrer"` : "";
        return `<a href="${escapeHtml(href)}"${titleAttr}${rel}>${inner}</a>`;
      },
      image({ href, title, text }: Tokens.Image) {
        if (!/^(https?:|\/)/i.test(href.trim())) return escapeHtml(text);
        const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : "";
        return `<figure><img src="${escapeHtml(href)}" alt="${escapeHtml(text)}" loading="lazy" decoding="async" />${caption}</figure>`;
      },
    },
  });

  const html = marked.parse(markdown, { async: false });
  return { html, headings };
}

export type SeoCheck = { label: string; ok: boolean; tip: string };

/** The writer's SEO checklist: what a search engine and a reader both need. */
export function seoChecks(post: {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  seoTitle?: string;
  seoDescription?: string;
  focusKeyword?: string;
  coverImageUrl?: string;
  coverImageAlt?: string;
}, otherTitles: string[] = []): SeoCheck[] {
  const title = (post.seoTitle || post.title).trim();
  const description = (post.seoDescription || post.excerpt).trim();
  const keyword = (post.focusKeyword ?? "").trim().toLowerCase();
  const words = wordCount(post.body);
  const firstParagraph = plainText(post.body.split(/\n\s*\n/).find((p) => p.trim() && !p.trim().startsWith("#")) ?? "").toLowerCase();
  const hasKeyword = (value: string) => Boolean(keyword) && value.toLowerCase().includes(keyword);

  const checks: SeoCheck[] = [
    {
      label: `Search title is 30–${SEO_TITLE_MAX} characters (now ${title.length})`,
      ok: title.length >= 30 && title.length <= SEO_TITLE_MAX,
      tip: "Google shows about 60 characters; longer titles are cut off.",
    },
    {
      label: `Description is 70–${SEO_DESCRIPTION_MAX} characters (now ${description.length})`,
      ok: description.length >= 70 && description.length <= SEO_DESCRIPTION_MAX,
      tip: "This is the grey text under the link in search results.",
    },
    {
      label: `At least 300 words (now ${words})`,
      ok: words >= 300,
      tip: "Short pages rarely rank. 600–1,500 words is a good range for teaching.",
    },
    {
      label: "Has section headings (##)",
      ok: /^##\s/m.test(post.body),
      tip: "Headings help readers skim and give search engines the outline.",
    },
    {
      label: "Cover image with a description (alt text)",
      ok: Boolean(post.coverImageUrl?.trim() && post.coverImageAlt?.trim()),
      tip: "Shown when the article is shared on WhatsApp and social media, and read aloud by screen readers.",
    },
    {
      label: "Every picture in the article is described",
      ok: !/!\[\s*\]\(/.test(post.body),
      tip: "Write what the picture shows between the square brackets: ![Worship at Fresh Fire](…)",
    },
    {
      label: "No other article has this title",
      ok: !otherTitles.some((other) => other.trim().toLowerCase() === post.title.trim().toLowerCase()),
      tip: "Two pages with the same title compete with each other in search.",
    },
    {
      label: "Links to another page on the site",
      ok: /\]\((\/|https?:\/\/(www\.)?dominionhouse\.org)/i.test(post.body),
      tip: "e.g. [register for Fresh Fire](/camp/register). Keeps readers on the site.",
    },
  ];

  if (keyword) {
    checks.push(
      { label: "Focus phrase is in the search title", ok: hasKeyword(title), tip: "Put it near the start if it reads naturally." },
      { label: "Focus phrase is in the description", ok: hasKeyword(description), tip: "Google bolds the words people searched for." },
      { label: "Focus phrase is in the first paragraph", ok: hasKeyword(firstParagraph), tip: "Tell readers early what the article is about." },
      {
        label: "Focus phrase is in a section heading",
        ok: post.body.split(/\r?\n/).some((line) => /^#{2,3}\s/.test(line) && hasKeyword(line)),
        tip: "Use it (or close to it) in at least one ## heading.",
      },
      {
        label: "Focus phrase is in the web address",
        ok: post.slug.includes(slugify(keyword)),
        tip: "Short addresses with the main words do best.",
      },
    );
  } else {
    checks.push({ label: "Focus phrase chosen", ok: false, tip: "The words you'd like people to search to find this article." });
  }
  return checks;
}

/** Cuts text to `max` characters at a word break, with an ellipsis, for meta descriptions. */
export function trimText(text: string, max = SEO_DESCRIPTION_MAX) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[\s,;:.–-]+$/, "");
  return `${atWord}…`;
}

/** The address of a category page: "Fresh Fire" → /blog/category/fresh-fire */
export const categoryPath = (name: string) => `/blog/category/${slugify(name)}`;
