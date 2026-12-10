import "server-only";

const SITE = (process.env.APP_URL ?? "").replace(/\/$/, "");
const KEY = (process.env.INDEXNOW_KEY ?? "").trim();

/** True only on the live site with a key set, so local work never pings search engines. */
export const indexNowEnabled = () => /^[a-zA-Z0-9-]{8,128}$/.test(KEY) && SITE === "https://dominionhouse.org";

/**
 * Tells Bing, Yandex, Seznam, Naver and Yep (IndexNow) that these pages
 * changed, so they're re-crawled within minutes instead of days. Google
 * doesn't take part; it finds changes through the sitemap. Never throws.
 */
export async function notifySearchEngines(paths: string[]) {
  if (!indexNowEnabled() || paths.length === 0) return;
  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(SITE).host,
        key: KEY,
        keyLocation: `${SITE}/indexnow-key.txt`,
        urlList: [...new Set(paths)].map((path) => `${SITE}${path}`),
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // A missed ping only means the engines find the change on their next crawl.
  }
}
