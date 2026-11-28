export const PROVIDERS = ["faceit", "leetify", "steam"] as const;
export type Provider = (typeof PROVIDERS)[number];

export type MatchResult = "win" | "loss" | "draw";

export const VERDICTS = ["innocent", "probation", "wall-material", "hall-of-shame"] as const;
export type Verdict = (typeof VERDICTS)[number];

export const BADGE_KEYS = [
  "tourist",
  "friendly-fire-enjoyer",
  "flash-grenade-terrorist",
  "anchor",
  "choke-artist",
  "elo-philanthropist",
  "bot-impersonator",
  "clean-record",
] as const;
export type BadgeKey = (typeof BADGE_KEYS)[number];

export const SIGNAL_KEYS = [
  "low-impact",
  "negative-kd",
  "last-in-team",
  "zero-damage-rounds",
  "friendly-fire",
  "flash-traitor",
  "throw",
  "elo-bleed",
  "rank-gap",
  "bad-streak",
] as const;
export type SignalKey = (typeof SIGNAL_KEYS)[number];

/** A match in the shape the engine understands, no matter which provider it came from. */
export interface NormalizedMatch {
  provider: Provider;
  externalId: string;
  /** ISO timestamp of the end of the match. Only the order is meaningful when `dateKnown` is false. */
  playedAt: string;
  /** False when the provider hides the real date and `playedAt` only keeps the order of the matches. */
  dateKnown: boolean;
  map: string;
  result: MatchResult;
  roundsFor: number | null;
  roundsAgainst: number | null;
  /** Rounds the player's team led by at halftime (own minus enemy), when the provider exposes it. */
  halftimeLead: number | null;
  roundsPlayed: number | null;
  kills: number | null;
  deaths: number | null;
  assists: number | null;
  adr: number | null;
  headshotPct: number | null;
  kast: number | null;
  leetifyRating: number | null;
  utilityDamage: number | null;
  teamDamage: number | null;
  teammatesFlashed: number | null;
  enemiesFlashed: number | null;
  zeroDamageRounds: number | null;
  eloDelta: number | null;
  /** Rank of the player at the time of the match, normalised to 0-1 (1 is the best). */
  rankNorm: number | null;
  /** Rank in the player's own team by rating, 1 (best) to 5 (worst). */
  teamRank: number | null;
}

export interface Signal {
  key: SignalKey;
  /** 0-1, how strongly the signal fired. */
  value: number;
  weight: number;
}

export interface ScoredMatch extends NormalizedMatch {
  shameScore: number;
  signals: Signal[];
  isExhibit: boolean;
}

export interface Baseline {
  adr: number;
  leetifyRating: number;
}

export interface Judgement {
  verdict: Verdict;
  /** Average of the top 5 exhibits, 0 when there are none. */
  shameIndex: number;
  /** Up to five worst exhibits, worst first. */
  exhibits: ScoredMatch[];
  exhibitCount: number;
  worstScore: number;
  /** Average score of the last 10 matches minus the previous 10. Positive means getting worse. */
  trend: number;
  matchesAnalysed: number;
}
