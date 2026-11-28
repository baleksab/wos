# CLAUDE.md

Instructions for working on this project.

## Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4 (always use Tailwind for styling: utility classes in markup, tokens in `globals.css`, no custom CSS files or inline styles)
- `next-intl` for strictly typed translations (English `en` is the main language without a URL prefix, Serbian `sr-Latn` lives under `/sr-Latn`)

- RetroUI for components (neobrutalist, Base UI + Tailwind, copied into `src/components/retroui/`, so they are edited like our own code). Component classes use the tokens from `globals.css`.
- Payload CMS with MongoDB: all site content (texts, images, alt texts, SEO data, business data) is edited in the admin panel and read straight from Payload with the local API (`getPayload`, through the getters in `src/lib/cms.ts`). Editors can change content only, not the layout and not the list of pages.
- Always the latest stable Payload together with the latest stable Next.js version it supports.
- Node.js version is pinned in `.nvmrc` (`v24.22.3`). Run `nvm use` before anything else.
- pnpm as the package manager (never use npm or yarn)
- oxlint for linting and oxfmt for formatting (not ESLint or Prettier)

Concrete commands, folder structure and versions are described in `ARCHITECTURE.md`.

## Language

- Every `.md` file is written in English, including this one, `ARCHITECTURE.md`, `README.md` and the plans.
- All code is written in English: identifiers, comments, strings in config, commit messages and PR descriptions.
- The exception is the admin panel: the labels and descriptions of the Payload fields are provided in both English and Serbian (Latin), because the editors are Serbian speakers. Field names (`name`) stay in English.

## User-facing text

- No hardcoded user-facing strings in the frontend. Site content (everything an editor may want to change) lives in Payload globals. Only interface microcopy that is not content (skip link, `aria-label`s, the "last updated" label) lives in `messages/<locale>.json` and is read through `next-intl` (routing and config in `src/i18n/`, `src/proxy.ts` handles locale detection, types come from `messages/en.json` through `src/global.d.ts`, so unknown keys fail `tsc`). Every key must exist in both `en.json` and `sr-Latn.json`. Frontend routes live under `src/app/(frontend)/[locale]/`.
- The Payload admin supports `en` (fallback) and the built-in `rs-latin` translations (`i18n` in `src/payload.config.ts`).
- Content for a new page or section is added as a Payload global with fixed fields, never as a free-form block that lets editors change the layout. Every new global uses `createPageGlobal` (`src/globals/createPageGlobal.ts`) so it gets drafts, the live preview and revalidation.
- Every new image gets its `alt` from the media document, never from a hardcoded string.
- Data computed by the sync (verdict, shame index, badges, stats, match scores) is read-only for editors and is only written by `syncPlayer`. Match data is never invented or hardcoded: it comes from the real providers.

## Web quality requirements (strict)

Every page and component must be SEO-friendly, accessible and compliant with web standards. This is a hard requirement, not a nice-to-have:

- Semantic HTML first: correct landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, a logical heading order, real `a` for navigation and real `button` for actions.
- Accessibility (WCAG 2.2 AA): full keyboard operability, visible focus styles, a skip link, ARIA only where native semantics are not enough (`aria-current`, `aria-expanded`, `aria-controls`, labels), meaningful `alt` text (empty `alt` for decorative images), sufficient color contrast, tap targets of at least 44px on touch layouts, and `prefers-reduced-motion` respected.
- SEO: unique `title` and `description` per page through `generateMetadata`, canonical URLs, Open Graph metadata, `<html lang>`, crawlable links (no click handlers instead of links), `sitemap.xml` and `robots.txt`, structured data (JSON-LD) where it fits, and server-rendered content.
- Performance and standards: responsive and mobile-first layouts, `next/image` with explicit dimensions (no layout shift), self-hosted fonts with `font-display: swap`, valid HTML, and no console errors.
- Use Tailwind with theme tokens defined in `src/app/(frontend)/[locale]/globals.css` (`@theme`): colors, fonts, tracking and sizes come from tokens, not from one-off hardcoded values.

## Plans

- Plans live in `.claude/plans/` and are named with a three-digit index: `001-name.md`, `002-name.md`, ...
- A new plan gets the next free index.

## Rules for .md files

- `.md` files outside `.claude/plans/` must not mention any specific plan, neither by index nor by name. They describe only the concrete state of the project: what exists, how it works and how to run it.
- Every code change must update every relevant `.md` file (`CLAUDE.md`, `ARCHITECTURE.md`, `README.md`, ...). If code changes and the documentation stays stale, the change is not done.

## Git

- A Husky pre-commit hook runs `pnpm format:check` and then `pnpm lint`. Never bypass it with `--no-verify`.
- Commit messages follow the template in `.gitmessage` (set automatically by `pnpm install`). Contributor workflow is in `CONTRIBUTING.md`.
- PR descriptions follow the template in `.github/pull_request_template.md`.
- Ignore the global gitignore for `CLAUDE.md` and `.claude/plans/` in this repo. They are always committed here. The repo `.gitignore` re-includes them, and if anything still blocks them, use `git add -f`.
