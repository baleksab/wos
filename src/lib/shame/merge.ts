import { MERGE_WINDOW_MINUTES } from "./config";
import type { NormalizedMatch, Provider } from "./types";

/** Which provider wins when both have a value. Leetify has the impact metrics, FACEIT has the ELO. */
const PRIORITY: Provider[] = ["leetify", "faceit", "steam"];

const rank = (provider: Provider) => PRIORITY.indexOf(provider);

function sameGame(a: NormalizedMatch, b: NormalizedMatch): boolean {
  if (a.provider === b.provider) {
    return false;
  }

  const minutes = Math.abs(Date.parse(a.playedAt) - Date.parse(b.playedAt)) / 60_000;
  const timeMatches = !a.dateKnown || !b.dateKnown || minutes <= MERGE_WINDOW_MINUTES;

  if (!timeMatches || a.map !== b.map) {
    return false;
  }

  return a.roundsFor === b.roundsFor && a.roundsAgainst === b.roundsAgainst;
}

export interface MergedMatch {
  match: NormalizedMatch;
  /** Every provider document that went into the match. The first one is the primary. */
  sources: Pick<NormalizedMatch, "provider" | "externalId">[];
}

/** Fills the nulls of the primary match with values from the duplicate. */
function combine(primary: NormalizedMatch, other: NormalizedMatch): NormalizedMatch {
  const result: NormalizedMatch = { ...primary };

  for (const key of Object.keys(other) as (keyof NormalizedMatch)[]) {
    if (result[key] === null && other[key] !== null) {
      (result as unknown as Record<string, unknown>)[key] = other[key];
    }
  }

  return result;
}

/** One game seen on two providers is counted once. Matches from the same provider are never merged. */
export function mergeMatches(matches: NormalizedMatch[]): MergedMatch[] {
  const ordered = [...matches].sort((a, b) => rank(a.provider) - rank(b.provider));
  const merged: MergedMatch[] = [];

  for (const match of ordered) {
    const existing = merged.find(
      (entry) =>
        sameGame(entry.match, match) &&
        !entry.sources.some((source) => source.provider === match.provider),
    );

    if (!existing) {
      merged.push({
        match,
        sources: [{ provider: match.provider, externalId: match.externalId }],
      });
      continue;
    }

    existing.match = combine(existing.match, match);
    existing.sources.push({ provider: match.provider, externalId: match.externalId });
  }

  return merged;
}
