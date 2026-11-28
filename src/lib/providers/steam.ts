import { z } from "zod";

import { getEnv } from "../env";
import { fetchJson } from "./http";
import type { MatchProvider, ProviderProfile, ProviderResult } from "./types";

const BASE_URL = "https://api.steampowered.com";

const summariesSchema = z.object({
  response: z.object({
    players: z.array(
      z.object({
        steamid: z.string(),
        personaname: z.string().optional(),
        profileurl: z.string().optional(),
        avatarfull: z.string().optional(),
        communityvisibilitystate: z.number().optional(),
      }),
    ),
  }),
});

const bansSchema = z.object({
  players: z.array(
    z.object({
      SteamId: z.string(),
      VACBanned: z.boolean().optional(),
      NumberOfGameBans: z.number().optional(),
    }),
  ),
});

export function normalizeSteamProfile(
  summaries: unknown,
  bans: unknown,
): ProviderResult<ProviderProfile> {
  const parsed = summariesSchema.safeParse(summaries);

  if (!parsed.success) {
    return { status: "error", message: "Unexpected Steam response" };
  }

  const player = parsed.data.response.players[0];

  if (!player) {
    return { status: "not-found" };
  }

  const parsedBans = bansSchema.safeParse(bans);
  const ban = parsedBans.success ? parsedBans.data.players[0] : undefined;

  return {
    status: "ok",
    data: {
      displayName: player.personaname ?? null,
      avatarUrl: player.avatarfull ?? null,
      profileUrl: player.profileurl ?? null,
      vacBanned: ban?.VACBanned ?? false,
      gameBanned: (ban?.NumberOfGameBans ?? 0) > 0,
    },
  };
}

/** Steam is the identity and bans source. It does not expose CS2 match history publicly. */
export const steamProvider: MatchProvider = {
  async fetchProfile(player) {
    const key = getEnv().STEAM_API_KEY;

    if (!key) {
      return { status: "error", message: "STEAM_API_KEY is not set" };
    }

    const query = `key=${encodeURIComponent(key)}&steamids=${encodeURIComponent(player.steamId64)}`;
    const [summaries, bans] = await Promise.all([
      fetchJson(`${BASE_URL}/ISteamUser/GetPlayerSummaries/v2/?${query}`),
      fetchJson(`${BASE_URL}/ISteamUser/GetPlayerBans/v1/?${query}`),
    ]);

    if (summaries.status !== "ok") {
      return summaries;
    }

    const profile = normalizeSteamProfile(summaries.data, bans.status === "ok" ? bans.data : null);
    const visibility = summariesSchema.safeParse(summaries.data);
    const state = visibility.success
      ? visibility.data.response.players[0]?.communityvisibilitystate
      : undefined;

    if (profile.status === "ok" && state !== undefined && state !== 3) {
      return { status: "private" };
    }

    return profile;
  },

  async fetchRecentMatches() {
    return { status: "ok", data: [] };
  },
};
