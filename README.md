# Wall of Shame

A site where we hang the worst CS2 matches of our friends on a wall. An editor adds a player with the Steam, Leetify and FACEIT profiles. The app pulls the recent matches, scores each one with a **Shame Score**, and decides whether the player earns a spot on the wall. Every player has a public case file with the worst matches as exhibits, badges and a verdict.

Built with Next.js, Payload CMS (MongoDB), Tailwind CSS v4, next-intl (English and Serbian Latin) and RetroUI. Folder structure and internals are in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Quick start

```bash
nvm use
pnpm install
cp .env.example .env        # then fill in the keys, see below
docker compose up -d        # MongoDB on port 27018
pnpm dev                    # http://localhost:3000
```

Open `http://localhost:3000/admin` and create the first admin user. Then, in another terminal:

```bash
pnpm seed
```

The seed fills the editor content (site, home and wall texts, badges, quips) in both languages and creates the player, then syncs it from the providers. No match is ever invented: without API keys or with a private profile the player simply shows no evidence yet.

## Environment variables

| Variable               | Needed for                                                          |
| ---------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`         | MongoDB connection                                                  |
| `PAYLOAD_SECRET`       | Payload secret                                                      |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap, Open Graph                                 |
| `STEAM_API_KEY`        | Steam avatar, profile visibility and bans                           |
| `LEETIFY_API_KEY`      | Optional. Leetify works without a key with stricter rate limits     |
| `FACEIT_API_KEY`       | FACEIT matches (free key from developers.faceit.com)                |
| `PREVIEW_SECRET`       | Admin live preview (draft mode). Without it the preview is disabled |

## How the verdict works

Every match gets a Shame Score from 0 to 100 from weighted signals (low impact, negative K/D, last in the team, friendly fire, flashing teammates, throwing a lead, ELO loss, and more). The weights and thresholds are in `src/lib/shame/config.ts`. Matches scoring 55 or more are exhibits. From the exhibits we rule:

| Verdict         | Rule                                  |
| --------------- | ------------------------------------- |
| `innocent`      | No exhibits                           |
| `probation`     | 1-2 exhibits, or a rising shame trend |
| `wall-material` | 3+ exhibits, or one exhibit above 85  |
| `hall-of-shame` | 5 exhibits with an average above 80   |

Players are re-analysed every few hours, after a profile change, and on demand with the **Re-analyse** button in the admin.

## Tests

```bash
pnpm test:int   # unit tests for the engine and the provider normalisers, integration tests for the sync (needs MongoDB)
pnpm test:e2e   # Playwright, needs `pnpm seed` first
```

## Docker

`docker compose up -d` starts MongoDB only. The app runs with `pnpm dev` or `pnpm build && pnpm start`.
