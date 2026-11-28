import {
  ANALYSIS_WINDOW,
  DEFAULT_BASELINE,
  EXHIBIT_THRESHOLD,
  MIN_COVERAGE,
  MIN_BASELINE_MATCHES,
  MIN_ROUNDS_PLAYED,
  SIGNAL_WEIGHTS,
  SIGNALS,
} from "./config";
import { median } from "./math";
import {
  listBaselineValues,
  SIGNAL_APPLICABLE,
  SIGNAL_FUNCTIONS,
  type SignalContext,
} from "./signals";
import type { Baseline, NormalizedMatch, ScoredMatch, Signal, SignalKey } from "./types";
import { SIGNAL_KEYS } from "./types";

export interface ScoreResult {
  score: number;
  signals: Signal[];
}

/** The player's own typical numbers, so a normal bad day is not shamed and a weak player is not shamed for being weak. */
export function computeBaseline(matches: NormalizedMatch[]): Baseline {
  const { adr, leetifyRating } = listBaselineValues(matches);

  return {
    adr: adr.length >= MIN_BASELINE_MATCHES ? median(adr) : DEFAULT_BASELINE.adr,
    leetifyRating:
      leetifyRating.length >= MIN_BASELINE_MATCHES
        ? median(leetifyRating)
        : DEFAULT_BASELINE.leetifyRating,
  };
}

function roundsOf(match: NormalizedMatch): number {
  if (match.roundsPlayed !== null) {
    return match.roundsPlayed;
  }

  if (match.roundsFor !== null && match.roundsAgainst !== null) {
    return match.roundsFor + match.roundsAgainst;
  }

  return 0;
}

export function isPlayedLongEnough(match: NormalizedMatch): boolean {
  return roundsOf(match) >= MIN_ROUNDS_PLAYED;
}

/** Share (0-1) of the signal weight that has data for this match. */
export function coverageOf(match: NormalizedMatch): number {
  let total = 0;
  let measurable = 0;

  for (const key of SIGNAL_KEYS) {
    if (key === "bad-streak") {
      continue;
    }

    total += SIGNAL_WEIGHTS[key];

    if (SIGNAL_APPLICABLE[key](match)) {
      measurable += SIGNAL_WEIGHTS[key];
    }
  }

  return total === 0 ? 0 : measurable / total;
}

/** Scores one match. A match with too few rounds (a disconnect or a remake) always scores 0. */
export function scoreMatch(match: NormalizedMatch, context: SignalContext): ScoreResult {
  if (!isPlayedLongEnough(match)) {
    return { score: 0, signals: [] };
  }

  const signals: Signal[] = [];

  for (const key of SIGNAL_KEYS) {
    const value = SIGNAL_FUNCTIONS[key](match, context);

    if (value > 0) {
      signals.push({ key, value: Math.round(value * 1000) / 1000, weight: SIGNAL_WEIGHTS[key] });
    }
  }

  const raw = signals.reduce((sum, signal) => sum + signal.value * signal.weight, 0);
  const boost = 1 / Math.sqrt(Math.max(MIN_COVERAGE, coverageOf(match)));

  return { score: Math.min(100, Math.round(raw * boost * 100)), signals };
}

/**
 * Scores a whole window. The input can be in any order. The result is newest first, limited to the
 * analysis window, and the streak bonus is applied in a second pass from the neighbouring matches.
 */
export function scoreMatches(matches: NormalizedMatch[]): ScoredMatch[] {
  const sorted = [...matches]
    .sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt))
    .slice(0, ANALYSIS_WINDOW);
  const baseline = computeBaseline(sorted);

  const base = sorted.map((match) => scoreMatch(match, { baseline, inBadStreak: false }).score);

  return sorted.map((match, index) => {
    const previous = base[index - 1] ?? 0;
    const next = base[index + 1] ?? 0;
    const inBadStreak =
      base[index]! >= SIGNALS.streakBaseScore &&
      (previous >= SIGNALS.streakBaseScore || next >= SIGNALS.streakBaseScore);

    const { score, signals } = scoreMatch(match, { baseline, inBadStreak });

    return {
      ...match,
      shameScore: score,
      signals,
      isExhibit: score >= EXHIBIT_THRESHOLD && isPlayedLongEnough(match),
    };
  });
}

export function hasSignal(match: ScoredMatch, key: SignalKey, minValue = 0): boolean {
  return match.signals.some((signal) => signal.key === key && signal.value > minValue);
}
