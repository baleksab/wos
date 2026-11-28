import { z } from "zod";

import type { NormalizedMatch } from "../shame/types";
import { fetchJson } from "./http";
import type { ProviderResult } from "./types";

/**
 * Fallback for profiles the official Leetify API does not return (404) although the website shows them.
 * It reads the public, unauthenticated endpoints the profile page itself uses. They are not documented
 * and can change without notice, so this is only used when the official API says `not-found`.
 *
 * The public match history is reduced on purpose: no ADR, no match id and no real date (the page only
 * exposes the order). Those matches are marked with `dateKnown: false`.
 */
const BASE_URL = "https://api.cs-prod.leetify.com/api/profile";

const historySchema = z.object({
  games: z.array(
    z.object({
      dataSource: z.string(),
      gameFinishedAt: z.string(),
      mapName: z.string().nullish(),
      matchResult: z.string(),
      kills: z.number().nullish(),
      deaths: z.number().nullish(),
      leetifyRating: z.number().nullish(),
      rank: z.number().nullish(),
      scores: z.tuple([z.number(), z.number()]),
    }),
  ),
});

const sidebarSchema = z.object({
  platforms: z.record(
    z.string(),
    z.object({ latestGameFinishedAt: z.string().nullish() }).passthrough(),
  ),
});

/** Same game stats give the same id on every sync. Identical lines get a counter. */
function stableId(
  parts: (string | number | null | undefined)[],
  seen: Map<string, number>,
): string {
  const base = parts.map((part) => part ?? "").join("|");
  const count = (seen.get(base) ?? 0) + 1;

  seen.set(base, count);

  let hash = 5381;

  for (let index = 0; index < base.length; index += 1) {
    hash = ((hash << 5) + hash + base.charCodeAt(index)) >>> 0;
  }

  return `web-${hash.toString(36)}-${count}`;
}

/**
 * `anchor` is the date of the latest match from the sidebar. The matches only keep their order, one
 * minute apart, so the engine can still sort them and compute the trend.
 */
export function normalizeLeetifyWebMatches(
  history: unknown,
  anchor: Date,
  limit: number,
): ProviderResult<NormalizedMatch[]> {
  const parsed = historySchema.safeParse(history);

  if (!parsed.success) {
    return { status: "error", message: "Unexpected Leetify web response" };
  }

  const games = parsed.data.games;
  const order = games.map((game) => Number(game.gameFinishedAt));
  const newest = Math.max(...order);
  const seen = new Map<string, number>();

  const matches = games.map((game, index): NormalizedMatch => {
    const [roundsFor, roundsAgainst] = game.scores;
    const faceit = game.dataSource === "faceit";
    const position = Number.isFinite(order[index]) ? newest - order[index]! : index;

    let result: NormalizedMatch["result"] = "draw";

    if (game.matchResult === "win") {
      result = "win";
    } else if (game.matchResult === "loss") {
      result = "loss";
    }

    return {
      provider: "leetify",
      externalId: stableId(
        [
          game.dataSource,
          game.mapName,
          roundsFor,
          roundsAgainst,
          game.kills,
          game.deaths,
          game.leetifyRating,
        ],
        seen,
      ),
      playedAt: new Date(anchor.getTime() - position * 60_000).toISOString(),
      dateKnown: false,
      map: game.mapName ?? "unknown",
      result,
      roundsFor,
      roundsAgainst,
      halftimeLead: null,
      roundsPlayed: roundsFor + roundsAgainst,
      kills: game.kills ?? null,
      deaths: game.deaths ?? null,
      assists: null,
      adr: null,
      headshotPct: null,
      kast: null,
      leetifyRating: game.leetifyRating ?? null,
      utilityDamage: null,
      teamDamage: null,
      teammatesFlashed: null,
      enemiesFlashed: null,
      zeroDamageRounds: null,
      eloDelta: null,
      // FACEIT levels run from 1 to 10. Other sources report ranks on other scales, so they stay empty.
      rankNorm: faceit && game.rank ? Math.min(1, Math.max(0, (game.rank - 1) / 9)) : null,
      teamRank: null,
    };
  });

  return { status: "ok", data: matches.slice(0, limit) };
}

export function latestMatchDate(sidebar: unknown): Date | null {
  const parsed = sidebarSchema.safeParse(sidebar);

  if (!parsed.success) {
    return null;
  }

  const dates = Object.values(parsed.data.platforms)
    .map((platform) =>
      platform.latestGameFinishedAt ? Date.parse(platform.latestGameFinishedAt) : Number.NaN,
    )
    .filter(Number.isFinite);

  return dates.length > 0 ? new Date(Math.max(...dates)) : null;
}

export async function fetchLeetifyWebMatches(
  steamId64: string,
  limit: number,
): Promise<ProviderResult<NormalizedMatch[]>> {
  const id = encodeURIComponent(steamId64);
  const [history, sidebar] = await Promise.all([
    fetchJson(`${BASE_URL}/${id}/match-history`),
    fetchJson(`${BASE_URL}/${id}/sidebar-games`),
  ]);

  if (history.status !== "ok") {
    return history;
  }

  const anchor = (sidebar.status === "ok" ? latestMatchDate(sidebar.data) : null) ?? new Date();

  return normalizeLeetifyWebMatches(history.data, anchor, limit);
}
