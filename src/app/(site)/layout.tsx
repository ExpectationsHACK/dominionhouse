import { BackToTop } from "@/components/site/back-to-top";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { CHURCH, CONTACT_EMAIL, MANDATE } from "@/lib/church";
import { db } from "@/lib/db";
import { getPortalSession } from "@/lib/session";

const SITE = (process.env.APP_URL ?? "https://dominionhouse.org").replace(/\/$/, "");

/** Who the site belongs to, for search engines (the knowledge panel, sitelinks, article publisher). */
const SITE_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: CHURCH.name,
    url: SITE,
    logo: `${SITE}/dominion-house-logo.png`,
    slogan: CHURCH.strapline,
    description: MANDATE,
    email: CONTACT_EMAIL,
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE}/#website`,
    name: CHURCH.name,
    url: SITE,
    inLanguage: "en",
    publisher: { "@id": `${SITE}/#organization` },
  },
];

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const session = await getPortalSession();
  // Sign-ins carry the first name; only a sign-in from before that needs the
  // database, and it picks the name up at its next sign-in.
  const signedInFirstName = session
    ? (session.firstName ??
      (
        await db.registrant.findUnique({
          where: { id: session.registrantId },
          select: { firstName: true },
        })
      )?.firstName)
    : undefined;

  return (
    <div className="flex min-h-dvh flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD).replace(/</g, "\\u003c") }} />
      <SiteHeader signedInFirstName={signedInFirstName} />
      {/* Clipped sideways here as well as on the body: phone browsers hand the
          body's clip to the viewport and still widen the page for a panel that
          slides in from the side. Clip keeps sticky headings working. */}
      <main id="main" className="flex-1 overflow-x-clip">
        {children}
      </main>
      <SiteFooter />
      <BackToTop />
    </div>
  );
}
