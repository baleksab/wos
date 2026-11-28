import { SIGNALS } from "./config";
import { defined, mean, scale } from "./math";
import type { Baseline, NormalizedMatch, SignalKey } from "./types";

export interface SignalContext {
  baseline: Baseline;
  /** True when the neighbouring matches were bad as well. */
  inBadStreak: boolean;
}

type SignalFn = (match: NormalizedMatch, context: SignalContext) => number;

export function kd(match: NormalizedMatch): number | null {
  if (match.kills === null || match.deaths === null) {
    return null;
  }

  return match.kills / Math.max(match.deaths, 1);
}

/** Rough 0-1 performance of a match from whatever metrics exist, used by the rank gap. */
export function performance(match: NormalizedMatch): number | null {
  const parts: number[] = [];
  const ratio = kd(match);

  if (match.adr !== null) {
    parts.push(scale(match.adr, 0, 120));
  }

  if (ratio !== null) {
    parts.push(scale(ratio, 0, 2));
  }

  if (match.leetifyRating !== null) {
    parts.push(scale(match.leetifyRating, -0.1, 0.1));
  }

  return parts.length === 0 ? null : mean(parts);
}

export const SIGNAL_FUNCTIONS: Record<SignalKey, SignalFn> = {
  "low-impact": (match, { baseline }) => {
    const parts: number[] = [];

    if (match.adr !== null) {
      const { from, to } = SIGNALS.lowImpactAdrRatio;
      parts.push(scale(match.adr / baseline.adr, from, to));
    }

    if (match.leetifyRating !== null) {
      const { from, to } = SIGNALS.lowImpactRating;
      parts.push(scale(match.leetifyRating - baseline.leetifyRating, from, to));
    }

    return parts.length === 0 ? 0 : mean(parts);
  },

  "negative-kd": (match) => {
    const ratio = kd(match);

    if (ratio === null) {
      return 0;
    }

    return scale(ratio, SIGNALS.negativeKd.from, SIGNALS.negativeKd.to);
  },

  "last-in-team": (match) => {
    if (match.teamRank !== 5) {
      return 0;
    }

    return match.result === "loss" ? SIGNALS.lastInTeam.loss : SIGNALS.lastInTeam.win;
  },

  "zero-damage-rounds": (match) => {
    if (match.zeroDamageRounds === null || !match.roundsPlayed) {
      return 0;
    }

    const share = match.zeroDamageRounds / match.roundsPlayed;

    return scale(share, SIGNALS.zeroDamageShare.from, SIGNALS.zeroDamageShare.to);
  },

  "friendly-fire": (match) => {
    if (match.teamDamage === null) {
      return 0;
    }

    return scale(match.teamDamage, SIGNALS.teamDamage.from, SIGNALS.teamDamage.to);
  },

  "flash-traitor": (match) => {
    if (match.teammatesFlashed === null || match.enemiesFlashed === null) {
      return 0;
    }

    if (match.teammatesFlashed < SIGNALS.flashMinTeammates) {
      return 0;
    }

    const surplus = match.teammatesFlashed - match.enemiesFlashed;

    return scale(surplus, SIGNALS.flashSurplus.from, SIGNALS.flashSurplus.to);
  },

  throw: (match) => {
    if (match.result !== "loss" || match.halftimeLead === null) {
      return 0;
    }

    return scale(match.halftimeLead, SIGNALS.throwLead.from, SIGNALS.throwLead.to);
  },

  "elo-bleed": (match) => {
    if (match.eloDelta === null || match.eloDelta >= 0) {
      return 0;
    }

    return scale(-match.eloDelta, SIGNALS.eloLoss.from, SIGNALS.eloLoss.to);
  },

  "rank-gap": (match) => {
    if (match.rankNorm === null) {
      return 0;
    }

    const actual = performance(match);

    if (actual === null) {
      return 0;
    }

    const { min, max } = SIGNALS.rankExpected;
    const expected = min + (max - min) * match.rankNorm;

    return scale(expected - actual, 0, expected);
  },

  "bad-streak": (_match, { inBadStreak }) => (inBadStreak ? 1 : 0),
};

/** Which signals have the data they need. The rest cannot fire for this match. */
export const SIGNAL_APPLICABLE: Record<SignalKey, (match: NormalizedMatch) => boolean> = {
  "low-impact": (match) => match.adr !== null || match.leetifyRating !== null,
  "negative-kd": (match) => match.kills !== null && match.deaths !== null,
  "last-in-team": (match) => match.teamRank !== null,
  "zero-damage-rounds": (match) => match.zeroDamageRounds !== null && Boolean(match.roundsPlayed),
  "friendly-fire": (match) => match.teamDamage !== null,
  "flash-traitor": (match) => match.teammatesFlashed !== null && match.enemiesFlashed !== null,
  throw: (match) => match.halftimeLead !== null,
  "elo-bleed": (match) => match.eloDelta !== null,
  "rank-gap": (match) => match.rankNorm !== null && performance(match) !== null,
  // A bonus on top of the others, not a measurement of its own.
  "bad-streak": () => false,
};

export function listBaselineValues(matches: NormalizedMatch[]) {
  return {
    adr: defined(matches.map((match) => match.adr)),
    leetifyRating: defined(matches.map((match) => match.leetifyRating)),
  };
}
