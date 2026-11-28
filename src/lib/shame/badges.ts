import { BADGE_RULES } from "./config";
import { defined } from "./math";
import { kd } from "./signals";
import { hasSignal } from "./score";
import type { BadgeKey, ScoredMatch } from "./types";

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Which crimes the player was caught committing in the analysed window. */
export function evaluateBadges(matches: ScoredMatch[]): BadgeKey[] {
  const badges: BadgeKey[] = [];

  const lowAdr = matches.filter(
    (match) => match.adr !== null && match.adr < BADGE_RULES.tourist.maxAdr,
  );

  if (lowAdr.length >= BADGE_RULES.tourist.minMatches) {
    badges.push("tourist");
  }

  const heavyTeamDamage = matches.filter(
    (match) =>
      match.teamDamage !== null &&
      match.teamDamage >= BADGE_RULES.friendlyFireEnjoyer.minTeamDamage,
  );

  if (heavyTeamDamage.length >= BADGE_RULES.friendlyFireEnjoyer.minMatches) {
    badges.push("friendly-fire-enjoyer");
  }

  const teammatesFlashed = sum(defined(matches.map((match) => match.teammatesFlashed)));
  const enemiesFlashed = sum(defined(matches.map((match) => match.enemiesFlashed)));

  if (
    teammatesFlashed >= BADGE_RULES.flashGrenadeTerrorist.minTeammatesFlashed &&
    teammatesFlashed > enemiesFlashed
  ) {
    badges.push("flash-grenade-terrorist");
  }

  const rankedLosses = matches.filter(
    (match) => match.result === "loss" && match.teamRank !== null,
  );
  const lastInLosses = rankedLosses.filter((match) => match.teamRank === 5);

  if (
    rankedLosses.length >= BADGE_RULES.anchor.minLosses &&
    lastInLosses.length / rankedLosses.length >= BADGE_RULES.anchor.minShare
  ) {
    badges.push("anchor");
  }

  const throws = matches.filter((match) =>
    hasSignal(match, "throw", BADGE_RULES.chokeArtist.minThrowSignal),
  );

  if (throws.length >= BADGE_RULES.chokeArtist.minThrows) {
    badges.push("choke-artist");
  }

  const netElo = sum(defined(matches.map((match) => match.eloDelta)));

  if (netElo <= -BADGE_RULES.eloPhilanthropist.minNetLoss) {
    badges.push("elo-philanthropist");
  }

  const botLike = matches.filter((match) => {
    const ratio = kd(match);

    return (
      ratio !== null &&
      ratio < BADGE_RULES.botImpersonator.maxKd &&
      match.headshotPct !== null &&
      match.headshotPct < BADGE_RULES.botImpersonator.maxHeadshotPct
    );
  });

  if (botLike.length >= BADGE_RULES.botImpersonator.minMatches) {
    badges.push("bot-impersonator");
  }

  const hasExhibit = matches.some((match) => match.isExhibit);

  if (!hasExhibit && matches.length >= BADGE_RULES.cleanRecord.minMatches) {
    badges.push("clean-record");
  }

  return badges;
}
