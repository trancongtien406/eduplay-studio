# Dependency upgrade, 2026-12-07

Every workspace moved to the latest stable release on the npm registry as of 2026-12-07
(`npm view <pkg> version` / `dist-tags`). Prerelease tags were skipped: `prisma@latest`
currently points at `8.0.0-rc.40`, so Prisma stays on the stable 7.x line, which the owner asked for.

Baseline: `han-city/tmp-3f3711040d21d66a@e44f0ac`.

## Versions

| Package | Before | After |
| --- | --- | --- |
| Node.js (Docker, CI, `engines`) | 22 | 26.14 LTS |
| pnpm (`packageManager`) | 10.33.4 | 12.26.0 |
| next | 15.2.4 | 16.5.1 |
| react / react-dom | 19.0.0 | 19.3.1 |
| @types/react / @types/react-dom | 19.0.8 / 19.0.3 | 19.3.3 / 19.3.0 |
| prisma / @prisma/client | 6.6.0 | 7.10.1 |
| @prisma/adapter-pg, pg | (none) | 7.10.1, 8.23.1 |
| zod | 3.24.2 | 4.6.7 |
| @nestjs/* | 10.4.15 | 12.6.3 |
| express / @types/express | 4.21.2 / 5.0.0 | 5.3.0 / 5.0.6 |
| socket.io / socket.io-client | 4.8.1 | 4.8.4 |
| bullmq | 5.41.2 | 6.7.13 |
| ioredis | 5.6.0 | 6.1.1 |
| phaser | 3.87.0 | 4.2.1 |
| tailwindcss | 3.4.17 (+ autoprefixer) | 4.3.5 (+ @tailwindcss/postcss) |
| typescript | 5.7.3 | 7.0.2 (native compiler) |
| vitest | 2.1.9 | 5.1.2 |
| playwright / @axe-core/playwright | 1.49.1 / 4.10.1 | 1.65.2 / 4.14.1 |
| @biomejs/biome | 1.9.4 | 2.6.10 |
| turbo | 2.5.4 | 2.11.14 |
| bcryptjs | 2.4.3 (+ @types/bcryptjs) | 3.0.3 (ships its own types) |
| unpdf / mammoth / jszip | 1.4.0 / 1.9.0 / 3.10.1 | 3.0.0 / 1.13.1 / 3.10.2 |
| jsonwebtoken / @types/node | 9.0.2 / 22.13.10 | 9.0.3 / 26.6.11 |
| Compose images | postgres:16, redis:7, nginx:1.27 | postgres:19, redis:8.12, nginx:1.30 |
| GitHub Actions | checkout@v4, setup-node@v4, pnpm/action-setup@v4 | @v7, @v7, @v6 |

## What changed in the code

**ESM.** Every package except `apps/web` is now `"type": "module"` (Prisma 7 ships as ESM, and Nest 12
packages are ESM-only). `tsconfig.base.json` uses `module`/`moduleResolution: nodenext`, target ES2024,
and relative imports carry `.js`. TypeScript 7 removed `moduleResolution: node` and loads no `@types`
by default, so `api`, `worker` and `db` list `"types": ["node"]`. Library packages expose `exports`.

**Prisma 7.** Following the official v7 guide:
- `generator client` is `prisma-client` with `output = "../src/generated/prisma"` (git-ignored, built
  into `dist`), `moduleFormat = "esm"`, `importFileExtension = "js"`.
- The datasource URL moved from `schema.prisma` to `packages/db/prisma.config.ts` (loads `dotenv`).
- Clients are created with the `@prisma/adapter-pg` driver adapter: `createPrisma()` /
  `createAdapter()` in `packages/db/src/client.ts`; `PrismaService` and `seed.ts` use them.
  `connection_limit` and `pool_timeout` in `DATABASE_URL` were Prisma-engine parameters; they are now
  translated to `pg` pool `max` and `connectionTimeoutMillis` (default 5 s, like Prisma 6).
- `db` `typecheck` runs `prisma generate` first, because the client no longer lives in `node_modules`.
- `prisma migrate diff` against the existing migrations is empty: no schema change, no new migration.

**Next.js 16.** Turbopack is now the default for `next build`. Pages already took `params` as a
Promise, and the app uses no middleware, `cookies()`/`headers()`, `next/image` or `next lint`, so no
async-request or proxy migration was needed. Next rewrote `apps/web/tsconfig.json` (`jsx: react-jsx`,
`.next/dev/types`). Turbopack does not map NodeNext `.js` imports back to `.ts`, so the game-templates
renderers import data from the built `@eduplay/game-templates` entry instead of `../assets`.

**Tailwind 4.** `@import 'tailwindcss'` replaces the three `@tailwind` lines, `@source` points at
`packages/ui` and the game renderers (outside the app), `tailwind.config.ts` and `autoprefixer` are
gone, PostCSS uses `@tailwindcss/postcss`. The official upgrade tool renamed utilities
(`bg-[var(--x)]` → `bg-(--x)`, `backdrop-blur-sm` → `backdrop-blur-xs`, etc.). A small base layer keeps
the v3 defaults the screens were designed with (gray-200 borders, gray-400 placeholders, pointer cursor).

**Zod 4.** `z.record(value)` → `z.record(z.string(), value)`; `z.string().email()` → `z.email()`.
`ZodError.issues` was already used.

**NestJS 12 / Express 5.** No route used wildcard paths, so nothing changed. The app stays on decorators
with `emitDecoratorMetadata` under ESM and boots cleanly. Biome's `useImportType` is turned off for
`apps/api` so an auto-fix can never turn injected classes into type-only imports.

**BullMQ 6 / ioredis 6.** `import { Redis } from 'ioredis'` (the default export is deprecated).
ioredis 6 speaks RESP3 by default (falls back to RESP2 on old servers). No repeatable jobs or
`debounce` were in use, so BullMQ needed no code change. ioredis stays an explicit dependency.

**Phaser 4.** The canvas renderer is deprecated; the board now asks for `Phaser.AUTO` (WebGL, Canvas
fallback). Only images are drawn, so no pipeline or FX migration was needed.

**pnpm 12.** `.npmrc` is gone; its settings and the build-script allowlist (`allowBuilds`: prisma,
@prisma/engines, msgpackr-extract) live in `pnpm-workspace.yaml`. Phaser's optional "skills" request is
denied. pnpm 12 holds back packages younger than one day; the few that were (next 16.5.1, bullmq 6.7.13,
unpdf 3.0.0) are listed in `minimumReleaseAgeExclude`. Docker installs pnpm with npm because Node 26
no longer bundles corepack.

**Security.** `pnpm audit`: 85 findings before (7 critical, 29 high), **0** after. Two transitive
highs are pinned with `overrides`: `effect` 3.22.6 (via `@prisma/config`) and `ws` 8.23.1 (via
`socket.io-client`). CI now also runs typecheck and build, and the audit step blocks on high/critical (it was `continue-on-error` before).

## Operator notes

- **Postgres 16 → 19.** The image keeps data under `/var/lib/postgresql/<major>/docker`, so the volume
  mounts `/var/lib/postgresql`. An existing `pgdata` volume from postgres:16 will not be picked up:
  run `pnpm ops:backup` on the old stack, start the new one, then `pnpm ops:restore`.
- `prisma migrate dev` / `reset` no longer seed automatically (the stack seeds via `SEED=true`).
- The CLI no longer reads `.env` by itself; `prisma.config.ts` loads it with `dotenv`.

## Verification (box, 2026-12-07)

Node 26.14.0, pnpm 12.26.0, Postgres 17 and Redis 8.0 from Debian packages, nginx with `infra/nginx.conf`.

| Check | Result |
| --- | --- |
| `pnpm install` | ok |
| `pnpm typecheck` | 14/14 tasks |
| `pnpm test` | 59 tests pass (contracts 9, game-core 45, game-templates 4, testing 1) |
| `pnpm build` (contracts, game-core, game-templates, testing, db, api, worker, web) | ok |
| `prisma migrate deploy` + seed | 5 migrations applied, seed ok |
| API + worker start under ESM | ok, `/v1/health` ok |
| `scripts/e2e.mjs` | ok |
| `scripts/authz-check.mjs` | cross-org 403, upload rejected, login rate limit at attempt 12 |
| `scripts/load-room.mjs 100` | join p95 27 ms, submit p95 198 ms (target 300 ms), duplicates rejected, late command rejected |
| `scripts/load-room.mjs 40` | join p95 26 ms, submit p95 53–55 ms (two runs) |
| `scripts/a11y.mjs` | axe ok on 7 pages; flows ok on Chromium, Firefox, WebKit at 1280×800 and 390×844 |
| `pnpm secrets:check` | ok |
| Worker PDF/DOCX extraction (unpdf 3, mammoth 1.13) | ok |
| `pnpm audit` | 0 vulnerabilities |
| `pnpm lint` (Biome 2) | fails, as it did before the upgrade (201 errors on Biome 1.9.4; 167 errors and 191 warnings on Biome 2, mostly formatting and style). Lint is not part of CI. |

Not run here: the Docker images and compose stack (no Docker on the box), `scripts/netem-room.mjs`
(needs Docker/toxiproxy), and `pg-backup.sh` / `pg-restore.sh` (they exec into the postgres container).
