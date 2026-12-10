import "server-only";
import { ImageResponse } from "next/og";
import { LOGO_DATA_URL } from "@/lib/logo-data";

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

/**
 * The 1200×630 card shown when a blog page is shared (WhatsApp, Facebook, X,
 * LinkedIn) and it has no cover photo: house blue, logo, label and title.
 */
export function blogShareImage({ eyebrow, title }: { eyebrow: string; title: string }) {
  const size = title.length > 70 ? 54 : title.length > 40 ? 66 : 80;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b57de",
          color: "#ffffff",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_DATA_URL} width={72} height={64} alt="" style={{ filter: "brightness(0) invert(1)" }} />
          <div style={{ display: "flex", marginLeft: 20, fontSize: 26, fontWeight: 700, letterSpacing: 4 }}>DOMINION HOUSE</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 26, letterSpacing: 5, color: "#cfe0ff", textTransform: "uppercase" }}>{eyebrow}</div>
          <div style={{ display: "flex", marginTop: 18, fontSize: size, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5 }}>{title}</div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#cfe0ff" }}>dominionhouse.org/blog</div>
      </div>
    ),
    {
      ...SHARE_IMAGE_SIZE,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
