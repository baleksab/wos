import { TOP_EXHIBITS, VERDICT_RULES } from "./config";
import { mean } from "./math";
import type { Judgement, ScoredMatch, Verdict } from "./types";

/** Average score of the latest window minus the previous one. Needs both windows to have matches. */
export function computeTrend(matchesNewestFirst: ScoredMatch[]): number {
  const size = VERDICT_RULES.trendWindow;
  const recent = matchesNewestFirst.slice(0, size);
  const previous = matchesNewestFirst.slice(size, size * 2);

  if (recent.length === 0 || previous.length === 0) {
    return 0;
  }

  const difference =
    mean(recent.map((match) => match.shameScore)) - mean(previous.map((match) => match.shameScore));

  return Math.round(difference * 10) / 10;
}

export function decideVerdict(input: {
  exhibits: ScoredMatch[];
  exhibitCount: number;
  trend: number;
}): Verdict {
  const { exhibits, exhibitCount, trend } = input;
  const top = exhibits.slice(0, TOP_EXHIBITS);

  if (
    top.length === TOP_EXHIBITS &&
    mean(top.map((match) => match.shameScore)) > VERDICT_RULES.hallOfShameAverage
  ) {
    return "hall-of-shame";
  }

  const worst = top[0]?.shameScore ?? 0;

  if (exhibitCount >= VERDICT_RULES.wallExhibitCount || worst > VERDICT_RULES.wallSingleScore) {
    return "wall-material";
  }

  if (exhibitCount >= 1 || trend > VERDICT_RULES.risingTrend) {
    return "probation";
  }

  return "innocent";
}

/** Takes scored matches in any order and returns the ruling for the player. */
export function judgePlayer(matches: ScoredMatch[]): Judgement {
  const newestFirst = [...matches].sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));
  const allExhibits = newestFirst
    .filter((match) => match.isExhibit)
    .sort((a, b) => b.shameScore - a.shameScore);
  const exhibits = allExhibits.slice(0, TOP_EXHIBITS);
  const trend = computeTrend(newestFirst);

  return {
    verdict: decideVerdict({ exhibits, exhibitCount: allExhibits.length, trend }),
    shameIndex: Math.round(mean(exhibits.map((match) => match.shameScore))),
    exhibits,
    exhibitCount: allExhibits.length,
    worstScore: allExhibits[0]?.shameScore ?? 0,
    trend,
    matchesAnalysed: newestFirst.length,
  };
}
