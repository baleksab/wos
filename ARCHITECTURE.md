# Architecture

## Commands

Run `nvm use` first (Node version is pinned in `.nvmrc`). pnpm only.

| Command                                           | What it does                                                                  |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`                                        | Next.js dev server on `http://localhost:3000` (admin on `/admin`)             |
| `pnpm build` / `pnpm start`                       | Production build and server                                                   |
| `docker compose up -d`                            | MongoDB on port `27018` (see `docker-compose.yml`)                            |
| `pnpm seed`                                       | Seeds the editor content and the player, then syncs from the real providers   |
| `pnpm test:int`                                   | Vitest: unit tests (`tests/unit`) and Payload integration tests (`tests/int`) |
| `pnpm test:e2e`                                   | Playwright, needs `pnpm seed` to have run                                     |
| `pnpm generate:types`                             | Regenerates `src/payload-types.ts`                                            |
| `pnpm generate:importmap`                         | Regenerates the admin import map (after adding an admin component)            |
| `pnpm lint` / `pnpm format` / `pnpm format:check` | oxlint and oxfmt                                                              |

## Folder structure

```
messages/                      next-intl microcopy (en.json, sr-Latn.json), typed through src/global.d.ts
src/
  app/(frontend)/[locale]/     Public site: home, players (the wall), players/[slug] (the case file)
  app/(frontend)/api/draft/    Turns on draft mode for the admin live preview
  app/(payload)/               Payload admin and API
  app/sitemap.ts, robots.ts    Sitemap with every published player, robots
  collections/                 Users, Media, Players, PlayerMatches, ShameBadges, ShameQuips
  globals/                     Site, HomePage, WallPage, all built with createPageGlobal
  components/retroui/          RetroUI components (neobrutalist, Base UI + Tailwind)
  components/case/             Verdict stamp, player card, exhibit card, sparkline, JSON-LD
  components/site/             Header, footer, locale switcher, live preview refresh
  components/admin/            Admin-only components (the Re-analyse button)
  i18n/                        next-intl routing and config
  lib/cms.ts                   Getters that read content from Payload (local API)
  lib/env.ts                   The only place environment variables are read and validated (zod)
  lib/providers/               Steam, Leetify and FACEIT behind one MatchProvider interface
  lib/shame/                   The Shame Engine: pure functions, no I/O
  lib/sync/                     syncPlayer, the Payload jobs and the Re-analyse endpoint
  seed/                        `pnpm seed`
tests/unit, tests/int, tests/e2e
```

## Content model

All site content is edited in the admin and read with the Payload local API (`src/lib/cms.ts`). Editors change content only, never the layout.

- **Globals** (`createPageGlobal`: drafts with autosave, live preview, revalidation): `site` (name, tagline, footer note), `home-page`, `wall-page` (headings, verdict names and descriptions, empty and private-profile texts). Every global also has an SEO group.
- **`players`**: editor fields (`nickname`, generated `slug`, `avatar`, `steamId64`, `leetifyEnabled`, `leetifyProfile`, `faceitNickname`, localized `bio`, `featured`, drafts). The computed fields (`verdict`, `shameIndex`, `badges`, `stats`, `steam`, `sources`) are read-only in the admin and have field access that blocks writes from the API. Only the sync writes them. Anonymous users read published players only.
- **`player-matches`**: one document per player, provider and match (unique together). Raw metrics, the `shameScore`, the `signals` that explain it and `isExhibit`. `mergedInto` marks a game that was already counted from another provider. Not editable.
- **`shame-badges`**: the localized texts and emoji or icon of a badge rule. The rule (thresholds) lives in code, a rule without an entry is skipped and logged.
- **`shame-quips`**: localized one-liners by trigger (`verdict:<verdict>` or `exhibit:<signal>`). A page picks one deterministically from a hash of the player and the trigger.

Locales are `en` (default, no URL prefix) and `sr-Latn`. Payload localization uses the same codes, the admin UI supports `en` and `rs-latin`.

## Shame Engine (`src/lib/shame/`)

Pure functions. All numbers live in `config.ts`.

- `scoreMatch(match, context)` returns a 0-100 score and the signals behind it. A match with fewer than 8 rounds scores 0. Signals without data cannot fire, so the score is boosted by 1 / sqrt(coverage), where coverage is the share of signal weight that could be measured (full data means no boost, the boost is capped at about 2x). Without it, a disaster from a provider with sparse data would never reach the exhibit threshold.
- `scoreMatches(matches)` scores the latest 30 matches against the player's own baseline (median ADR and Leetify rating) and adds the streak bonus.
- `mergeMatches(matches)` counts a game seen on two providers once (same map and score, end times within 45 minutes).
- `evaluateBadges(matches)` returns the badge keys.
- `judgePlayer(matches)` returns the verdict, shame index (average of the top 5 exhibits), the exhibits and the trend (last 10 matches versus the 10 before).

Verdicts: `innocent`, `probation` (1-2 exhibits or a trend above 5), `wall-material` (3+ exhibits or one above 85), `hall-of-shame` (5 exhibits averaging above 80). A player with no analysed match has no verdict at all.

## Providers (`src/lib/providers/`)

`MatchProvider` has `fetchProfile` and `fetchRecentMatches`. Results are a discriminated union (`ok`, `not-found`, `private`, `rate-limited`, `error`), providers never throw for expected cases. `http.ts` adds timeouts, a retry with backoff for 429 and 5xx, and a concurrency limit. Responses are validated with zod and normalised into `NormalizedMatch`.

- **Steam** (`STEAM_API_KEY`): avatar, display name, profile visibility, VAC and game bans. Steam has no public CS2 match history, so it is not a match source.
- **Leetify** (`LEETIFY_API_KEY`, optional): `/v3/profile` and `/v3/profile/matches`. Works without a key with stricter rate limits. Team damage is estimated from HE grenades, because only that is exposed.
- **Leetify web fallback** (`leetifyWeb.ts`): used only when the official API answers `not-found` for a profile the website still shows. It reads the public, unauthenticated endpoints the profile page itself uses (`/api/profile/<id>/match-history` and `sidebar-games`). They are not documented and can change without notice. The public history is reduced: kills, deaths, Leetify rating, map, result, round score and the FACEIT level, but no ADR, no match id and no real date. Those matches are stored with `dateKnown: false`: `playedAt` only keeps their order (one minute apart, anchored to the latest match date), the case file hides their date, and the ids are a stable hash of the match line. When such a match has the same map and score as one from another provider, it is merged with it.
- **FACEIT** (`FACEIT_API_KEY`, required for FACEIT): player lookup, match history and per-match stats. The Data API v4 does not expose the ELO change of a match, so `eloDelta` stays empty for FACEIT.

## Sync (`src/lib/sync/`)

`syncPlayer(payload, playerId)` fetches the providers in parallel (`Promise.allSettled`), upserts the raw matches, merges duplicates, scores the window, runs the engine and writes the computed fields (to the document and to the latest version, so the admin shows them). A failing provider never blocks the others, its status is stored in `sources`.

It runs from:

- the `sync-player` job, queued by the `afterChange` hook of `players` when a profile field or the status changes (never blocking the save),
- the `sync-all-players` scheduled job (every 3 hours, queues one `sync-player` per published player, staggered by 2 minutes),
- the **Re-analyse** button in the player sidebar (`POST /api/players/:id/reanalyse`, logged-in editors only).

Jobs are executed by `jobs.autoRun` (every minute) inside the Next.js process, which does not suit serverless hosting. There, run the queue from an external cron instead.

## Frontend

Pages are rendered per request (`dynamic = "force-dynamic"`) because they read live data. Each page has `generateMetadata` (title, description, canonical, hreflang alternates, Open Graph), the case file also has JSON-LD (`ProfilePage`) and a generated Open Graph image. Draft mode (admin live preview) is enabled through `/api/draft` with `PREVIEW_SECRET`.

Visual direction: a police case file. Manila paper, black ink, caution yellow, stamp red. Tokens (colors, fonts, shadows, animation) are in `src/app/(frontend)/[locale]/globals.css` under `@theme`. Components come from RetroUI (copied into `src/components/retroui/`). Fonts (Anton, Space Grotesk, Space Mono) are self-hosted by `next/font`. The verdict stamp animation respects `prefers-reduced-motion`.

## Environment variables

See `.env.example`: `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`, `STEAM_API_KEY`, `LEETIFY_API_KEY`, `FACEIT_API_KEY`, `PREVIEW_SECRET`.
