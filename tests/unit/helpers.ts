import type { NormalizedMatch, ScoredMatch } from "@/lib/shame";

let counter = 0;

export function makeMatch(overrides: Partial<NormalizedMatch> = {}): NormalizedMatch {
  counter += 1;

  return {
    provider: "leetify",
    externalId: `match-${counter}`,
    playedAt: new Date(Date.UTC(2026, 0, 1, 12, 0) - counter * 3_600_000).toISOString(),
    dateKnown: true,
    map: "de_mirage",
    result: "win",
    roundsFor: 13,
    roundsAgainst: 9,
    halftimeLead: null,
    roundsPlayed: 22,
    kills: 20,
    deaths: 14,
    assists: 4,
    adr: 80,
    headshotPct: 45,
    kast: 72,
    leetifyRating: 0.02,
    utilityDamage: null,
    teamDamage: 0,
    teammatesFlashed: 1,
    enemiesFlashed: 6,
    zeroDamageRounds: null,
    eloDelta: null,
    rankNorm: null,
    teamRank: 2,
    ...overrides,
  };
}

export function makeScored(overrides: Partial<ScoredMatch> = {}): ScoredMatch {
  return {
    ...makeMatch(),
    shameScore: 0,
    signals: [],
    isExhibit: false,
    ...overrides,
  };
}

/** A match that is bad on every axis. */
export function disaster(overrides: Partial<NormalizedMatch> = {}): NormalizedMatch {
  return makeMatch({
    result: "loss",
    roundsFor: 5,
    roundsAgainst: 13,
    roundsPlayed: 18,
    kills: 3,
    deaths: 20,
    adr: 28,
    headshotPct: 10,
    leetifyRating: -0.1,
    teamDamage: 350,
    teammatesFlashed: 8,
    enemiesFlashed: 1,
    zeroDamageRounds: 11,
    halftimeLead: 6,
    eloDelta: -40,
    teamRank: 5,
    ...overrides,
  });
}
