# 001: Player entity and the Shame Engine

## Goal

Add a `Player` entity to the wall of shame. An editor adds a player and links their Steam, Leetify and FACEIT profiles. The app then pulls their recent CS2 matches, scores every match with a **Shame Score**, and decides whether the player earns a spot on the wall. Each player gets a public "case file" page with their most shameful matches ("exhibits"), badges and a verdict.

The fun part is the analysis, so the plan is built around it. The numbers come from the APIs, the jokes come from the CMS.

## Non-goals

- No user accounts or voting in this plan (possible follow-up).
- No demo parsing. Only data that the public APIs already expose.
- No live in-match tracking. Data is synced on a schedule and on demand.

## Concept

| Term            | Meaning                                                                    |
| --------------- | -------------------------------------------------------------------------- |
| **Exhibit**     | One match that scored high enough on the Shame Score to be shown publicly  |
| **Shame Score** | 0-100 per match, higher means more embarrassing                            |
| **Verdict**     | Overall ruling for a player, computed from their exhibits                  |
| **Badge**       | A named "crime" a player was caught committing (for example "The Tourist") |

### Verdicts

| Verdict         | Rule (tunable constants in one file)                          |
| --------------- | ------------------------------------------------------------- |
| `innocent`      | No exhibit above the exhibit threshold in the analysed window |
| `probation`     | 1-2 exhibits, or the shame trend is rising                    |
| `wall-material` | 3+ exhibits, or one exhibit above 85                          |
| `hall-of-shame` | Average of the top 5 exhibits above 80 (the legends)          |

A player on `innocent` can still be listed, but is shown as "acquitted" and not on the wall itself. That makes adding a friend who plays well a joke too.

## Data model (Payload)

### `players` collection (editor content)

- `nickname` (text, required)
- `slug` (unique, generated from the nickname)
- `avatar` (upload to `media`, optional override; falls back to the Steam avatar)
- `steamId64` (text, required, validated as 17 digits)
- `leetifyProfile` (text, optional; the Steam ID is used, so this is a toggle plus an optional override)
- `faceitNickname` (text, optional)
- `bio` (richText, localized): the "charge sheet" intro written by the editor
- `featured` (checkbox)
- `_status` drafts via Payload versions

Editors can only change content. Computed data is stored in separate read-only fields (below) so an editor can never fake a verdict.

### Computed fields on `players` (read-only in admin, written by the sync job)

- `verdict` (select: the four values above)
- `shameIndex` (number, 0-100, the average of the top 5 exhibits)
- `badges` (relationship, hasMany, to `shame-badges`)
- `stats` (group): `matchesAnalysed`, `exhibitCount`, `worstScore`, `lastSyncedAt`, `trend` (number, last 10 vs previous 10)
- `sources` (group): per-provider `status` (`ok`, `not-found`, `private`, `rate-limited`, `error`) and `lastError`, so the admin can see why a profile is empty

### `player-matches` collection (synced, read-only in admin)

One document per player per match.

- `player` (relationship), `provider` (`faceit` | `leetify` | `steam`), `externalId` (unique together with `player` and `provider`)
- `playedAt`, `map`, `result` (`win` | `loss` | `draw`), `score` (own rounds / enemy rounds)
- Raw metrics: `kills`, `deaths`, `assists`, `adr`, `headshotPct`, `kast`, `leetifyRating`, `utilityDamage`, `teamDamage`, `teammatesFlashed`, `enemiesFlashed`, `eloDelta`, `rank`, `teamRank` (position inside the team by rating, 1-5)
- `shameScore` (number), `signals` (array of `{ key, value, weight }`): the explanation of how the score was reached
- `isExhibit` (checkbox, indexed)

Raw data is kept so the formula can be tuned and every match recomputed without calling the APIs again.

### `shame-badges` collection (editor content, localized)

- `key` (select from the rule keys defined in code, unique)
- `name`, `description`, `roast` (localized text), `icon` (upload to `media` with `alt`)

Rules (thresholds, formulas) live in code and are typed. Texts live in the CMS. A badge rule with no CMS entry is skipped and logged, so nothing hardcoded ever reaches the frontend.

### `shame-quips` collection (editor content, localized)

Short one-liners grouped by `trigger` (`verdict:innocent`, `verdict:wall-material`, `exhibit:zero-damage`, ...). The page picks one deterministically (hash of player id + trigger) so a page does not change on every reload and stays cacheable.

## Data sources

All provider calls live in `src/lib/providers/<name>.ts` behind one interface, so the analysis never knows where a number came from and each provider can be mocked in tests.

```ts
interface MatchProvider {
  fetchProfile(player: PlayerRef): Promise<ProviderResult<ProviderProfile>>;
  fetchRecentMatches(player: PlayerRef, limit: number): Promise<ProviderResult<NormalizedMatch[]>>;
}
```

- **Steam Web API** (`ISteamUser/GetPlayerSummaries`, vanity resolve): avatar, display name, profile visibility, VAC/game bans (`GetPlayerBans`). Steam does not expose CS2 match history publicly, so Steam is the identity and bans source, not a match source.
- **Leetify public API**: profile, ratings and recent matches per Steam ID. The main source for per-match impact metrics (Leetify rating, utility, positioning).
- **FACEIT Data API v4**: player lookup by nickname, CS2 stats, match history and per-match stats, ELO changes.

Before implementing, verify the current endpoints, auth and rate limits against each provider's official documentation, because these APIs change. Keys go into `.env` and `.env.example` (`STEAM_API_KEY`, `LEETIFY_API_KEY`, `FACEIT_API_KEY`) and are read in one validated config module.

Rules for every provider:

- `ProviderResult` is a discriminated union (`ok` | `not-found` | `private` | `rate-limited` | `error`). No throwing for expected cases.
- Timeouts, a small retry with backoff for 429/5xx, and a per-provider concurrency limit.
- Responses are validated at the boundary (zod or similar) and normalised into `NormalizedMatch`.
- Matches seen on both Leetify and FACEIT are merged by timestamp + map + score, so one game is not counted twice.

## The Shame Engine (`src/lib/shame/`)

Pure functions only, no I/O, so everything is unit tested.

1. `scoreMatch(match, context) => { score, signals }`
2. `evaluateBadges(matches) => BadgeKey[]`
3. `judgePlayer(matches) => { verdict, shameIndex, exhibits, trend }`

### Match signals

Each signal returns 0-1 and has a weight. The Shame Score is the weighted sum scaled to 0-100. A match is only an exhibit when the score is above the threshold **and** the minimum sample rules pass (for example, at least 8 rounds played, so a disconnect is not shame).

| Signal               | Fires when                                                                         |
| -------------------- | ---------------------------------------------------------------------------------- |
| `low-impact`         | Leetify rating or ADR is far below the player's own average and the lobby          |
| `negative-kd`        | K/D under a threshold, scaled so 0-15 hurts the most                               |
| `last-in-team`       | Worst rating in the team, especially on a lost game                                |
| `zero-damage-rounds` | A large share of rounds with no damage dealt                                       |
| `friendly-fire`      | Team damage above a threshold                                                      |
| `flash-traitor`      | More teammates flashed than enemies                                                |
| `throw`              | Lost a match after leading by a big margin (round score from the provider)         |
| `elo-bleed`          | Large ELO loss on FACEIT                                                           |
| `rank-gap`           | Performed far below what the rank would suggest (a Gold Nova acting like a Silver) |
| `bad-streak`         | Part of a streak of bad matches (small bonus)                                      |

Context signals are normalised against the lobby and the player's own baseline, so a high-ELO player is not shamed for a normal bad day and a low-ELO one is not shamed just for a low absolute number.

Weights and thresholds are constants in `src/lib/shame/config.ts` with a comment on each, nothing is scattered in the code.

### Badges (rules)

Examples, final list is decided during implementation:

- **The Tourist**: ADR under 35 across 3+ matches
- **Friendly Fire Enjoyer**: team damage in the top share of exhibits
- **Flash Grenade Terrorist**: teammates flashed over enemies flashed across matches
- **The Anchor**: worst in the team in most lost games
- **Choke Artist**: 2+ throws in the window
- **Elo Philanthropist**: net ELO donated over the window above a threshold
- **Bot Impersonator**: low K/D with very low headshot rate
- **Clean Record** (inverse): no exhibits, shown on acquitted players

### Verdict and "worthy of the wall"

`judgePlayer` returns the verdict from the table above plus the list of the five worst exhibits. The wall page shows only `probation`, `wall-material` and `hall-of-shame`, ordered by `shameIndex`.

## Sync

- `syncPlayer(playerId)` fetches the three providers in parallel (`Promise.allSettled`), upserts `player-matches`, recomputes scores for the analysed window (default: last 30 matches), runs the engine and writes the computed fields on the player.
- Triggered by:
  - a Payload job on a schedule (every few hours, staggered between players to respect rate limits),
  - an `afterChange` hook on `players` when a profile field changes (queued as a job, never blocking the save),
  - a "Re-analyse" button in the admin (custom field component, calls a protected endpoint).
- After a sync the pages for that player and the wall are revalidated with a cache tag.
- A failing provider never blocks the others. Its status is stored in `sources`.

## Frontend

Routes under `src/app/(frontend)/[locale]/`:

- `players/` : the wall. A grid of player cards ordered by `shameIndex`, with a verdict stamp, the top badge and the worst score. Filters by verdict.
- `players/[slug]/` : the **case file**:
  - header with avatar, nickname, verdict stamp and shame index (the single `h1`),
  - the charge sheet (`bio`),
  - badges with their roasts,
  - **Exhibit A, B, C**: the worst matches as "evidence cards" with map, date, result, key stats and the signals that caused the score ("why this is shameful"),
  - a shame trend sparkline (accessible: a text summary, not only the graphic),
  - links to the Steam, Leetify and FACEIT profiles (real `a` with `rel="noopener noreferrer"`).
- The "Hall of Shame" is the top of the wall, shown first.

Page rules from `CLAUDE.md` apply: server rendered, `generateMetadata` with a unique title and description, canonical and Open Graph (an OG image generated from the player's verdict and index), JSON-LD (`ProfilePage`), sitemap entries for every published player, empty `alt` for decorative icons, alt text from `media`, `prefers-reduced-motion` respected for the stamp animation, contrast checked on the stamp colours.

Interface microcopy that is not content (for example "Exhibit", "Shame index", "last synced") goes to `messages/en.json` and `messages/sr-Latn.json`. The verdict names and every joke come from Payload.

Visual direction (tokens in `globals.css` `@theme`): a police-lineup / court-record look. Verdict stamps rotated slightly, evidence tags, a heavy condensed display font (self-hosted). Colours come from tokens only.

## Implementation steps

1. Add `ARCHITECTURE.md` section for the new collections, `src/lib/providers/`, `src/lib/shame/` and the sync flow (the file referenced by `CLAUDE.md` does not exist yet, create it with the real folder structure and commands).
2. Collections: `players`, `player-matches`, `shame-badges`, `shame-quips` with bilingual admin labels (en and Serbian Latin), access rules (public read of published players only, matches and computed fields are not editable), drafts and revalidation hooks.
3. Env config module and `.env.example` keys.
4. Provider interface and the three providers with response validation and fixtures captured from real responses.
5. Shame Engine with `config.ts`, `scoreMatch`, `evaluateBadges`, `judgePlayer`.
6. `syncPlayer`, the scheduled job, the `afterChange` hook and the admin "Re-analyse" button.
7. Seed script (`pnpm seed:players`) with a few fictional players and fixture matches so the wall is visible without API keys.
8. Frontend: wall page, case file page, components, metadata, JSON-LD, sitemap, OG image.
9. Translations in both locales, then `pnpm generate:types` and `pnpm generate:importmap`.
10. Update `CLAUDE.md`, `ARCHITECTURE.md` and `README.md` (new env vars, commands, seed, how the verdict works).

## Testing

- **Unit (vitest)**: every signal, `scoreMatch` edge cases (disconnects, short matches, missing metrics), badge rules, verdict boundaries (exactly on a threshold), dedup of matches seen on two providers. Provider normalisers run against stored fixtures.
- **Integration (vitest + Payload local API)**: `syncPlayer` with mocked providers (all ok, one private, one rate limited, all failing), idempotency (running twice creates no duplicates), computed fields cannot be set from the API by an editor.
- **E2E (Playwright)**: wall page and case file render from seeded data in both locales, the verdict stamp has accessible text, keyboard navigation through the cards, no console errors.
- Accessibility check on both pages and `pnpm format:check` and `pnpm lint` clean.

## Risks and open questions

- **API access**: Leetify and FACEIT need keys, and the limits may restrict how many players can be synced. Mitigation: a staggered queue and a stored `lastSyncedAt`.
- **Private profiles**: Steam or Leetify data can be private. The case file must say so in a friendly way and not show an empty page.
- **Fairness and tone**: the roasts target gameplay only, never the person. Editors write the quips, and a player can be hidden with the draft status. Consider a consent note on the page.
- **Formula tuning**: the first weights are guesses. The stored raw data and `signals` allow retuning without refetching. A small dev-only page that shows the score breakdown per match would help (optional).
- **Open question**: should a player be able to "appeal" (an editor-toggled `appealed` flag that shows a "case under review" stamp)? Cheap to add, fun for the site, left out of the first version unless wanted.
