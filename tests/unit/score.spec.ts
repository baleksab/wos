import { describe, expect, it } from "vitest";

import { coverageOf, EXHIBIT_THRESHOLD, scoreMatch, scoreMatches } from "@/lib/shame";
import { SIGNAL_FUNCTIONS } from "@/lib/shame/signals";
import { scale } from "@/lib/shame/math";

import { disaster, makeMatch } from "./helpers";

const context = { baseline: { adr: 75, leetifyRating: 0 }, inBadStreak: false };

describe("scale", () => {
  it("works in both directions and clamps", () => {
    expect(scale(5, 0, 10)).toBe(0.5);
    expect(scale(0.25, 0.8, 0.25)).toBe(1);
    expect(scale(2, 0.8, 0.25)).toBe(0);
    expect(scale(-5, 0, 10)).toBe(0);
  });
});

describe("signals", () => {
  it("low-impact fires far below the baseline and not at it", () => {
    expect(SIGNAL_FUNCTIONS["low-impact"](makeMatch({ adr: 75, leetifyRating: 0 }), context)).toBe(
      0,
    );
    expect(
      SIGNAL_FUNCTIONS["low-impact"](makeMatch({ adr: 25, leetifyRating: -0.1 }), context),
    ).toBeGreaterThan(0.9);
  });

  it("negative-kd hurts the most at 0-15", () => {
    expect(SIGNAL_FUNCTIONS["negative-kd"](makeMatch({ kills: 0, deaths: 15 }), context)).toBe(1);
    expect(SIGNAL_FUNCTIONS["negative-kd"](makeMatch({ kills: 20, deaths: 10 }), context)).toBe(0);
  });

  it("negative-kd survives zero deaths", () => {
    expect(SIGNAL_FUNCTIONS["negative-kd"](makeMatch({ kills: 5, deaths: 0 }), context)).toBe(0);
  });

  it("last-in-team is stronger on a loss", () => {
    const loss = SIGNAL_FUNCTIONS["last-in-team"](
      makeMatch({ teamRank: 5, result: "loss" }),
      context,
    );
    const win = SIGNAL_FUNCTIONS["last-in-team"](
      makeMatch({ teamRank: 5, result: "win" }),
      context,
    );

    expect(loss).toBeGreaterThan(win);
    expect(SIGNAL_FUNCTIONS["last-in-team"](makeMatch({ teamRank: 4 }), context)).toBe(0);
  });

  it("zero-damage-rounds needs the data", () => {
    expect(
      SIGNAL_FUNCTIONS["zero-damage-rounds"](makeMatch({ zeroDamageRounds: null }), context),
    ).toBe(0);
    expect(
      SIGNAL_FUNCTIONS["zero-damage-rounds"](
        makeMatch({ zeroDamageRounds: 14, roundsPlayed: 22 }),
        context,
      ),
    ).toBeGreaterThan(0.9);
  });

  it("flash-traitor ignores a couple of accidents", () => {
    expect(
      SIGNAL_FUNCTIONS["flash-traitor"](
        makeMatch({ teammatesFlashed: 2, enemiesFlashed: 0 }),
        context,
      ),
    ).toBe(0);
    expect(
      SIGNAL_FUNCTIONS["flash-traitor"](
        makeMatch({ teammatesFlashed: 9, enemiesFlashed: 1 }),
        context,
      ),
    ).toBe(1);
  });

  it("throw needs a lost match and a halftime lead", () => {
    expect(SIGNAL_FUNCTIONS.throw(makeMatch({ result: "win", halftimeLead: 8 }), context)).toBe(0);
    expect(SIGNAL_FUNCTIONS.throw(makeMatch({ result: "loss", halftimeLead: null }), context)).toBe(
      0,
    );
    expect(SIGNAL_FUNCTIONS.throw(makeMatch({ result: "loss", halftimeLead: 4 }), context)).toBe(0);
    expect(SIGNAL_FUNCTIONS.throw(makeMatch({ result: "loss", halftimeLead: 8 }), context)).toBe(1);
  });

  it("elo-bleed ignores a normal loss and gains", () => {
    expect(SIGNAL_FUNCTIONS["elo-bleed"](makeMatch({ eloDelta: -25 }), context)).toBe(0);
    expect(SIGNAL_FUNCTIONS["elo-bleed"](makeMatch({ eloDelta: 20 }), context)).toBe(0);
    expect(SIGNAL_FUNCTIONS["elo-bleed"](makeMatch({ eloDelta: -60 }), context)).toBe(1);
  });

  it("rank-gap shames a high rank with a low performance", () => {
    const bad = makeMatch({ rankNorm: 1, adr: 30, kills: 5, deaths: 20, leetifyRating: -0.08 });
    const fine = makeMatch({ rankNorm: 0, adr: 30, kills: 5, deaths: 20, leetifyRating: -0.08 });

    expect(SIGNAL_FUNCTIONS["rank-gap"](bad, context)).toBeGreaterThan(
      SIGNAL_FUNCTIONS["rank-gap"](fine, context),
    );
    expect(SIGNAL_FUNCTIONS["rank-gap"](makeMatch({ rankNorm: null }), context)).toBe(0);
  });
});

describe("scoreMatch", () => {
  it("scores a good match close to zero", () => {
    expect(scoreMatch(makeMatch(), context).score).toBeLessThan(10);
  });

  it("scores a disaster far above the exhibit threshold", () => {
    const { score, signals } = scoreMatch(disaster(), context);

    expect(score).toBeGreaterThan(EXHIBIT_THRESHOLD);
    expect(score).toBeLessThanOrEqual(100);
    expect(signals.length).toBeGreaterThan(5);
  });

  it("scores a disconnect as zero", () => {
    const result = scoreMatch(
      disaster({ roundsPlayed: 5, roundsFor: 2, roundsAgainst: 3 }),
      context,
    );

    expect(result).toEqual({ score: 0, signals: [] });
  });

  it("handles a match with every metric missing", () => {
    const empty = makeMatch({
      kills: null,
      deaths: null,
      adr: null,
      leetifyRating: null,
      teamDamage: null,
      teammatesFlashed: null,
      enemiesFlashed: null,
      teamRank: null,
    });

    expect(scoreMatch(empty, context).score).toBe(0);
  });

  it("uses the round score when roundsPlayed is missing", () => {
    expect(
      scoreMatch(disaster({ roundsPlayed: null, roundsFor: 2, roundsAgainst: 3 }), context).score,
    ).toBe(0);
    expect(
      scoreMatch(disaster({ roundsPlayed: null, roundsFor: 5, roundsAgainst: 13 }), context).score,
    ).toBeGreaterThan(0);
  });

  it("explains the score with signals", () => {
    const { signals } = scoreMatch(disaster(), context);

    expect(signals.map((signal) => signal.key)).toContain("throw");
    expect(signals.every((signal) => signal.value > 0 && signal.value <= 1)).toBe(true);
  });
});

describe("scoreMatches", () => {
  it("returns newest first and flags exhibits", () => {
    const scored = scoreMatches([makeMatch(), disaster(), makeMatch()]);

    expect(scored.some((match) => match.isExhibit)).toBe(true);
    expect(Date.parse(scored[0]!.playedAt)).toBeGreaterThan(Date.parse(scored[2]!.playedAt));
  });

  it("limits the analysis to the window", () => {
    const many = Array.from({ length: 50 }, () => makeMatch());

    expect(scoreMatches(many)).toHaveLength(30);
  });

  it("gives a streak bonus to neighbouring bad matches", () => {
    const lone = scoreMatches([makeMatch(), disaster(), makeMatch()]).find((m) => m.isExhibit)!;
    const streak = scoreMatches([disaster(), disaster(), makeMatch()]);

    expect(lone.signals.some((signal) => signal.key === "bad-streak")).toBe(false);
    expect(streak[0]!.signals.some((signal) => signal.key === "bad-streak")).toBe(true);
  });

  it("does not shame a player for a normal day below the lobby but at their own baseline", () => {
    const weakButConsistent = Array.from({ length: 10 }, () =>
      makeMatch({ adr: 45, kills: 12, deaths: 15, leetifyRating: -0.04 }),
    );

    expect(scoreMatches(weakButConsistent).every((match) => !match.isExhibit)).toBe(true);
  });
});

describe("coverage boost", () => {
  /** A disaster that only has the data of the Leetify web history: kills, deaths and rating. */
  const sparse = (overrides = {}) =>
    makeMatch({
      kills: 3,
      deaths: 18,
      adr: null,
      leetifyRating: -0.08,
      headshotPct: null,
      teamDamage: null,
      teammatesFlashed: null,
      enemiesFlashed: null,
      teamRank: null,
      result: "loss",
      ...overrides,
    });

  it("has full coverage for a match with every measurable metric", () => {
    const full = disaster({ rankNorm: 0.5 });

    expect(coverageOf(full)).toBe(1);
  });

  it("does not let sparse data cap a disaster below the exhibit threshold", () => {
    expect(coverageOf(sparse())).toBeLessThan(0.5);
    expect(scoreMatch(sparse(), context).score).toBeGreaterThan(EXHIBIT_THRESHOLD);
  });

  it("does not boost a match that was fine", () => {
    expect(scoreMatch(sparse({ kills: 20, deaths: 10, leetifyRating: 0.03 }), context).score).toBe(
      0,
    );
  });

  it("gives a match without any measurable data a zero", () => {
    const empty = sparse({ kills: null, deaths: null, leetifyRating: null });

    expect(coverageOf(empty)).toBe(0);
    expect(scoreMatch(empty, context).score).toBe(0);
  });
});
