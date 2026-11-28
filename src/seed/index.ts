import { getPayload } from "payload";

import config from "@payload-config";

import { syncPlayer } from "@/lib/sync/syncPlayer";

import { badges, globals, paragraph, player, quips } from "./content";

const LOCALES = ["en", "sr-Latn"] as const;

/**
 * Seeds the editor content (globals, badges, quips) and the real player, then syncs the player from
 * the providers. No match is invented: with no keys or no public profile the player simply has no data.
 */
async function seed() {
  const payload = await getPayload({ config });

  let stepIds: string[] = [];

  for (const locale of LOCALES) {
    // Localized fields inside an array: the second locale must reuse the row ids of the first one.
    const steps = (globals[locale].home.steps as Record<string, unknown>[]).map((step, index) =>
      stepIds[index] ? { ...step, id: stepIds[index] } : step,
    );

    await payload.updateGlobal({
      slug: "site",
      locale,
      data: { ...globals[locale].site, _status: "published" } as never,
    });
    await payload.updateGlobal({
      slug: "home-page",
      locale,
      data: { ...globals[locale].home, steps, _status: "published" } as never,
    });

    if (stepIds.length === 0) {
      const home = await payload.findGlobal({ slug: "home-page", locale, depth: 0 });
      stepIds = (home.steps ?? []).map((step) => step.id!);
    }
    await payload.updateGlobal({
      slug: "wall-page",
      locale,
      data: { ...globals[locale].wall, _status: "published" } as never,
    });
  }

  for (const [key, badge] of Object.entries(badges)) {
    const existing = await payload.find({
      collection: "shame-badges",
      where: { key: { equals: key } },
      limit: 1,
      depth: 0,
    });
    let id = existing.docs[0]?.id;

    for (const locale of LOCALES) {
      const [name, description, roast] = badge[locale];
      const data = {
        key: key as keyof typeof badges,
        name,
        description,
        roast,
        emoji: badge.emoji,
      };

      if (id) {
        await payload.update({ collection: "shame-badges", id, locale, data });
      } else {
        id = (await payload.create({ collection: "shame-badges", locale, data })).id;
      }
    }
  }

  const existingQuips = await payload.find({
    collection: "shame-quips",
    pagination: false,
    depth: 0,
  });

  if (existingQuips.totalDocs === 0) {
    for (const quip of quips) {
      const created = await payload.create({
        collection: "shame-quips",
        locale: "en",
        data: { trigger: quip.trigger as never, text: quip.en },
      });
      await payload.update({
        collection: "shame-quips",
        id: created.id,
        locale: "sr-Latn",
        data: { text: quip["sr-Latn"] },
      });
    }
  }

  const found = await payload.find({
    collection: "players",
    where: { steamId64: { equals: player.steamId64 } },
    limit: 1,
    depth: 0,
    draft: true,
  });
  let playerId = found.docs[0]?.id;

  for (const locale of LOCALES) {
    const data = {
      nickname: player.nickname,
      steamId64: player.steamId64,
      faceitNickname: player.faceitNickname,
      leetifyEnabled: true,
      featured: true,
      bio: paragraph(player.bio[locale]) as never,
      _status: "published" as const,
    };

    if (playerId) {
      await payload.update({ collection: "players", id: playerId, locale, data });
    } else {
      playerId = (await payload.create({ collection: "players", locale, data })).id;
    }
  }

  const summary = await syncPlayer(payload, playerId!);

  payload.logger.info(`Seeded. Player "${player.nickname}": ${JSON.stringify(summary, null, 2)}`);
  process.exit(0);
}

await seed();
