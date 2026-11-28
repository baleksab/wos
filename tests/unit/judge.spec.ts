import { describe, expect, it } from "vitest";

import { decideVerdict, evaluateBadges, judgePlayer, mergeMatches } from "@/lib/shame";

import { disaster, makeMatch, makeScored } from "./helpers";

const exhibit = (score: number, overrides = {}) =>
  makeScored({ shameScore: score, isExhibit: true, ...overrides });

describe("decideVerdict", () => {
  it("is innocent without exhibits", () => {
    expect(decideVerdict({ exhibits: [], exhibitCount: 0, trend: 0 })).toBe("innocent");
  });

  it("is probation with one or two exhibits", () => {
    expect(decideVerdict({ exhibits: [exhibit(60)], exhibitCount: 1, trend: 0 })).toBe("probation");
    expect(decideVerdict({ exhibits: [exhibit(60), exhibit(60)], exhibitCount: 2, trend: 0 })).toBe(
      "probation",
    );
  });

  it("is probation on a rising trend, but only above the boundary", () => {
    expect(decideVerdict({ exhibits: [], exhibitCount: 0, trend: 5 })).toBe("innocent");
    expect(decideVerdict({ exhibits: [], exhibitCount: 0, trend: 5.1 })).toBe("probation");
  });

  it("is wall material with three exhibits", () => {
    const exhibits = [exhibit(60), exhibit(60), exhibit(60)];

    expect(decideVerdict({ exhibits, exhibitCount: 3, trend: 0 })).toBe("wall-material");
  });

  it("is wall material with one exhibit above 85, but not exactly 85", () => {
    expect(decideVerdict({ exhibits: [exhibit(86)], exhibitCount: 1, trend: 0 })).toBe(
      "wall-material",
    );
    expect(decideVerdict({ exhibits: [exhibit(85)], exhibitCount: 1, trend: 0 })).toBe("probation");
  });

  it("needs five exhibits averaging above 80 for the hall of shame", () => {
    const strong = Array.from({ length: 5 }, () => exhibit(81));
    const exact = Array.from({ length: 5 }, () => exhibit(80));

    expect(decideVerdict({ exhibits: strong, exhibitCount: 5, trend: 0 })).toBe("hall-of-shame");
    expect(decideVerdict({ exhibits: exact, exhibitCount: 5, trend: 0 })).toBe("wall-material");
    expect(decideVerdict({ exhibits: strong.slice(0, 4), exhibitCount: 4, trend: 0 })).toBe(
      "wall-material",
    );
  });
});

describe("judgePlayer", () => {
  it("returns the five worst exhibits, worst first", () => {
    const matches = [50, 90, 60, 70, 95, 65, 58, 40].map((score) =>
      exhibit(score, { isExhibit: score >= 55 }),
    );
    const result = judgePlayer(matches);

    expect(result.exhibits.map((match) => match.shameScore)).toEqual([95, 90, 70, 65, 60]);
    expect(result.exhibitCount).toBe(6);
    expect(result.worstScore).toBe(95);
    expect(result.shameIndex).toBe(76);
  });

  it("computes a positive trend when the latest matches are worse", () => {
    const now = Date.UTC(2026, 0, 1);
    const matches = Array.from({ length: 20 }, (_, index) =>
      makeScored({
        playedAt: new Date(now - index * 3_600_000).toISOString(),
        shameScore: index < 10 ? 60 : 20,
      }),
    );

    expect(judgePlayer(matches).trend).toBe(40);
  });

  it("has a zero trend when there is no previous window", () => {
    expect(judgePlayer([makeScored({ shameScore: 90 })]).trend).toBe(0);
  });

  it("handles an empty window", () => {
    const result = judgePlayer([]);

    expect(result.verdict).toBe("innocent");
    expect(result.shameIndex).toBe(0);
  });
});

describe("evaluateBadges", () => {
  it("awards the tourist for three matches with a tiny ADR", () => {
    const matches = Array.from({ length: 3 }, () => makeScored({ adr: 30 }));

    expect(evaluateBadges(matches)).toContain("tourist");
    expect(evaluateBadges(matches.slice(0, 2))).not.toContain("tourist");
  });

  it("awards the anchor for being last in most lost games", () => {
    const matches = Array.from({ length: 4 }, () => makeScored({ result: "loss", teamRank: 5 }));

    expect(evaluateBadges(matches)).toContain("anchor");
  });

  it("awards the choke artist for two throws", () => {
    const signal = { key: "throw" as const, value: 1, weight: 0.25 };
    const matches = [makeScored({ signals: [signal] }), makeScored({ signals: [signal] })];

    expect(evaluateBadges(matches)).toContain("choke-artist");
  });

  it("awards the flash terrorist and the elo philanthropist", () => {
    const matches = Array.from({ length: 3 }, () =>
      makeScored({ teammatesFlashed: 5, enemiesFlashed: 1, eloDelta: -40 }),
    );
    const badges = evaluateBadges(matches);

    expect(badges).toContain("flash-grenade-terrorist");
    expect(badges).toContain("elo-philanthropist");
  });

  it("awards the bot impersonator and the friendly fire enjoyer", () => {
    const matches = Array.from({ length: 3 }, () =>
      makeScored({ kills: 5, deaths: 20, headshotPct: 10, teamDamage: 250 }),
    );
    const badges = evaluateBadges(matches);

    expect(badges).toContain("bot-impersonator");
    expect(badges).toContain("friendly-fire-enjoyer");
  });

  it("gives a clean record only without exhibits and with enough matches", () => {
    const clean = Array.from({ length: 5 }, () => makeScored());

    expect(evaluateBadges(clean)).toContain("clean-record");
    expect(evaluateBadges(clean.slice(0, 4))).not.toContain("clean-record");
    expect(evaluateBadges([...clean, makeScored({ isExhibit: true })])).not.toContain(
      "clean-record",
    );
  });
});

describe("mergeMatches", () => {
  const playedAt = "2026-01-01T12:00:00.000Z";

  it("counts a game seen on two providers once and fills the gaps", () => {
    const leetify = makeMatch({
      provider: "leetify",
      playedAt,
      eloDelta: null,
      leetifyRating: -0.05,
    });
    const faceit = makeMatch({
      provider: "faceit",
      playedAt: "2026-01-01T12:20:00.000Z",
      eloDelta: -30,
      leetifyRating: null,
    });
    const merged = mergeMatches([faceit, leetify]);

    expect(merged).toHaveLength(1);
    expect(merged[0]!.match.provider).toBe("leetify");
    expect(merged[0]!.match.eloDelta).toBe(-30);
    expect(merged[0]!.match.leetifyRating).toBe(-0.05);
    expect(merged[0]!.sources).toHaveLength(2);
  });

  it("keeps matches with a different map, score or time apart", () => {
    const base = makeMatch({ provider: "leetify", playedAt });

    expect(
      mergeMatches([base, makeMatch({ provider: "faceit", playedAt, map: "de_nuke" })]),
    ).toHaveLength(2);
    expect(
      mergeMatches([base, makeMatch({ provider: "faceit", playedAt, roundsFor: 12 })]),
    ).toHaveLength(2);
    expect(
      mergeMatches([base, makeMatch({ provider: "faceit", playedAt: "2026-01-01T14:00:00.000Z" })]),
    ).toHaveLength(2);
  });

  it("never merges two matches of the same provider", () => {
    const a = makeMatch({ provider: "leetify", playedAt });
    const b = makeMatch({ provider: "leetify", playedAt });

    expect(mergeMatches([a, b])).toHaveLength(2);
  });

  it("is stable when a disaster is merged with itself", () => {
    const a = disaster({ provider: "leetify", playedAt });
    const b = disaster({ provider: "faceit", playedAt });

    expect(mergeMatches([a, b])).toHaveLength(1);
  });
});
