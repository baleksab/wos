import type { SignalKey } from "./types";

/**
 * Every tunable number of the Shame Engine lives here. Nothing is scattered in the code,
 * so the formula can be retuned in one place and every match recomputed from stored data.
 */

/** Signal weights. They intentionally sum to more than 1, because only a few signals fire in one match. */
export const SIGNAL_WEIGHTS: Record<SignalKey, number> = {
  /** Far below the player's own ADR and Leetify rating. The core of the score. */
  "low-impact": 0.3,
  /** Kills versus deaths, 0-15 hurts the most. */
  "negative-kd": 0.25,
  /** Worst rating in the team, worse on a lost game. */
  "last-in-team": 0.2,
  /** A large share of rounds without dealing any damage. */
  "zero-damage-rounds": 0.15,
  /** Damage dealt to teammates. */
  "friendly-fire": 0.2,
  /** More teammates flashed than enemies. */
  "flash-traitor": 0.15,
  /** Lost the match after leading at halftime. */
  throw: 0.25,
  /** Large ELO loss on FACEIT. */
  "elo-bleed": 0.1,
  /** Performed far below what the rank would suggest. */
  "rank-gap": 0.15,
  /** Small bonus when the neighbouring matches were bad as well. */
  "bad-streak": 0.05,
};

/**
 * Signals without data cannot fire, so a match from a provider with sparse data would be capped far
 * below 100 even when it was a disaster. The score is boosted by 1 / sqrt(coverage), where coverage is
 * the share of signal weight that could be measured. Full data means no boost. The coverage never
 * counts below this value, which limits the boost to about 2x.
 */
export const MIN_COVERAGE = 0.25;

/** A match scoring at least this is shown publicly as an exhibit. */
export const EXHIBIT_THRESHOLD = 55;

/** Fewer rounds than this means a disconnect or a remake, which is not shame. */
export const MIN_ROUNDS_PLAYED = 8;

/** How many of the latest matches are analysed. */
export const ANALYSIS_WINDOW = 30;

/** Number of worst exhibits the case file shows. */
export const TOP_EXHIBITS = 5;

/** Fallbacks used when the player has too few matches for their own baseline. */
export const DEFAULT_BASELINE = { adr: 75, leetifyRating: 0 };

/** Baseline needs at least this many matches, otherwise the defaults are used. */
export const MIN_BASELINE_MATCHES = 5;

export const SIGNALS = {
  /** ADR relative to baseline: 0 at 90 percent of the baseline, full at 40 percent. */
  lowImpactAdrRatio: { from: 0.9, to: 0.4 },
  /** Leetify rating difference to baseline: 0 at -0.01, full at -0.08. */
  lowImpactRating: { from: -0.01, to: -0.08 },
  /** K/D: 0 at 0.8, full at 0.25. */
  negativeKd: { from: 0.8, to: 0.25 },
  /** Share of rounds without damage: 0 at 30 percent, full at 60 percent. */
  zeroDamageShare: { from: 0.3, to: 0.6 },
  /** Team damage: 0 at 100, full at 400. */
  teamDamage: { from: 100, to: 400 },
  /** Teammates flashed needed before the signal can fire at all. */
  flashMinTeammates: 3,
  /** Teammates minus enemies flashed: 0 at 0, full at 8. */
  flashSurplus: { from: 0, to: 8 },
  /** Halftime lead needed for a lost match to count as a throw: 0 at 4, full at 8 rounds. */
  throwLead: { from: 4, to: 8 },
  /** ELO lost: 0 at 25 (a normal loss), full at 60. */
  eloLoss: { from: 25, to: 60 },
  /** Expected performance for the best rank is 0.65 and for the worst 0.35. */
  rankExpected: { min: 0.35, max: 0.65 },
  /** A neighbour match with a base score at or above this makes a streak. */
  streakBaseScore: 40,
  /** Last-in-team strength on a loss and on a win. */
  lastInTeam: { loss: 1, win: 0.4 },
};

export const VERDICT_RULES = {
  /** Average of the top 5 exhibits must be above this for the hall of shame. */
  hallOfShameAverage: 80,
  /** Exhibits needed for the wall. */
  wallExhibitCount: 3,
  /** One exhibit above this puts the player on the wall straight away. */
  wallSingleScore: 85,
  /** Trend above this counts as a rising shame trend. */
  risingTrend: 5,
  /** Matches per trend window. */
  trendWindow: 10,
};

export const BADGE_RULES = {
  tourist: { maxAdr: 35, minMatches: 3 },
  friendlyFireEnjoyer: { minTeamDamage: 200, minMatches: 2 },
  flashGrenadeTerrorist: { minTeammatesFlashed: 10 },
  anchor: { minLosses: 3, minShare: 0.6 },
  chokeArtist: { minThrows: 2, minThrowSignal: 0.5 },
  eloPhilanthropist: { minNetLoss: 100 },
  botImpersonator: { maxKd: 0.6, maxHeadshotPct: 25, minMatches: 3 },
  cleanRecord: { minMatches: 5 },
};

/** Two matches from different providers are the same game when the map and the score match and the end times are this close. */
export const MERGE_WINDOW_MINUTES = 45;
