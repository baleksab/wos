import { z } from "zod";

import { getEnv } from "../env";
import { fetchJson, mapWithLimit } from "./http";
import type { NormalizedMatch } from "../shame/types";
import type { MatchProvider, ProviderProfile, ProviderResult } from "./types";

const BASE_URL = "https://open.faceit.com/data/v4";

/** FACEIT asks for a small number of parallel requests. Every match needs its own stats call. */
const CONCURRENCY = 3;

const playerSchema = z.object({
  player_id: z.string(),
  nickname: z.string(),
  avatar: z.string().optional(),
  faceit_url: z.string().optional(),
  games: z
    .object({
      cs2: z.object({ skill_level: z.number().optional() }).partial().optional(),
    })
    .partial()
    .optional(),
});

const historySchema = z.object({
  items: z.array(
    z.object({
      match_id: z.string(),
      finished_at: z.number(),
      results: z.object({
        winner: z.string(),
        score: z.record(z.string(), z.number()),
      }),
      teams: z.record(
        z.string(),
        z.object({ players: z.array(z.object({ player_id: z.string() })) }),
      ),
    }),
  ),
});

const numeric = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}, z.number().optional());

const statsSchema = z.object({
  rounds: z.array(
    z.object({
      round_stats: z.object({ Map: z.string().optional(), Rounds: numeric }).passthrough(),
      teams: z.array(
        z.object({
          team_id: z.string(),
          team_stats: z
            .object({
              "First Half Score": numeric,
              "Second Half Score": numeric,
              "Final Score": numeric,
            })
            .passthrough(),
          players: z.array(
            z.object({
              player_id: z.string(),
              player_stats: z
                .object({
                  Kills: numeric,
                  Deaths: numeric,
                  Assists: numeric,
                  ADR: numeric,
                  "Headshots %": numeric,
                })
                .passthrough(),
            }),
          ),
        }),
      ),
    }),
  ),
});

export type FaceitHistoryItem = z.infer<typeof historySchema>["items"][number];

export function normalizeFaceitMatch(
  item: FaceitHistoryItem,
  rawStats: unknown,
  playerId: string,
): NormalizedMatch | null {
  const parsed = statsSchema.safeParse(rawStats);
  const round = parsed.success ? parsed.data.rounds[0] : undefined;

  if (!round) {
    return null;
  }

  const ownTeam = round.teams.find((team) =>
    team.players.some((player) => player.player_id === playerId),
  );
  const enemyTeam = round.teams.find((team) => team !== ownTeam);
  const own = ownTeam?.players.find((player) => player.player_id === playerId);

  if (!ownTeam || !enemyTeam || !own) {
    return null;
  }

  const roundsFor = ownTeam.team_stats["Final Score"] ?? null;
  const roundsAgainst = enemyTeam.team_stats["Final Score"] ?? null;
  const ownHalf = ownTeam.team_stats["First Half Score"];
  const enemyHalf = enemyTeam.team_stats["First Half Score"];

  let result: NormalizedMatch["result"] = "draw";

  if (roundsFor !== null && roundsAgainst !== null) {
    if (roundsFor > roundsAgainst) {
      result = "win";
    } else if (roundsFor < roundsAgainst) {
      result = "loss";
    }
  }

  const stats = own.player_stats;
  const teamByAdr = [...ownTeam.players].sort(
    (a, b) => (b.player_stats.ADR ?? -Infinity) - (a.player_stats.ADR ?? -Infinity),
  );
  const teamRank = teamByAdr.findIndex((player) => player.player_id === playerId) + 1;

  return {
    provider: "faceit",
    externalId: item.match_id,
    playedAt: new Date(item.finished_at * 1000).toISOString(),
    dateKnown: true,
    map: round.round_stats.Map ?? "unknown",
    result,
    roundsFor,
    roundsAgainst,
    halftimeLead: ownHalf !== undefined && enemyHalf !== undefined ? ownHalf - enemyHalf : null,
    roundsPlayed: round.round_stats.Rounds ?? null,
    kills: stats.Kills ?? null,
    deaths: stats.Deaths ?? null,
    assists: stats.Assists ?? null,
    adr: stats.ADR ?? null,
    headshotPct: stats["Headshots %"] ?? null,
    kast: null,
    leetifyRating: null,
    utilityDamage: null,
    teamDamage: null,
    teammatesFlashed: null,
    enemiesFlashed: null,
    zeroDamageRounds: null,
    // The Data API v4 does not expose the ELO change of a single match.
    eloDelta: null,
    rankNorm: null,
    teamRank: ownTeam.players.length === 5 ? teamRank : null,
  };
}

function auth(): Record<string, string> | null {
  const key = getEnv().FACEIT_API_KEY;

  return key ? { Authorization: `Bearer ${key}` } : null;
}

async function lookup(nickname: string, headers: Record<string, string>) {
  const result = await fetchJson(`${BASE_URL}/players?nickname=${encodeURIComponent(nickname)}`, {
    headers,
  });

  if (result.status !== "ok") {
    return result;
  }

  const parsed = playerSchema.safeParse(result.data);

  return parsed.success
    ? ({ status: "ok", data: parsed.data } as const)
    : ({ status: "error", message: "Unexpected FACEIT response" } as const);
}

export const faceitProvider: MatchProvider = {
  async fetchProfile(player) {
    const headers = auth();

    if (!headers) {
      return { status: "error", message: "FACEIT_API_KEY is not set" };
    }

    if (!player.faceitNickname) {
      return { status: "not-found" };
    }

    const result = await lookup(player.faceitNickname, headers);

    if (result.status !== "ok") {
      return result;
    }

    const data: ProviderProfile = {
      displayName: result.data.nickname,
      avatarUrl: result.data.avatar ?? null,
      profileUrl: result.data.faceit_url?.replace("{lang}", "en") ?? null,
    };

    return { status: "ok", data };
  },

  async fetchRecentMatches(player, limit): Promise<ProviderResult<NormalizedMatch[]>> {
    const headers = auth();

    if (!headers) {
      return { status: "error", message: "FACEIT_API_KEY is not set" };
    }

    if (!player.faceitNickname) {
      return { status: "not-found" };
    }

    const found = await lookup(player.faceitNickname, headers);

    if (found.status !== "ok") {
      return found;
    }

    const playerId = found.data.player_id;
    const history = await fetchJson(
      `${BASE_URL}/players/${playerId}/history?game=cs2&offset=0&limit=${limit}`,
      { headers },
    );

    if (history.status !== "ok") {
      return history;
    }

    const parsed = historySchema.safeParse(history.data);

    if (!parsed.success) {
      return { status: "error", message: "Unexpected FACEIT response" };
    }

    const results = await mapWithLimit(parsed.data.items, CONCURRENCY, async (item) => {
      const stats = await fetchJson(`${BASE_URL}/matches/${item.match_id}/stats`, { headers });

      return stats.status === "ok" ? normalizeFaceitMatch(item, stats.data, playerId) : stats;
    });

    // A single failing match does not drop the others, unless every request failed.
    const failures = results.filter((entry) => entry !== null && "status" in entry);
    const matches = results.filter(
      (entry): entry is NormalizedMatch => entry !== null && !("status" in entry),
    );

    if (matches.length === 0 && failures.length > 0) {
      return failures[0] as ProviderResult<NormalizedMatch[]>;
    }

    return { status: "ok", data: matches };
  },
};
