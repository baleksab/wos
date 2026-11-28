import { draftMode } from "next/headers";
import { getPayload, type Where } from "payload";
import { cache } from "react";

import config from "@/payload.config";

import { hashString } from "./hash";
import type { Verdict } from "./shame/types";

import type {
  HomePage,
  Media,
  Player,
  PlayerMatch,
  ShameBadge,
  Site,
  WallPage,
} from "@/payload-types";

type Locale = "en" | "sr-Latn";

export const getPayloadClient = cache(async () => getPayload({ config: await config }));

/** True inside the admin live preview, where the latest draft is shown. */
export async function isDraft(): Promise<boolean> {
  return (await draftMode()).isEnabled;
}

const getGlobal = cache(
  async <T>(slug: "site" | "home-page" | "wall-page", locale: Locale, draft: boolean) => {
    const payload = await getPayloadClient();

    return (await payload.findGlobal({
      slug,
      locale,
      draft,
      depth: 1,
      fallbackLocale: "en",
    })) as T;
  },
);

export const getSite = (locale: Locale, draft = false) => getGlobal<Site>("site", locale, draft);
export const getHomePage = (locale: Locale, draft = false) =>
  getGlobal<HomePage>("home-page", locale, draft);
export const getWallPage = (locale: Locale, draft = false) =>
  getGlobal<WallPage>("wall-page", locale, draft);

export function getMedia(value: string | Media | null | undefined): Media | null {
  return value && typeof value === "object" ? value : null;
}

/** The wall shows these verdicts. Acquitted players are listed separately. */
export const WALL_VERDICTS: Verdict[] = ["hall-of-shame", "wall-material", "probation"];

export async function getPlayers(locale: Locale, draft = false) {
  const payload = await getPayloadClient();
  const where: Where = draft ? {} : { _status: { equals: "published" } };

  const result = await payload.find({
    collection: "players",
    where,
    locale,
    fallbackLocale: "en",
    draft,
    depth: 2,
    pagination: false,
    sort: ["-shameIndex", "nickname"],
  });

  return result.docs;
}

export const getPlayerBySlug = cache(async (slug: string, locale: Locale, draft: boolean) => {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "players",
    where: draft
      ? { slug: { equals: slug } }
      : { and: [{ slug: { equals: slug } }, { _status: { equals: "published" } }] },
    locale,
    fallbackLocale: "en",
    draft,
    depth: 2,
    limit: 1,
  });

  return result.docs[0] ?? null;
});

/** The five worst exhibits of a player, worst first. */
export async function getExhibits(playerId: string, limit = 5): Promise<PlayerMatch[]> {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "player-matches",
    where: { and: [{ player: { equals: playerId } }, { isExhibit: { equals: true } }] },
    sort: "-shameScore",
    limit,
    depth: 0,
  });

  return result.docs;
}

/** Shame score of the latest matches, oldest first, for the sparkline. */
export async function getRecentScores(playerId: string, count = 20): Promise<number[]> {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "player-matches",
    where: { and: [{ player: { equals: playerId } }, { mergedInto: { exists: false } }] },
    sort: "-playedAt",
    limit: count,
    depth: 0,
    select: { shameScore: true },
  });

  return result.docs.map((doc) => doc.shameScore ?? 0).reverse();
}

/** A one-liner picked from the CMS. The same player and trigger always give the same quip. */
export async function getQuip(
  trigger: string,
  seed: string,
  locale: Locale,
): Promise<string | null> {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "shame-quips",
    where: { trigger: { equals: trigger } },
    locale,
    fallbackLocale: "en",
    pagination: false,
    sort: "createdAt",
    depth: 0,
  });

  if (result.docs.length === 0) {
    return null;
  }

  return result.docs[hashString(`${seed}:${trigger}`) % result.docs.length]!.text;
}

export function badgesOf(player: Player): ShameBadge[] {
  return (player.badges ?? []).filter((badge): badge is ShameBadge => typeof badge === "object");
}

/** Verdict names from the CMS, keyed by verdict. */
export function verdictLabels(wall: WallPage): Record<Verdict, string> {
  return {
    innocent: wall.verdicts.innocent.name,
    probation: wall.verdicts.probation.name,
    "wall-material": wall.verdicts["wall-material"].name,
    "hall-of-shame": wall.verdicts["hall-of-shame"].name,
  };
}
