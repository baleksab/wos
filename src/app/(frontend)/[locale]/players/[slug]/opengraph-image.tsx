import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";

import { getPlayerBySlug, getWallPage, verdictLabels } from "@/lib/cms";

export const alt = "Case file";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const lang = locale === "sr-Latn" ? "sr-Latn" : "en";
  const [player, wall] = await Promise.all([getPlayerBySlug(slug, lang, false), getWallPage(lang)]);

  if (!player) {
    notFound();
  }

  const verdict = player.verdict ? verdictLabels(wall)[player.verdict] : null;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#f3ecd8",
        border: "16px solid #111111",
        padding: 56,
        fontFamily: "Impact, Arial Black, sans-serif",
        color: "#111111",
      }}
    >
      <div
        style={{
          fontSize: 40,
          background: "#ffd60a",
          padding: "8px 24px",
          alignSelf: "flex-start",
        }}
      >
        {alt}
      </div>
      <div style={{ fontSize: 140, textTransform: "uppercase", lineHeight: 1 }}>
        {player.nickname}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        {verdict && (
          <div
            style={{
              fontSize: 64,
              textTransform: "uppercase",
              color: "#c1121f",
              border: "10px solid #c1121f",
              padding: "0 28px",
              transform: "rotate(-5deg)",
            }}
          >
            {verdict}
          </div>
        )}
        <div style={{ fontSize: 64 }}>{`${player.shameIndex ?? 0}/100`}</div>
      </div>
    </div>,
    size,
  );
}
