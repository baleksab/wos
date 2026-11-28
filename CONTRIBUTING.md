# Contributing

Thanks for helping out. Read `CLAUDE.md` first, it holds the project rules.

## Setup

1. Use the Node version from `.nvmrc`: `nvm use`.
2. Install dependencies with pnpm (never npm or yarn): `pnpm install`. This also sets up the Husky hook and the commit message template.
3. Copy `.env.example` to `.env` and set `PAYLOAD_SECRET`.
4. Start MongoDB: `docker compose up -d`. The host port comes from `MONGO_PORT` in `.env`, so keep it in sync with `DATABASE_URL`.
5. Start the dev server: `pnpm dev`.

## Editor

Install the `oxc.oxc-vscode` extension (recommended in `.vscode/extensions.json`). Files are formatted with oxfmt and fixed with oxlint on save.

## Workflow

1. Create a branch from `main`, for example `feat/short-name` or `fix/short-name`.
2. Make your change and keep it focused.
3. Update every relevant `.md` file.
4. Run `pnpm format:check`, `pnpm lint` and `pnpm exec tsc --noEmit`.
5. Open a pull request using the template in `.github/pull_request_template.md`.

## Commits

- Messages follow the template in `.gitmessage`: `<type>: <summary>`, imperative mood, max 72 characters.
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.
- The pre-commit hook runs `pnpm format:check` and `pnpm lint`. Never bypass it with `--no-verify`.

## Code style

- All code, comments, commit messages and PR descriptions are in English.
- Lint with oxlint and format with oxfmt. Do not add ESLint or Prettier.

## Reporting issues

Use the issue templates for bugs and feature requests.
