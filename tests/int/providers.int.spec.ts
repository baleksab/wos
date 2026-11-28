import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { normalizeFaceitMatch } from "@/lib/providers/faceit";
import { normalizeLeetifyMatches } from "@/lib/providers/leetify";
import { latestMatchDate, normalizeLeetifyWebMatches } from "@/lib/providers/leetifyWeb";
import { normalizeSteamProfile } from "@/lib/providers/steam";

/**
 * Fixtures follow the response shapes of the official provider documentation
 * (Leetify OpenAPI document, FACEIT Data API v4, Steam Web API). They are small hand-trimmed samples.
 */
const STEAM = "76561198000000001";

const leetifyFixture = [
  {
    id: "m1",
    finished_at: "2026-01-02T20:00:00.000Z",
    data_source: "matchmaking",
    map_name: "de_mirage",
    team_scores: [
      { team_number: 2, score: 5 },
      { team_number: 3, score: 13 },
    ],
    stats: [
      {
        steam64_id: STEAM,
        initial_team_number: 2,
        total_kills: 6,
        total_deaths: 19,
        total_assists: 2,
        total_hs_kills: 1,
        dpr: 41.234,
        leetify_rating: -0.07,
        rounds_count: 18,
        flashbang_hit_foe: 1,
        flashbang_hit_friend: 4,
        he_friends_damage_avg: 20,
        he_thrown: 3,
      },
      ...[1, 2, 3, 4].map((n) => ({
        steam64_id: `7656119800000010${n}`,
        initial_team_number: 2,
        leetify_rating: 0.01 * n,
      })),
    ],
  },
];

describe("provider normalisers", () => {
  it("normalises a Leetify match", () => {
    const result = normalizeLeetifyMatches(leetifyFixture, STEAM, 30);

    expect(result.status).toBe("ok");

    if (result.status === "ok") {
      expect(result.data[0]).toMatchObject({
        provider: "leetify",
        externalId: "m1",
        result: "loss",
        roundsFor: 5,
        roundsAgainst: 13,
        kills: 6,
        deaths: 19,
        adr: 41.2,
        teamRank: 5,
        teamDamage: 60,
        teammatesFlashed: 4,
      });
    }
  });

  it("returns an error for an unexpected Leetify response and skips matches without the player", () => {
    expect(normalizeLeetifyMatches({ nope: true }, STEAM, 30).status).toBe("error");

    const other = normalizeLeetifyMatches(leetifyFixture, "76561198999999999", 30);

    expect(other).toEqual({ status: "ok", data: [] });
  });

  it("normalises a FACEIT match with half scores and string stats", () => {
    const history = {
      match_id: "1-abc",
      finished_at: 1767384000,
      results: { winner: "faction2", score: { faction1: 7, faction2: 13 } },
      teams: { faction1: { players: [{ player_id: "p1" }] }, faction2: { players: [] } },
    };
    const player = (id: string, adr: string) => ({
      player_id: id,
      player_stats: { Kills: "7", Deaths: "18", Assists: "3", ADR: adr, "Headshots %": "14" },
    });
    const stats = {
      rounds: [
        {
          round_stats: { Map: "de_inferno", Rounds: "20" },
          teams: [
            {
              team_id: "faction1",
              team_stats: { "First Half Score": "7", "Second Half Score": "0", "Final Score": "7" },
              players: [
                player("p1", "40"),
                ...["p2", "p3", "p4", "p5"].map((id) => player(id, "80")),
              ],
            },
            {
              team_id: "faction2",
              team_stats: {
                "First Half Score": "5",
                "Second Half Score": "8",
                "Final Score": "13",
              },
              players: [player("e1", "70")],
            },
          ],
        },
      ],
    };
    const match = normalizeFaceitMatch(history, stats, "p1");

    expect(match).toMatchObject({
      provider: "faceit",
      map: "de_inferno",
      result: "loss",
      roundsFor: 7,
      roundsAgainst: 13,
      halftimeLead: 2,
      roundsPlayed: 20,
      kills: 7,
      adr: 40,
      headshotPct: 14,
      teamRank: 5,
    });
    expect(normalizeFaceitMatch(history, stats, "someone-else")).toBeNull();
    expect(normalizeFaceitMatch(history, { rounds: [] }, "p1")).toBeNull();
  });

  it("normalises a Steam profile and bans, and reports an unknown player", () => {
    const summaries = {
      response: {
        players: [
          {
            steamid: STEAM,
            personaname: "Nick",
            avatarfull: "https://avatars.steamstatic.com/a.jpg",
            profileurl: "https://steamcommunity.com/id/x/",
          },
        ],
      },
    };
    const bans = { players: [{ SteamId: STEAM, VACBanned: true, NumberOfGameBans: 0 }] };

    expect(normalizeSteamProfile(summaries, bans)).toMatchObject({
      status: "ok",
      data: { displayName: "Nick", vacBanned: true, gameBanned: false },
    });
    expect(normalizeSteamProfile({ response: { players: [] } }, null).status).toBe("not-found");
    expect(normalizeSteamProfile("garbage", null).status).toBe("error");
  });
});

describe("Leetify web fallback", () => {
  // Real responses of the public profile endpoints, captured from the website.
  const history = JSON.parse(readFileSync("tests/fixtures/leetify-web-match-history.json", "utf8"));
  const sidebar = JSON.parse(readFileSync("tests/fixtures/leetify-web-sidebar-games.json", "utf8"));

  it("normalises the real match history without inventing dates", () => {
    const anchor = latestMatchDate(sidebar)!;
    const result = normalizeLeetifyWebMatches(history, anchor, 30);

    expect(anchor.toISOString()).toBe("2026-11-27T00:00:00.000Z");
    expect(result.status).toBe("ok");

    if (result.status === "ok") {
      const ids = new Set(result.data.map((match) => match.externalId));

      expect(result.data).toHaveLength(30);
      expect(ids.size).toBe(30);
      expect(result.data.every((match) => !match.dateKnown && match.adr === null)).toBe(true);
      // Newest first in the source, so the first match is the newest.
      expect(Date.parse(result.data[0]!.playedAt)).toBeGreaterThan(
        Date.parse(result.data[1]!.playedAt),
      );
      expect(result.data[0]).toMatchObject({
        map: "de_mirage",
        result: "loss",
        roundsFor: 7,
        roundsAgainst: 13,
        kills: 3,
        deaths: 18,
      });
    }
  });

  it("keeps the ids stable between syncs and rejects garbage", () => {
    const anchor = new Date("2026-11-27T00:00:00.000Z");
    const first = normalizeLeetifyWebMatches(history, anchor, 30);
    const second = normalizeLeetifyWebMatches(history, anchor, 30);

    expect(first).toEqual(second);
    expect(normalizeLeetifyWebMatches({ nope: 1 }, anchor, 30).status).toBe("error");
  });
});
