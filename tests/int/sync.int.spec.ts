import { getPayload, type Payload } from "payload";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { MatchProvider, ProviderResult } from "@/lib/providers/types";
import type { NormalizedMatch } from "@/lib/shame";
import { syncPlayer, type SyncProviders } from "@/lib/sync/syncPlayer";
import config from "@/payload.config";

import { disaster, makeMatch } from "../unit/helpers";

let payload: Payload;
let playerId: string;
let userId: string;

const playedAt = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();

function provider(matches: ProviderResult<NormalizedMatch[]>): MatchProvider {
  return {
    fetchProfile: async () => ({
      status: "ok",
      data: { displayName: "Test", avatarUrl: null, profileUrl: null },
    }),
    fetchRecentMatches: async () => matches,
  };
}

const steam = provider({ status: "ok", data: [] });

function providersWith(
  leetify: ProviderResult<NormalizedMatch[]>,
  faceit: ProviderResult<NormalizedMatch[]>,
): SyncProviders {
  return { steam, leetify: provider(leetify), faceit: provider(faceit) };
}

const leetifyMatches = (): NormalizedMatch[] => [
  ...Array.from({ length: 4 }, (_, index) =>
    disaster({
      provider: "leetify",
      externalId: `l-bad-${index}`,
      playedAt: playedAt(index + 1),
      map: `de_map${index}`,
    }),
  ),
  ...Array.from({ length: 6 }, (_, index) =>
    makeMatch({
      provider: "leetify",
      externalId: `l-ok-${index}`,
      playedAt: playedAt(index + 10),
      map: `de_ok${index}`,
    }),
  ),
];

async function matchCount() {
  return (
    await payload.count({ collection: "player-matches", where: { player: { equals: playerId } } })
  ).totalDocs;
}

describe("syncPlayer", () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config });

    const player = await payload.create({
      collection: "players",
      data: {
        nickname: "int-test-player",
        steamId64: "76561198000000000",
        faceitNickname: "int-test",
        _status: "draft",
      },
      draft: true,
    });
    playerId = String(player.id);

    const user = await payload.create({
      collection: "users",
      data: { email: `int-sync-${Date.now()}@example.com`, password: "test-password-123" },
    });
    userId = String(user.id);
  });

  afterAll(async () => {
    await payload.delete({ collection: "player-matches", where: { player: { equals: playerId } } });
    await payload.delete({ collection: "players", id: playerId });
    await payload.delete({ collection: "users", id: userId });
  });

  it("scores the matches, sets the verdict and exhibits when all providers are ok", async () => {
    const summary = await syncPlayer(
      payload,
      playerId,
      providersWith({ status: "ok", data: leetifyMatches() }, { status: "not-found" }),
    );

    expect(summary.sources.leetify.status).toBe("ok");
    expect(summary.sources.faceit.status).toBe("not-found");
    expect(summary.exhibitCount).toBe(4);
    expect(["wall-material", "hall-of-shame"]).toContain(summary.verdict);

    const player = await payload.findByID({ collection: "players", id: playerId, draft: true });

    expect(player.verdict).toBe(summary.verdict);
    expect(player.stats?.matchesAnalysed).toBe(10);
  });

  it("is idempotent: running twice creates no duplicates", async () => {
    const before = await matchCount();

    await syncPlayer(
      payload,
      playerId,
      providersWith({ status: "ok", data: leetifyMatches() }, { status: "not-found" }),
    );

    expect(await matchCount()).toBe(before);
  });

  it("counts a game seen on two providers once", async () => {
    const bad = leetifyMatches()[0]!;
    const duplicate = { ...bad, provider: "faceit" as const, externalId: "f-dup", eloDelta: -33 };

    await syncPlayer(
      payload,
      playerId,
      providersWith({ status: "ok", data: leetifyMatches() }, { status: "ok", data: [duplicate] }),
    );

    const merged = await payload.find({
      collection: "player-matches",
      where: { and: [{ player: { equals: playerId } }, { mergedInto: { exists: true } }] },
    });
    const exhibits = await payload.count({
      collection: "player-matches",
      where: { and: [{ player: { equals: playerId } }, { isExhibit: { equals: true } }] },
    });

    expect(merged.totalDocs).toBe(1);
    expect(exhibits.totalDocs).toBe(4);
  });

  it("reports a private provider and keeps the data of the others", async () => {
    const summary = await syncPlayer(
      payload,
      playerId,
      providersWith({ status: "private" }, { status: "rate-limited" }),
    );
    const player = await payload.findByID({ collection: "players", id: playerId, draft: true });

    expect(summary.sources.leetify.status).toBe("private");
    expect(summary.sources.faceit.status).toBe("rate-limited");
    expect(player.sources?.leetify?.status).toBe("private");
    // Matches stored earlier are still analysed.
    expect(player.stats?.matchesAnalysed).toBe(10);
  });

  it("survives a provider that throws", async () => {
    const broken: MatchProvider = {
      fetchProfile: async () => {
        throw new Error("boom");
      },
      fetchRecentMatches: async () => {
        throw new Error("boom");
      },
    };
    const summary = await syncPlayer(payload, playerId, {
      steam: broken,
      leetify: broken,
      faceit: broken,
    });

    expect(summary.sources.steam.status).toBe("error");
    expect(summary.sources.leetify.lastError).toBe("boom");
  });

  it("does not let an editor set computed fields through the API", async () => {
    const user = await payload.findByID({ collection: "users", id: userId });
    const before = await payload.findByID({ collection: "players", id: playerId, draft: true });

    await payload.update({
      collection: "players",
      id: playerId,
      draft: true,
      overrideAccess: false,
      user: { ...user, collection: "users" },
      data: { verdict: "innocent", shameIndex: 0 },
    });

    const after = await payload.findByID({ collection: "players", id: playerId, draft: true });

    expect(after.verdict).toBe(before.verdict);
    expect(after.shameIndex).toBe(before.shameIndex);
  });

  it("validates the Steam ID", async () => {
    await expect(
      payload.create({ collection: "players", data: { nickname: "bad-id", steamId64: "123" } }),
    ).rejects.toThrow();
  });
});
