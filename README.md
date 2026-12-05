# Appora

Appora is a browser-based design studio for **App Store and Google Play screenshots**. It turns real app captures into editable, store-ready marketing assets with precise dimensions, device frames, typography, localization and reliable exports.

This repository implements the plan in [`appora-implementation-plan.md`](./appora-implementation-plan.md) sprint by sprint. It is currently at **Sprint 06 — template gallery, brand kits and asset library**.

> **Package manager:** pnpm only. Do not use npm or yarn. Install dependencies, add packages and run scripts with pnpm (`pnpm`, `pnpm add`, `pnpm --filter <workspace> <script>`). Commit `pnpm-lock.yaml`.

---

## Quick start

Requirements:

- Node.js 22+
- pnpm 10+ (this repo pins `pnpm@12.24.0` via `packageManager`)
- Optional: Docker for PostgreSQL, Redis and MinIO (not required locally; the current sprint uses embedded PGlite and private local storage by default)

```bash
pnpm install          # also copies pinned fonts and generates synthetic fixture assets
pnpm dev              # http://localhost:3000
```

Open `/sign-up`, create an account and follow the dashboard quick start. With no `DATABASE_URL`, the app creates `.data/pglite` and applies migrations automatically. Uploaded captures stay under `.data/assets` and are served only through authorized routes.

The prepare script runs automatically after install. To rerun it manually:

```bash
pnpm fonts:setup
pnpm fixtures:assets
```

### Demo routes

| Route | Purpose |
| --- | --- |
| `/` | Public marketing shell using a real renderer preview |
| `/sign-up` / `/sign-in` | Account creation, credentials sign-in and protected workspace access |
| `/dashboard` | Workspace overview with real apps, projects, assets and quick start |
| `/dashboard/apps` | App listing, creation, rename, duplicate and delete |
| `/dashboard/projects` | Searchable project listing and project creation |
| `/dashboard/templates` | Reviewed template gallery with search, filters, favorites, full-set preview and instantiation |
| `/dashboard/brand-kits` | Named colours, typography, gradients, logo/icon assets and licensed fonts |
| `/dashboard/assets` | Private capture library with folders, tags, search, safe SVG and duplicate detection |
| `/studio/[projectId]` | Persisted project editor with autosave, conflict handling and exact-size PNG export |
| `/studio` | Renderer fixture studio (still no persistence; useful for renderer inspection) |
| `/design-system` | Tokens, components, themes, focus and overlay states |
| `/lab/render/phone` | Exact-size phone render with diagnostics |
| `/lab/render/tablet` | Exact-size tablet render |
| `/lab/render/panorama?artboard=0` | Panorama slice 1 (change `artboard` to `1` for slice 2) |
| `/lab/rtl` | Arabic-script shaping, bidi and measurement lab |
| `/admin` | Administration route-group shell (Sprint 10) |
| `/api/health` | Runtime and service-status JSON |
| `/api/v1/...` | Versioned workspace, app, project, release document and asset APIs |

The project editor is optimized for desktop-sized browser windows. The fixture studio remains a demo: its edits are **not persisted**. Real projects use the same renderer, but every save creates an immutable revision in PostgreSQL/PGlite.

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
  contracts/          Auth, app, project and save Zod contracts
  database/           Drizzle schema, SQL migrations, PostgreSQL/PGlite client
  design-document/    Versioned Zod document schema, migrations, helpers
  editor-core/        Commands, transactions and undo/redo history
  renderer/           Shared Canvas 2D renderer used by browser and worker
  device-library/     Versioned original-vector device frames, styles and store presets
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
- **Auth/storage:** Auth.js with JWT sessions, server-only membership checks, private assets and optimistic concurrency. See [ADR-0004](./docs/adr/0004-auth-storage-and-server-boundaries.md) and [ADR-0005](./docs/adr/0005-sprint-02-persistence-and-uploads.md).
- **Persistence:** PostgreSQL in deployment, embedded PGlite locally/CI, Drizzle schema and append-only SQL migrations. No external service is required to run Sprint 06.
- **Uploads:** authenticated multipart route, PNG/JPEG signature and Sharp decode validation, conservative SVG sanitization then rasterization, metadata stripping, thumbnails, 20MB/40MP limits, workspace-scoped duplicate detection and private read routes.
- **Templates:** built-in sets are immutable, code-defined versions; private templates snapshot a saved project revision into `template_versions`. Instantiation deep-clones the version and generates fresh workspace-owned sample captures, so editing a project never mutates the template and no private asset crosses a workspace boundary.
- **Brand kits:** tokens live in the document, and layers opt in with explicit `bindings`. Applying a kit is a single undoable command that updates only bound properties; editing a bound property removes that binding and preserves it as a deliberate override.

### Environment

Copy `.env.example` to `.env` when you need to override defaults. The current sprint works without an environment file: it uses `AUTH_SECRET` development defaults, `.data/pglite` and private local storage. Set `DATABASE_URL` for PostgreSQL, `AUTH_SECRET` for a real deployment, and `APPORA_DATA_DIR` to relocate local data. Validation lives in `apps/web/lib/env.ts` and `apps/worker/src/env.ts`; secrets are never included in client bundles.

### Local services

```bash
pnpm deps:up
# PostgreSQL  localhost:5432  appora / appora
# Redis       localhost:6379
# MinIO API   localhost:9000  console :9001
```

Sprint 06 does not require these services. Docker is provided for authors who prefer a shared PostgreSQL/Redis/MinIO stack or are preparing later sprints.

---

## Testing and quality gates

- **Unit:** contracts, database migrations/constraints, design-document schema/migrations/token application, editor commands/history/theme bindings, artboard and panorama commands, responsive layout anchors/sizes/text fitting, device variants and inheritance, semantic capture resolution, layer structure/grouping/guides, selection bounds/snapping/alignment, renderer coverage for every layer type and panorama slice offsets, device frame styles/presets/aspect checks, template catalog schema/render/compatibility checks, ZIP ordering, text wrapping, fixture asset mapping, studio store recovery, UI components.
- **Golden image:** worker output compared with committed goldens (`pixelmatch`, 0.5% baseline tolerance; exact dimensions).
- **Browser/worker parity:** Playwright renders each fixture through the web renderer and compares it with the worker-generated golden.
- **E2E:** public shell, theme persistence, dialog focus, studio editing/undo/export, layer add/rename/duplicate/delete/group, multi-select, resize/rotate handles, ruler guides, six-screen artboard sets, panorama shared layers, presentation mode, ordered ZIP export, device preset adaptation, variant overrides, capture-slot warnings, template gallery search/preview/instantiation, brand kit creation/application/token overrides, private template saving, asset folders/tags/duplicate detection, RTL lab, auth, workspace vertical slice, upload validation, cross-workspace ID substitution, stale revision conflict.
- **CI:** lint, type-check, unit tests, production build, worker goldens, Playwright.

Run the manual demo steps in [`docs/sprint-reviews/sprint-06.md`](./docs/sprint-reviews/sprint-06.md).

---

## Current scope and limitations

Implemented through Sprint 06:

- pnpm/Turborepo monorepo, strict TypeScript, ESLint/Prettier, env validation, CI and Docker dependencies.
- Light/dark design system with buttons, inputs, dialogs, tooltips, menus, panels, toasts, alerts, skeletons and focus states.
- Public, auth, workspace, studio and admin route-group shells.
- Engine-independent document schema, migration runner, command-based undo/redo and transaction grouping.
- Shared canvas renderer: text wrapping, custom fonts, RTL, rect/ellipse/line/arrow/icon shapes, solid/linear/radial gradients, images with crop and masks, borders, shadows, device frames, groups and panorama clipping.
- Professional single-artboard editor: pan/zoom/fit, rulers, manual and smart guides, snapping, marquee and shift multi-select, drag/resize/rotate handles, alignment/distribution and keyboard shortcuts.
- Layer tree with add, nested selection, inline rename, reorder, duplicate, delete, lock/hide and group/ungroup.
- Full typography, shape, image and device inspectors plus a gradient/stop editor.
- Debounced autosave with local unsaved-draft recovery and conflict-safe reload.
- Ordered multi-artboard sets with live thumbnails, add/duplicate/duplicate-set/delete/reorder, artboard titles and fit-all presentation mode.
- Set-level shared layers and shared backgrounds, panorama coordinate space, per-artboard capture slots, batch capture mapping and ordered multi-screen ZIP export.
- Viewport-culled, debounced artboard thumbnail rendering and per-slice panorama rendering at exact boundaries.
- Curated original-vector device library (iPhone, Android phone, iPad, Android tablet) with realistic, minimal, clay and frameless presentations, versioned geometry, licensing metadata and portrait/landscape masks.
- Store presets separate from visual frames, device frame replacement that preserves captures, capture aspect validation and multiple device layers per artboard.
- Responsive layout engine with anchors, relative sizes, min/max bounds and text shrink-to-fit; device preset adaptation reflows instead of stretching.
- Device variants with explicit per-device overrides, inherited values and per-property or per-layer reset.
- Semantic capture slots by platform, device family and locale, with explicit missing-capture warnings and an assignment UI.
- Fourteen distinct built-in multi-screen template sets with categories, tags, styles, device compatibility, published status and immutable versions.
- Template gallery with search, category/style/device filters, favorites, full-set canvas previews and related templates.
- Independent project instantiation from a template version with generated, workspace-owned sample captures and capture slots ready to replace.
- Private templates saved from the latest project revision, with draft/published status and workspace-scoped cloning.
- Brand kits with named colours, typography tokens, gradients, radii, logo/app-icon assets and font upload validation plus licence acknowledgement.
- Token-bound layers and artboards, one-click brand application with an impact preview, and automatic binding removal when a property is deliberately overridden.
- Asset library folders, tags, search, inline metadata editing, safe SVG sanitization/rasterization and workspace-scoped duplicate detection.
- Auth.js credentials sign-in/sign-up, JWT sessions and protected dashboard routes.
- Workspaces, apps, projects, initial releases and immutable design revisions.
- Private PNG/JPEG/SVG uploads with signature/decode validation, safe SVG rasterization, thumbnails, metadata stripping and ownership-checked read/delete routes.
- Persisted starter project layout, debounced autosave, explicit save state, optimistic conflict handling and exact-size PNG export.
- Dashboard, apps, projects, assets and project studio pages with search, empty states and quick start.
- Browser render lab, RTL lab, worker CLI, BullMQ skeleton and golden-image fixtures.

Deferred deliberately:

- Store validation, localized exports and release management/history UI — later sprints.
- S3-compatible production storage, OIDC identity and production hardening — later sprints.
- Subscriptions, pricing, billing and payments are excluded from the product.

Known issues:

- Playwright Chromium must be installed separately for worker/e2e tests. This host also required system browser libraries and Fontconfig.
- The fixture studio at `/studio` still does not persist edits; use a real project studio for autosave.
- Local credentials are a development identity path. Production OIDC, account recovery and a production `AUTH_SECRET` must be configured before launch.
- Default local persistence is single-process PGlite. Set `DATABASE_URL` for multi-instance deployments.
- Native `100%` zoom on a 4K artboard can exceed available browser memory; preview uses a fit scale, exports are one artboard at a time.
- Browser export is one PNG at a time. Worker batch rendering, ZIP packaging, store validation and localization arrive in later sprints.
- Variant previews live in the Devices panel; the main canvas edits the master document, and variant overrides are set in the inspector.
- Template sample captures are synthetic placeholders generated at instantiation; they are intentionally labelled and must be replaced with real app screenshots.
- Built-in template sets are code-defined and versioned with the release. A future admin authoring flow can add new versions without changing existing projects.
- Custom font files are validated and served only to workspace members; the renderer still refuses to silently fall back if a required family has not loaded.
- Canvas shaping is verified in Chromium. Cross-browser differences are tracked for Sprint 11.
