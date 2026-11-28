import type { TaskConfig } from "payload";

import { syncPlayer } from "./syncPlayer";

/** Minutes between two players in the scheduled run, so the provider rate limits are respected. */
const STAGGER_MINUTES = 2;

export const syncPlayerTask: TaskConfig<"sync-player"> = {
  slug: "sync-player",
  inputSchema: [{ name: "playerId", type: "text", required: true }],
  retries: 2,
  handler: async ({ input, req }) => {
    await syncPlayer(req.payload, input.playerId);

    return { output: {} };
  },
};

/** Queues one `sync-player` job per published player, staggered. Runs every three hours. */
export const syncAllPlayersTask: TaskConfig<"sync-all-players"> = {
  slug: "sync-all-players",
  schedule: [{ cron: "0 0 */3 * * *", queue: "default" }],
  handler: async ({ req }) => {
    const players = await req.payload.find({
      collection: "players",
      where: { _status: { equals: "published" } },
      pagination: false,
      depth: 0,
    });

    for (const [index, player] of players.docs.entries()) {
      await req.payload.jobs.queue({
        task: "sync-player",
        input: { playerId: String(player.id) },
        waitUntil: new Date(Date.now() + index * STAGGER_MINUTES * 60_000),
      });
    }

    return { output: {} };
  },
};
