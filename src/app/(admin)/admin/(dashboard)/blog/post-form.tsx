"use client";

import { startTransition as startDelete, useActionState, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { deletePost, savePost, type PostState } from "./actions";
import { Notice, Panel, PanelHeader } from "@/components/ui";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import {
  BLOG_CATEGORIES,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  readingMinutes,
  renderArticle,
  seoChecks,
  slugify,
  wordCount,
} from "@/lib/blog-text";
import { cn } from "@/lib/utils";

export type PostFormValues = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImageUrl: string;
  coverImageAlt: string;
  category: string;
  tags: string;
  authorName: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  featured: boolean;
  allowComments: boolean;
  status: "DRAFT" | "PUBLISHED";
  /** YYYY-MM-DDTHH:mm in Lagos time, or "". */
  publishedAt: string;
};

const SITE_HOST = "dominionhouse.org";

/** What the writer shows about readers and the newsletter for a saved article. */
export type PostReach = {
  subscribers: number;
  views: number;
  likes: number;
  comments: number;
  pendingComments: number;
  /** ISO date it went out as a newsletter, and to how many (null while sending). */
  emailedAt: string | null;
  emailedCount: number | null;
  adminEmail: string;
};

/**
 * The article writer. Fields that feed the preview and the SEO checks are
 * controlled; the form is submitted by hand (as KeepValuesForm does) so a
 * refused save never clears what was typed.
 */
export function PostForm({
  initial,
  categories,
  canDelete,
  otherTitles,
  reach,
}: {
  initial: PostFormValues;
  categories: string[];
  canDelete: boolean;
  otherTitles: string[];
  reach: PostReach;
}) {
  const [state, formAction] = useActionState<PostState, FormData>(savePost, {});
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const set = <K extends keyof PostFormValues>(key: K, value: PostFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  const checks = useMemo(() => seoChecks(values, otherTitles), [values, otherTitles]);
  const passed = checks.filter((check) => check.ok).length;
  const preview = useMemo(() => (tab === "preview" ? renderArticle(values.body).html : ""), [tab, values.body]);
  const searchTitle = values.seoTitle || values.title || "Article title";
  const searchDescription = values.seoDescription || values.excerpt || "The summary shows here.";
  const published = initial.status === "PUBLISHED";

  /** Wraps the selection (or inserts at the cursor) in the body box. */
  function format(before: string, after = "", placeholder = "") {
    const box = bodyRef.current;
    if (!box) return;
    const { selectionStart: start, selectionEnd: end, value } = box;
    const chosen = value.slice(start, end) || placeholder;
    const next = value.slice(0, start) + before + chosen + after + value.slice(end);
    set("body", next);
    requestAnimationFrame(() => {
      box.focus();
      box.setSelectionRange(start + before.length, start + before.length + chosen.length);
    });
  }
  function linePrefix(prefix: string) {
    const box = bodyRef.current;
    if (!box) return;
    const lineStart = box.value.lastIndexOf("\n", box.selectionStart - 1) + 1;
    set("body", box.value.slice(0, lineStart) + prefix + box.value.slice(lineStart));
    requestAnimationFrame(() => {
      box.focus();
      box.setSelectionRange(box.selectionStart + prefix.length, box.selectionStart + prefix.length);
    });
  }

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const formData = new FormData(event.currentTarget, submitter);
        startTransition(() => formAction(formData));
      }}
      className="grid gap-6 xl:grid-cols-[1fr_380px]"
    >
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}

      <div className="min-w-0 space-y-6">
        {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
        {state.ok ? <Notice tone="success">{state.ok}</Notice> : null}

        <Panel>
          <div className="space-y-4 p-5">
            <Field label="Title" htmlFor="title" required>
              <Input
                id="title"
                name="title"
                required
                value={values.title}
                placeholder="How to build a consistent prayer life"
                className="text-xl font-semibold"
                onChange={(event) => {
                  const title = event.target.value;
                  setValues((current) => ({ ...current, title, slug: slugTouched ? current.slug : slugify(title) }));
                }}
              />
            </Field>
            <Field
              label="Web address"
              htmlFor="slug"
              required
              hint={published ? "Changing this breaks links people have already shared." : "Short, lower case, the main words of the title."}
            >
              <div className="flex items-stretch">
                <span className="flex items-center border border-r-0 border-ink/20 bg-ink/5 px-3 font-mono text-xs text-ink-45">/blog/</span>
                <Input
                  id="slug"
                  name="slug"
                  required
                  value={values.slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    set("slug", event.target.value.toLowerCase().replace(/\s+/g, "-"));
                  }}
                  onBlur={() => set("slug", slugify(values.slug))}
                  className="font-mono text-sm"
                />
              </div>
            </Field>
            <Field label="Summary" htmlFor="excerpt" required hint={`Shown on the blog page and under the title. ${values.excerpt.length}/320`}>
              <Textarea id="excerpt" name="excerpt" rows={3} required maxLength={320} value={values.excerpt} onChange={(event) => set("excerpt", event.target.value)} />
            </Field>
          </div>
        </Panel>

        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-5 py-3">
            <div className="flex gap-1" role="tablist">
              {(["write", "preview"] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={tab === name}
                  onClick={() => setTab(name)}
                  className={cn("cursor-pointer px-3 py-1.5 text-sm font-semibold capitalize", tab === name ? "bg-ink text-white" : "text-ink-70 hover:bg-ink/6")}
                >
                  {name}
                </button>
              ))}
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-45">
              {wordCount(values.body)} words · {readingMinutes(values.body)} min read
            </p>
          </div>

          <div className={tab === "write" ? "block" : "hidden"}>
            <div className="flex flex-wrap gap-1 border-b border-ink/10 px-4 py-2" aria-label="Formatting">
              <ToolButton label="Section heading" onClick={() => linePrefix("## ")}>H2</ToolButton>
              <ToolButton label="Smaller heading" onClick={() => linePrefix("### ")}>H3</ToolButton>
              <ToolButton label="Bold" onClick={() => format("**", "**", "bold text")}><b>B</b></ToolButton>
              <ToolButton label="Italic" onClick={() => format("*", "*", "italic text")}><i>I</i></ToolButton>
              <ToolButton label="Link" onClick={() => format("[", "](/camp)", "link text")}>Link</ToolButton>
              <ToolButton label="Bullet list" onClick={() => linePrefix("- ")}>• List</ToolButton>
              <ToolButton label="Numbered list" onClick={() => linePrefix("1. ")}>1. List</ToolButton>
              <ToolButton label="Quote or scripture" onClick={() => linePrefix("> ")}>“ Quote</ToolButton>
              <ToolButton label="Image" onClick={() => format("![", "](https://)", "describe the image")}>Image</ToolButton>
            </div>
            <textarea
              ref={bodyRef}
              id="body"
              name="body"
              required
              value={values.body}
              onChange={(event) => set("body", event.target.value)}
              rows={24}
              placeholder={"Start with a paragraph that says what the article is about.\n\n## A section heading\n\nText, **bold**, *italic*, [a link](/events).\n\n> A scripture or quote."}
              className="block min-h-[480px] w-full resize-y border-0 bg-paper px-5 py-4 font-mono text-[14px] leading-relaxed text-ink focus:outline-none"
            />
            <p className="border-t border-ink/10 px-5 py-2.5 text-xs text-ink-45">
              Written in Markdown: a blank line starts a new paragraph, <code>##</code> starts a section heading, <code>&gt;</code> a quote.
            </p>
          </div>
          {tab === "preview" ? (
            <div className="px-5 py-8 sm:px-10">
              {values.body.trim() ? <div className="article-body" dangerouslySetInnerHTML={{ __html: preview }} /> : <p className="text-sm text-ink-45">Nothing written yet.</p>}
            </div>
          ) : null}
        </Panel>
      </div>

      <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
        <Panel>
          <PanelHeader
            title={published ? "Published" : "Draft"}
            description={published ? "Live on the blog. Saving updates it straight away." : "Only staff can see drafts."}
          />
          <div className="space-y-3 p-5">
            <Field label="Publish date" htmlFor="publishedAt" hint="Lagos time. Leave empty to use the moment you publish; a future date schedules it.">
              <Input id="publishedAt" name="publishedAt" type="datetime-local" value={values.publishedAt} onChange={(event) => set("publishedAt", event.target.value)} />
            </Field>
            <Checkbox name="featured" checked={values.featured} onChange={(event) => set("featured", event.target.checked)} label="Feature at the top of the blog" description="Replaces the current featured article." />
            <Checkbox
              name="allowComments"
              checked={values.allowComments}
              onChange={(event) => set("allowComments", event.target.checked)}
              label="Allow comments"
              description="Readers' comments wait for approval under Blog › Comments."
            />
            {!reach.emailedAt ? (
              <Checkbox
                name="emailSubscribers"
                defaultChecked={!published}
                label={published ? `Email it to ${reach.subscribers} subscribers when I press Update` : `Email it to ${reach.subscribers} subscribers when I publish`}
                description="Each article can only be emailed once. Scheduled articles: send it once they're live."
              />
            ) : null}
            <div className="grid gap-2 pt-1">
              <SaveButton intent="publish" pending={pending} className="bg-brass text-white hover:bg-ink">
                {published ? "Update live article" : "Publish"}
              </SaveButton>
              {!published ? (
                <SaveButton intent="draft" pending={pending} className="border border-ink/25 text-ink hover:bg-ink hover:text-white">
                  Save draft
                </SaveButton>
              ) : (
                <SaveButton intent="unpublish" pending={pending} className="border border-ink/25 text-ink hover:bg-ink hover:text-white">
                  Unpublish (back to draft)
                </SaveButton>
              )}
            </div>
            {initial.id ? (
              <button
                type="submit"
                name="intent"
                value="test"
                disabled={pending}
                className="w-full cursor-pointer border border-dashed border-ink/25 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-70 hover:border-ink hover:text-ink disabled:opacity-50"
              >
                Send me a test email ({reach.adminEmail})
              </button>
            ) : null}
            {initial.id ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm">
                <a href={`/admin/blog/${initial.id}/preview`} target="_blank" rel="noopener" className="font-semibold text-brass hover:text-ink">
                  Preview saved version ↗
                </a>
                <a href={`/admin/blog/${initial.id}/email`} target="_blank" rel="noopener" className="font-semibold text-brass hover:text-ink">
                  Email preview ↗
                </a>
                {published ? (
                  <a href={`/blog/${initial.slug}`} target="_blank" rel="noopener" className="font-semibold text-brass hover:text-ink">
                    View on site ↗
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </Panel>

        {initial.id ? (
          <Panel>
            <PanelHeader
              title="Readers"
              description={
                reach.emailedAt
                  ? reach.emailedCount === null
                    ? "Sending to subscribers now…"
                    : `Emailed to ${reach.emailedCount} subscribers on ${new Date(reach.emailedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.`
                  : `Not emailed yet · ${reach.subscribers} subscribers`
              }
            />
            <dl className="grid grid-cols-3 divide-x divide-ink/10 border-t border-ink/10 text-center">
              {[
                ["Views", reach.views],
                ["Likes", reach.likes],
                ["Comments", reach.comments],
              ].map(([label, value]) => (
                <div key={label} className="px-2 py-4">
                  <dt className="eyebrow text-ink-45">{label}</dt>
                  <dd className="display mt-1 text-3xl">{value}</dd>
                </div>
              ))}
            </dl>
            {reach.pendingComments ? (
              <Link href="/admin/blog/comments" className="block border-t border-ink/10 px-5 py-3 text-sm font-semibold text-warn hover:underline">
                {reach.pendingComments} {reach.pendingComments === 1 ? "comment waits" : "comments wait"} for approval →
              </Link>
            ) : null}
          </Panel>
        ) : null}

        <Panel>
          <PanelHeader title="Search and sharing" description={`${passed} of ${checks.length} checks passed`} />
          <div className="space-y-4 p-5">
            <div className="border border-ink/12 bg-paper p-4" aria-label="How it may look on Google">
              <p className="truncate text-xs text-ink-45">
                {SITE_HOST} › blog › {values.slug || "…"}
              </p>
              <p className="mt-1 line-clamp-1 text-[18px] leading-snug text-[#1a0dab]">{searchTitle}</p>
              <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-70">{searchDescription}</p>
            </div>
            <Field label="Focus phrase" htmlFor="focusKeyword" hint="What should someone search to find this? e.g. how to pray consistently">
              <Input id="focusKeyword" name="focusKeyword" value={values.focusKeyword} onChange={(event) => set("focusKeyword", event.target.value)} />
            </Field>
            <Field label="Search title" htmlFor="seoTitle" hint={`Optional, else the title. ${values.seoTitle.length}/${SEO_TITLE_MAX}`}>
              <Input id="seoTitle" name="seoTitle" maxLength={70} value={values.seoTitle} onChange={(event) => set("seoTitle", event.target.value)} />
            </Field>
            <Field label="Search description" htmlFor="seoDescription" hint={`Optional, else the summary. ${values.seoDescription.length}/${SEO_DESCRIPTION_MAX}`}>
              <Textarea id="seoDescription" name="seoDescription" rows={3} maxLength={200} value={values.seoDescription} onChange={(event) => set("seoDescription", event.target.value)} />
            </Field>
            <ul className="space-y-2">
              {checks.map((check) => (
                <li key={check.label} className="flex gap-2.5 text-sm">
                  <span aria-hidden="true" className={cn("mt-0.5 grid size-4 shrink-0 place-items-center text-[10px] font-bold text-white", check.ok ? "bg-brass" : "bg-warn")}>
                    {check.ok ? "✓" : "!"}
                  </span>
                  <span>
                    <span className={check.ok ? "text-ink-70" : "font-medium text-ink"}>{check.label}</span>
                    {!check.ok ? <span className="block text-xs text-ink-45">{check.tip}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Cover image" description="Shown on the blog page and when the link is shared. Wide, about 1600×900." />
          <div className="space-y-3 p-5">
            {values.coverImageUrl && /^(https:\/\/|\/)/.test(values.coverImageUrl) ? (
              // eslint-disable-next-line @next/next/no-img-element -- a preview of whatever address was pasted
              <img src={values.coverImageUrl} alt="" className="aspect-[16/9] w-full border border-ink/12 object-cover" />
            ) : null}
            <Field label="Image address" htmlFor="coverImageUrl" hint="https://… or a site path such as /tickets/adult.jpg">
              <Input id="coverImageUrl" name="coverImageUrl" value={values.coverImageUrl} onChange={(event) => set("coverImageUrl", event.target.value.trim())} />
            </Field>
            <Field label="Describe the image" htmlFor="coverImageAlt" hint="For screen readers and search, e.g. Worshippers lifting hands at Fresh Fire">
              <Input id="coverImageAlt" name="coverImageAlt" value={values.coverImageAlt} onChange={(event) => set("coverImageAlt", event.target.value)} />
            </Field>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Organise" />
          <div className="space-y-3 p-5">
            <Field label="Category" htmlFor="category" hint="Pick one or type a new one.">
              <Input id="category" name="category" list="blog-categories" value={values.category} onChange={(event) => set("category", event.target.value)} />
              <datalist id="blog-categories">
                {[...new Set([...categories, ...BLOG_CATEGORIES])].map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
            <Field label="Tags" htmlFor="tags" hint="Separated by commas, e.g. prayer, fasting, youth">
              <Input id="tags" name="tags" value={values.tags} onChange={(event) => set("tags", event.target.value)} />
            </Field>
            <Field label="Author" htmlFor="authorName" required>
              <Input id="authorName" name="authorName" required value={values.authorName} onChange={(event) => set("authorName", event.target.value)} />
            </Field>
          </div>
        </Panel>

        {initial.id && canDelete ? <DeleteArticle id={initial.id} title={initial.title} /> : null}
      </div>
    </form>
  );
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className="cursor-pointer px-2.5 py-1.5 text-[13px] text-ink-70 hover:bg-ink/6 hover:text-ink">
      {children}
    </button>
  );
}

function SaveButton({ intent, pending, className, children }: { intent: string; pending: boolean; className: string; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      name="intent"
      value={intent}
      disabled={pending}
      className={cn("cursor-pointer px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.1em] transition-colors disabled:opacity-50", className)}
    >
      {pending ? "Saving…" : children}
    </button>
  );
}

/** Delete posts on its own (forms can't nest), inside a transition as useActionState needs outside a form. */
function DeleteArticle({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState<PostState, FormData>(deletePost, {});
  return (
    <div className="border border-danger/30 p-5">
      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      <p className="text-sm text-ink-70">Delete this article for good. Its link will stop working.</p>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Delete "${title}" for good? This can't be undone.`)) return;
          const formData = new FormData();
          formData.set("id", id);
          startDelete(() => action(formData));
        }}
        className="mt-3 cursor-pointer text-sm font-semibold text-danger hover:underline disabled:opacity-50"
      >
        {pending ? "Deleting…" : "Delete article"}
      </button>
    </div>
  );
}

