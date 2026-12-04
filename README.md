# Appora

Appora is a browser-based design studio for **App Store and Google Play screenshots**. It turns real app captures into editable, store-ready marketing assets with precise dimensions, device frames, typography, localization and reliable exports.

This repository implements the plan in [`appora-implementation-plan.md`](./appora-implementation-plan.md) sprint by sprint. It is currently at **Sprint 01 — foundation, design system and rendering proof of concept**.

> **Package manager:** pnpm only. Do not use npm or yarn. Install dependencies, add packages and run scripts with pnpm (`pnpm`, `pnpm add`, `pnpm --filter <workspace> <script>`). Commit `pnpm-lock.yaml`.

---

## Quick start

Requirements:

- Node.js 22+
- pnpm 10+ (this repo pins `pnpm@12.24.0` via `packageManager`)
- Optional: Docker for PostgreSQL, Redis and MinIO (not required for the Sprint 01 demo)

```bash
pnpm install          # also copies pinned fonts and generates synthetic fixture assets
pnpm dev              # http://localhost:3000
```

The prepare script runs automatically after install. To rerun it manually:

```bash
pnpm fonts:setup
pnpm fixtures:assets
```

### Demo routes

| Route | Purpose |
| --- | --- |
| `/` | Public marketing shell using a real renderer preview |
| `/studio` | Interactive editor prototype (fixtures only; no persistence yet) |
| `/design-system` | Tokens, components, themes, focus and overlay states |
| `/lab/render/phone` | Exact-size phone render with diagnostics |
| `/lab/render/tablet` | Exact-size tablet render |
| `/lab/render/panorama?artboard=0` | Panorama slice 1 (change `artboard` to `1` for slice 2) |
| `/lab/rtl` | Arabic-script shaping, bidi and measurement lab |
| `/dashboard` | Responsive workspace shell |
| `/admin` | Administration route-group shell |
| `/api/health` | Runtime and service-status JSON |

The studio demo is optimized for desktop-sized browser windows. It is a feasibility prototype: edits are **not persisted**, and fixture data is clearly labelled as demo content. Sprint 02 adds accounts, real projects, uploads and autosave.

---

## Common commands

```bash
pnpm dev                  # web app only
pnpm dev:worker           # BullMQ worker (requires REDIS_URL)
pnpm build                # production build of all workspaces
pnpm lint                 # ESLint
pnpm typecheck            # tsc --noEmit in every workspace
pnpm test                 # unit tests (Vitest)
pnpm test:e2e             # Playwright end-to-end + parity tests
pnpm format               # Prettier
pnpm deps:up              # PostgreSQL + Redis + MinIO via Docker Compose
pnpm deps:down
```

### Renderer worker

The worker runs headless Chromium with the same renderer bundle as the browser.

```bash
# One-shot render; works without Redis
pnpm --filter @appora/worker render phone --out out/phone.png
pnpm --filter @appora/worker render panorama --artboard 1 --out out/panorama-2.png

# Regenerate committed golden images (review the diff before committing)
pnpm fixtures:goldens

# Resource measurements -> docs/spikes/renderer-benchmark.json
pnpm benchmark:renderer

# Queue mode (requires Redis)
pnpm deps:up
pnpm --filter @appora/worker queue:fixture phone
pnpm dev:worker
```

Playwright Chromium is required for worker and parity tests:

```bash
pnpm --filter @appora/web exec playwright install chromium
```

---

## Architecture

```
apps/
  web/        Next.js App Router fullstack app (public, auth, dashboard, studio, admin, APIs)
  worker/     BullMQ consumer + headless Chromium renderer; no public HTTP API
packages/
  ui/                 Design system and tokens
  design-document/    Versioned Zod document schema, migrations, helpers
  editor-core/        Commands, transactions and undo/redo history
  renderer/           Shared Canvas 2D renderer used by browser and worker
  device-library/     Original vector device geometry and masks
  test-fixtures/      Synthetic captures, fixture documents, golden images
docs/
  adr/                Architecture decision records
  spikes/             Renderer evidence and benchmarks
  sprint-reviews/     Sprint gates and acceptance evidence
infra/                Docker Compose for local PostgreSQL, Redis and MinIO
```

Key decisions:

- **Rendering:** one shared Canvas 2D renderer. The worker injects the same browser bundle into Playwright Chromium. See [ADR-0002](./docs/adr/0002-rendering-engine.md).
- **Documents:** engine-independent, versioned JSON with explicit migrations. Konva/DOM state is never serialized. See [ADR-0003](./docs/adr/0003-design-document-and-migrations.md).
- **Runtime boundaries:** one Next.js app plus one long-lived worker; Route Handlers validate and enqueue, they do not render inline. See [ADR-0001](./docs/adr/0001-monorepo-and-runtime-boundaries.md).
- **Auth/storage:** Auth.js with JWT sessions, server-only membership checks, private assets and optimistic concurrency, implemented from Sprint 02. See [ADR-0004](./docs/adr/0004-auth-storage-and-server-boundaries.md).

### Environment

Copy `.env.example` to `.env` when a feature needs external services. Sprint 01 needs no environment file. Validation lives in `apps/web/lib/env.ts` and `apps/worker/src/env.ts`; secrets are never included in client bundles.

### Local services

```bash
pnpm deps:up
# PostgreSQL  localhost:5432  appora / appora
# Redis       localhost:6379
# MinIO API   localhost:9000  console :9001
```

Sprint 01 does not connect to these services. They are provided so Sprint 02 and later authors start from a reproducible stack.

---

## Testing and quality gates

- **Unit:** design-document schema/migrations, editor commands/history, renderer geometry, text wrapping, device geometry, fixture asset mapping, UI components.
- **Golden image:** worker output compared with committed goldens (`pixelmatch`, ≤0.1% changed pixels; exact dimensions).
- **Browser/worker parity:** Playwright renders each fixture through the web renderer and compares it with the worker-generated golden.
- **E2E:** public shell, theme persistence, dialog focus, studio editing/undo/export, artboard switching, RTL lab.
- **CI:** lint, type-check, unit tests, production build, worker goldens, Playwright.

Run the manual demo steps in [`docs/sprint-reviews/sprint-01.md`](./docs/sprint-reviews/sprint-01.md).

---

## Current scope and limitations

Implemented in Sprint 01:

- pnpm/Turborepo monorepo, strict TypeScript, ESLint/Prettier, env validation, CI and Docker dependencies.
- Light/dark design system with buttons, inputs, dialogs, tooltips, menus, panels, toasts, alerts, skeletons and focus states.
- Public, auth, workspace, studio and admin route-group shells.
- Engine-independent document schema, migration runner, commands and undo/redo.
- Shared canvas renderer: text wrapping, custom fonts, RTL, shapes, gradients, images, masks, device frames, groups and panorama clipping.
- Browser render lab, RTL lab, worker CLI, BullMQ skeleton and golden-image fixtures.

Deferred deliberately:

- Real authentication, workspaces, uploads, persistence and autosave — Sprint 02.
- Professional multi-artboard editor, layers/typography inspector and snapping — Sprint 03/04.
- Full device variant engine — Sprint 05.
- Templates, brand kits, store validation, localized exports, release management — later sprints.
- Subscriptions, pricing, billing and payments are excluded from the product.

Known issues:

- Playwright Chromium must be installed separately for worker/e2e tests.
- The studio prototype does not persist edits.
- Native `100%` zoom on a 4K artboard can exceed available browser memory; preview uses a fit scale, exports are one artboard at a time.
- Canvas shaping is verified in Chromium. Cross-browser differences are tracked for Sprint 11.
