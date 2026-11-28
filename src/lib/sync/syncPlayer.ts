import type { Payload } from "payload";

import { providers as defaultProviders } from "../providers";
import type {
  MatchProvider,
  PlayerRef,
  ProviderProfile,
  ProviderResult,
  ProviderStatus,
} from "../providers/types";
import { revalidateSite } from "../revalidate";
import {
  ANALYSIS_WINDOW,
  evaluateBadges,
  judgePlayer,
  mergeMatches,
  scoreMatches,
  type NormalizedMatch,
  type Provider,
  type ScoredMatch,
} from "../shame";
import { docToMatch, matchToData } from "./matchDocs";

export interface SyncProviders {
  steam: MatchProvider;
  leetify: MatchProvider;
  faceit: MatchProvider;
}

export interface SyncSummary {
  playerId: string;
  verdict: string;
  shameIndex: number;
  matchesAnalysed: number;
  exhibitCount: number;
  sources: Record<Provider, { status: ProviderStatus; lastError?: string }>;
}

function describe<T>(result: PromiseSettledResult<ProviderResult<T>>): {
  status: ProviderStatus;
  lastError?: string;
  data?: T;
} {
  if (result.status === "rejected") {
    return {
      status: "error",
      lastError: result.reason instanceof Error ? result.reason.message : "Unexpected failure",
    };
  }

  const value = result.value;

  if (value.status === "ok") {
    return { status: "ok", data: value.data };
  }

  return { status: value.status, lastError: value.status === "error" ? value.message : undefined };
}

/**
 * Fetches the three providers in parallel, upserts the raw matches, rescoring the analysed window,
 * runs the engine and writes the computed fields on the player. A failing provider never blocks the others.
 */
export async function syncPlayer(
  payload: Payload,
  playerId: string,
  providers: SyncProviders = defaultProviders,
): Promise<SyncSummary> {
  const player = await payload.findByID({
    collection: "players",
    id: playerId,
    depth: 0,
    draft: false,
    overrideAccess: true,
  });

  const ref: PlayerRef = {
    steamId64: player.steamId64.trim(),
    leetifyEnabled: player.leetifyEnabled !== false,
    leetifyId: player.leetifyProfile?.trim() || player.steamId64.trim(),
    faceitNickname: player.faceitNickname?.trim() || null,
  };

  const [steam, leetify, faceit] = await Promise.allSettled([
    providers.steam.fetchProfile(ref),
    ref.leetifyEnabled
      ? providers.leetify.fetchRecentMatches(ref, ANALYSIS_WINDOW)
      : Promise.resolve<ProviderResult<NormalizedMatch[]>>({ status: "not-found" }),
    ref.faceitNickname
      ? providers.faceit.fetchRecentMatches(ref, ANALYSIS_WINDOW)
      : Promise.resolve<ProviderResult<NormalizedMatch[]>>({ status: "not-found" }),
  ]);

  const steamResult = describe<ProviderProfile>(steam);
  const leetifyResult = describe<NormalizedMatch[]>(leetify);
  const faceitResult = describe<NormalizedMatch[]>(faceit);

  const existing = await payload.find({
    collection: "player-matches",
    where: { player: { equals: playerId } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  const idByKey = new Map(
    existing.docs.map((doc) => [`${doc.provider}:${doc.externalId}`, doc.id]),
  );

  // Raw upsert. Running the sync twice never creates duplicates.
  for (const match of [...(leetifyResult.data ?? []), ...(faceitResult.data ?? [])]) {
    const id = idByKey.get(`${match.provider}:${match.externalId}`);
    const data = { ...matchToData(match), player: playerId, mergedInto: null };

    if (id) {
      await payload.update({ collection: "player-matches", id, data, overrideAccess: true });
    } else {
      const created = await payload.create({
        collection: "player-matches",
        data,
        overrideAccess: true,
      });
      idByKey.set(`${match.provider}:${match.externalId}`, created.id);
    }
  }

  const stored = await payload.find({
    collection: "player-matches",
    where: { player: { equals: playerId } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });

  const docByKey = new Map(stored.docs.map((doc) => [`${doc.provider}:${doc.externalId}`, doc]));
  const merged = mergeMatches(stored.docs.map((doc) => docToMatch(doc as never)));
  const scored = scoreMatches(merged.map((entry) => entry.match));
  const scoredByKey = new Map(
    scored.map((match) => [`${match.provider}:${match.externalId}`, match]),
  );

  const inWindow = new Set<string>();

  for (const entry of merged) {
    const primaryKey = `${entry.match.provider}:${entry.match.externalId}`;
    const result = scoredByKey.get(primaryKey);
    const primary = docByKey.get(primaryKey);

    if (!result || !primary) {
      continue;
    }

    inWindow.add(primaryKey);

    await payload.update({
      collection: "player-matches",
      id: primary.id,
      overrideAccess: true,
      data: {
        ...matchToData(result),
        shameScore: result.shameScore,
        signals: result.signals,
        isExhibit: result.isExhibit,
        mergedInto: null,
      },
    });

    for (const source of entry.sources.slice(1)) {
      const duplicate = docByKey.get(`${source.provider}:${source.externalId}`);

      if (duplicate) {
        inWindow.add(`${source.provider}:${source.externalId}`);
        await payload.update({
          collection: "player-matches",
          id: duplicate.id,
          overrideAccess: true,
          data: { shameScore: 0, signals: [], isExhibit: false, mergedInto: primary.id },
        });
      }
    }
  }

  // Matches that fell out of the analysis window can no longer be exhibits.
  for (const doc of stored.docs) {
    if (doc.isExhibit && !inWindow.has(`${doc.provider}:${doc.externalId}`)) {
      await payload.update({
        collection: "player-matches",
        id: doc.id,
        overrideAccess: true,
        data: { isExhibit: false },
      });
    }
  }

  const judgement = judgePlayer(scored);
  const badgeKeys = evaluateBadges(scored);
  const badgeDocs = await payload.find({
    collection: "shame-badges",
    where: { key: { in: badgeKeys } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  const knownKeys = new Set(badgeDocs.docs.map((doc) => doc.key));

  for (const key of badgeKeys) {
    if (!knownKeys.has(key)) {
      payload.logger.warn(`Badge "${key}" has no CMS entry, skipped for player ${playerId}`);
    }
  }

  const sources = {
    steam: { status: steamResult.status, lastError: steamResult.lastError },
    leetify: { status: leetifyResult.status, lastError: leetifyResult.lastError },
    faceit: { status: faceitResult.status, lastError: faceitResult.lastError },
  };

  const computed = {
    // No analysed match means no evidence either way, so no verdict (and not "innocent").
    verdict: judgement.matchesAnalysed === 0 ? null : judgement.verdict,
    shameIndex: judgement.matchesAnalysed === 0 ? null : judgement.shameIndex,
    badges: badgeDocs.docs.map((doc) => doc.id),
    stats: {
      matchesAnalysed: judgement.matchesAnalysed,
      exhibitCount: judgement.exhibitCount,
      worstScore: judgement.worstScore,
      trend: judgement.trend,
      lastSyncedAt: new Date().toISOString(),
    },
    steam: steamResult.data
      ? {
          displayName: steamResult.data.displayName,
          avatarUrl: steamResult.data.avatarUrl,
          profileUrl: steamResult.data.profileUrl,
          vacBanned: steamResult.data.vacBanned ?? false,
          gameBanned: steamResult.data.gameBanned ?? false,
        }
      : player.steam,
    sources,
  };

  // Written straight to the database: computed data creates no version and triggers no hooks.
  await payload.db.updateOne({
    collection: "players",
    id: playerId,
    returning: false,
    data: computed,
  });

  // The admin and the preview read the latest version, so it gets the computed data too.
  const latest = await payload.findVersions({
    collection: "players",
    where: { parent: { equals: playerId } },
    sort: "-updatedAt",
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  const version = latest.docs[0];

  if (version) {
    await payload.db.updateVersion({
      collection: "players",
      id: version.id,
      returning: false,
      versionData: { ...version, version: { ...version.version, ...computed } } as never,
    });
  }

  revalidateSite();

  return {
    playerId,
    verdict: judgement.matchesAnalysed === 0 ? "none" : judgement.verdict,
    shameIndex: judgement.shameIndex,
    matchesAnalysed: judgement.matchesAnalysed,
    exhibitCount: judgement.exhibitCount,
    sources,
  };
}

export type { ScoredMatch };
