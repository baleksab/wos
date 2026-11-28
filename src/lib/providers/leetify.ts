import { z } from "zod";

import { getEnv } from "../env";
import { fetchJson } from "./http";
import { fetchLeetifyWebMatches } from "./leetifyWeb";
import type { NormalizedMatch } from "../shame/types";
import type { MatchProvider, PlayerRef, ProviderProfile, ProviderResult } from "./types";

const BASE_URL = "https://api-public.cs-prod.leetify.com";

const profileSchema = z.object({
  privacy_mode: z.string().optional(),
  name: z.string().optional(),
  steam64_id: z.string().optional(),
});

const playerStatsSchema = z.object({
  steam64_id: z.string(),
  initial_team_number: z.number().nullish(),
  total_kills: z.number().nullish(),
  total_deaths: z.number().nullish(),
  total_assists: z.number().nullish(),
  total_hs_kills: z.number().nullish(),
  dpr: z.number().nullish(),
  leetify_rating: z.number().nullish(),
  rounds_count: z.number().nullish(),
  flashbang_hit_foe: z.number().nullish(),
  flashbang_hit_friend: z.number().nullish(),
  he_friends_damage_avg: z.number().nullish(),
  he_thrown: z.number().nullish(),
});

const matchSchema = z.object({
  id: z.string(),
  finished_at: z.string(),
  map_name: z.string().nullish(),
  team_scores: z.array(z.object({ team_number: z.number(), score: z.number() })),
  stats: z.array(playerStatsSchema),
});

const matchesSchema = z.array(matchSchema);

type LeetifyMatch = z.infer<typeof matchSchema>;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function normalizeLeetifyMatch(
  match: LeetifyMatch,
  steamId64: string,
): NormalizedMatch | null {
  const own = match.stats.find((stats) => stats.steam64_id === steamId64);

  if (!own || own.initial_team_number == null) {
    return null;
  }

  const ownScore = match.team_scores.find((team) => team.team_number === own.initial_team_number);
  const enemyScore = match.team_scores.find((team) => team.team_number !== own.initial_team_number);

  if (!ownScore || !enemyScore) {
    return null;
  }

  const kills = own.total_kills ?? null;
  const team = match.stats
    .filter((stats) => stats.initial_team_number === own.initial_team_number)
    .sort((a, b) => (b.leetify_rating ?? -Infinity) - (a.leetify_rating ?? -Infinity));
  const teamRank = team.findIndex((stats) => stats.steam64_id === steamId64) + 1;

  let result: NormalizedMatch["result"] = "draw";

  if (ownScore.score > enemyScore.score) {
    result = "win";
  } else if (ownScore.score < enemyScore.score) {
    result = "loss";
  }

  // Leetify only exposes the average HE damage to teammates, so total team damage is an estimate from HE grenades.
  const teamDamage =
    own.he_friends_damage_avg != null && own.he_thrown != null
      ? Math.round(own.he_friends_damage_avg * own.he_thrown)
      : null;

  return {
    provider: "leetify",
    externalId: match.id,
    playedAt: new Date(match.finished_at).toISOString(),
    dateKnown: true,
    map: match.map_name ?? "unknown",
    result,
    roundsFor: ownScore.score,
    roundsAgainst: enemyScore.score,
    halftimeLead: null,
    roundsPlayed: own.rounds_count ?? ownScore.score + enemyScore.score,
    kills,
    deaths: own.total_deaths ?? null,
    assists: own.total_assists ?? null,
    adr: own.dpr != null ? round1(own.dpr) : null,
    headshotPct: kills ? round1(((own.total_hs_kills ?? 0) / kills) * 100) : null,
    kast: null,
    leetifyRating: own.leetify_rating ?? null,
    utilityDamage: null,
    teamDamage,
    teammatesFlashed: own.flashbang_hit_friend ?? null,
    enemiesFlashed: own.flashbang_hit_foe ?? null,
    zeroDamageRounds: null,
    eloDelta: null,
    rankNorm: null,
    teamRank: teamRank > 0 && team.length === 5 ? teamRank : null,
  };
}

export function normalizeLeetifyMatches(
  raw: unknown,
  steamId64: string,
  limit: number,
): ProviderResult<NormalizedMatch[]> {
  const parsed = matchesSchema.safeParse(raw);

  if (!parsed.success) {
    return { status: "error", message: "Unexpected Leetify response" };
  }

  const matches = parsed.data
    .map((match) => normalizeLeetifyMatch(match, steamId64))
    .filter((match): match is NormalizedMatch => match !== null)
    .sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt))
    .slice(0, limit);

  return { status: "ok", data: matches };
}

function headers(): Record<string, string> {
  const key = getEnv().LEETIFY_API_KEY;

  return key ? { _leetify_key: key } : {};
}

function url(path: string, player: PlayerRef): string {
  return `${BASE_URL}${path}?steam64_id=${encodeURIComponent(player.leetifyId)}`;
}

export const leetifyProvider: MatchProvider = {
  async fetchProfile(player) {
    const result = await fetchJson(url("/v3/profile", player), { headers: headers() });

    if (result.status !== "ok") {
      return result;
    }

    const parsed = profileSchema.safeParse(result.data);

    if (!parsed.success) {
      return { status: "error", message: "Unexpected Leetify response" };
    }

    if (parsed.data.privacy_mode && parsed.data.privacy_mode !== "public") {
      return { status: "private" };
    }

    const data: ProviderProfile = {
      displayName: parsed.data.name ?? null,
      avatarUrl: null,
      profileUrl: `https://leetify.com/app/profile/${player.leetifyId}`,
    };

    return { status: "ok", data };
  },

  async fetchRecentMatches(player, limit) {
    const result = await fetchJson(url("/v3/profile/matches", player), { headers: headers() });

    // The official API does not know every profile the website shows. Fall back to the public web endpoints.
    if (result.status === "not-found") {
      return fetchLeetifyWebMatches(player.leetifyId, limit);
    }

    if (result.status !== "ok") {
      return result;
    }

    return normalizeLeetifyMatches(result.data, player.leetifyId, limit);
  },
};
