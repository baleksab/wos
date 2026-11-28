import type { NormalizedMatch } from "../shame/types";

/** Shape of the raw metrics stored on a `player-matches` document. */
export type MatchMetrics = Omit<NormalizedMatch, "provider" | "externalId" | "playedAt"> & {
  playedAt: string;
};

type NullableDoc = { [K in keyof NormalizedMatch]?: NormalizedMatch[K] | null };

/** Payload returns null/undefined for empty numbers, the engine uses null only. */
export function docToMatch(doc: NullableDoc): NormalizedMatch {
  const num = (value: number | null | undefined) => value ?? null;

  return {
    provider: doc.provider!,
    externalId: doc.externalId!,
    playedAt: new Date(doc.playedAt!).toISOString(),
    dateKnown: doc.dateKnown ?? true,
    map: doc.map ?? "unknown",
    result: doc.result ?? "draw",
    roundsFor: num(doc.roundsFor),
    roundsAgainst: num(doc.roundsAgainst),
    halftimeLead: num(doc.halftimeLead),
    roundsPlayed: num(doc.roundsPlayed),
    kills: num(doc.kills),
    deaths: num(doc.deaths),
    assists: num(doc.assists),
    adr: num(doc.adr),
    headshotPct: num(doc.headshotPct),
    kast: num(doc.kast),
    leetifyRating: num(doc.leetifyRating),
    utilityDamage: num(doc.utilityDamage),
    teamDamage: num(doc.teamDamage),
    teammatesFlashed: num(doc.teammatesFlashed),
    enemiesFlashed: num(doc.enemiesFlashed),
    zeroDamageRounds: num(doc.zeroDamageRounds),
    eloDelta: num(doc.eloDelta),
    rankNorm: num(doc.rankNorm),
    teamRank: num(doc.teamRank),
  };
}

/** The raw metrics of a match as stored, without the identity fields. */
export function matchToData(match: NormalizedMatch) {
  const { provider, externalId, ...rest } = match;

  return { provider, externalId, ...rest };
}
