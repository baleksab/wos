import type { MetadataRoute } from "next";

import { locales } from "@/i18n/config";
import { getPayloadClient } from "@/lib/cms";
import { localizedUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

function entry(path: string, lastModified?: string): MetadataRoute.Sitemap[number] {
  return {
    url: localizedUrl("en", path),
    lastModified,
    alternates: {
      languages: Object.fromEntries(locales.map((locale) => [locale, localizedUrl(locale, path)])),
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayloadClient();
  const players = await payload.find({
    collection: "players",
    where: { _status: { equals: "published" } },
    pagination: false,
    depth: 0,
    select: { slug: true, updatedAt: true },
  });

  return [
    entry("/"),
    entry("/players"),
    ...players.docs.map((player) => entry(`/players/${player.slug}`, player.updatedAt)),
  ];
}
