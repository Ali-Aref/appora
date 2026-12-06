# Appora

Appora is a browser-based design studio for **App Store and Google Play screenshots**. It turns real app captures into editable, store-ready marketing assets with precise dimensions, device frames, typography, localization and reliable exports.

This repository implements the plan in [`appora-implementation-plan.md`](./appora-implementation-plan.md) sprint by sprint. It is currently at **Sprint 12 — optional AI assistance and advanced creative features**. Sprints 11–12 add production hardening, a consent-gated AI adapter (deterministic on-device provider by default), headline/translation/palette/sensitive-data/template helpers and advanced visual effects. See the [Sprint 11 review](./docs/sprint-reviews/sprint-11.md) and [Sprint 12 review](./docs/sprint-reviews/sprint-12.md) for the exact launch-gate status.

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

To open the administration console locally, add your sign-up email to `ADMIN_EMAILS` (comma-separated) before creating the account:

```bash
ADMIN_EMAILS=you@example.com pnpm dev
```

Administrators can publish platform templates, version store specifications, manage device licensing metadata and inspect exports. Private capture bytes require a stated support reason and are written to the append-only audit log.

Optional AI assistance is disabled from sending project data until a workspace member grants explicit consent in the studio's **AI** tab. The default provider is deterministic and runs locally; set `AI_PROVIDER=openai-compatible` with `AI_BASE_URL`/`AI_API_KEY` for a remote provider. Local-only projects never call server AI routes. Manual editing, translation and export do not depend on AI.

The prepare script runs automatically after install. To rerun it manually:

```bash
pnpm fonts:setup
pnpm fixtures:assets
```

### Demo routes

| Route                                    | Purpose                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `/`                                      | Public landing page with real template and renderer previews                                            |
| `/templates`                             | Public searchable template gallery with filters and starter onboarding                                  |
| `/templates/[slug]`                      | Public template detail, full-set preview, licence and start-project CTA                                 |
| `/devices`                               | Public original-vector device frame reference                                                           |
| `/devices/[frameId]`                     | Device geometry, style presentations, presets, store targets and licensing                              |
| `/store-sizes`                           | Source-backed App Store and Google Play size, format, count and alpha reference                         |
| `/tools`                                 | Free browser-local developer utilities                                                                  |
| `/tools/validator`                       | Screenshot dimension validator and local resizer                                                        |
| `/tools/convert`                         | PNG/JPEG/WebP converter and compressor                                                                  |
| `/tools/mockup`                          | Device mockup maker using the shared renderer                                                           |
| `/sign-up` / `/sign-in`                  | Account creation, credentials sign-in and protected workspace access                                    |
| `/dashboard`                             | Workspace overview with real apps, projects, assets and quick start                                     |
| `/dashboard/apps`                        | App listing, creation, rename, duplicate and delete                                                     |
| `/dashboard/projects`                    | Searchable project listing and project creation                                                         |
| `/dashboard/templates`                   | Reviewed template gallery with search, filters, favorites, full-set preview and instantiation           |
| `/dashboard/brand-kits`                  | Named colours, typography, gradients, logo/icon assets and licensed fonts                               |
| `/dashboard/assets`                      | Private capture library with folders, tags, search, safe SVG and duplicate detection                    |
| `/dashboard/publishing`                  | Optional store connections, app mapping, immutable publish review, jobs and per-target status           |
| `/dashboard/projects/[projectId]`        | Project overview, release duplication/archive, revision history and export history                      |
| `/local`                                 | Browser-only projects with IndexedDB, portable bundles and explicit cloud migration                     |
| `/local/[localProjectId]`                | Full local-only studio with in-browser render and ZIP export                                            |
| `/studio/[projectId]`                    | Persisted project editor with autosave, store validation, localization studio, preview and batch export |
| `/admin`                                 | Platform administration overview (requires `ADMIN_EMAILS`)                                              |
| `/admin/templates`                       | Draft/review/publish/archive platform templates with preview generation                                 |
| `/admin/store-specs`                     | Versioned store specifications with validation, publish and rollback                                    |
| `/admin/devices`                         | Device metadata versions and licensing                                                                  |
| `/admin/users`                           | Platform roles and workspace inventory                                                                  |
| `/admin/exports`                         | Cross-workspace export monitoring                                                                       |
| `/admin/assets`                          | Explicit, reasoned and audited private-capture support access                                           |
| `/admin/content`                         | Public content block management                                                                         |
| `/admin/audit`                           | Append-only audit log                                                                                   |
| `/admin/ai`                              | AI provider status and workspace usage/tokens                                                           |
| `/admin/diagnostics`                     | Support diagnostics and service configuration                                                           |
| `/api/v1/exports`                        | Create, list and poll versioned export jobs                                                             |
| `/api/v1/ai/consent`                     | Per-workspace AI consent grant/revoke and status                                                        |
| `/api/v1/ai/headlines`                   | Consent-gated editable headline suggestions                                                             |
| `/api/v1/ai/translate`                   | Stable-ID translation with glossary and reviewed-row preservation                                       |
| `/api/v1/ai/palette`                     | Accessible palette roles, category hints and design suggestions                                         |
| `/api/v1/ai/sensitive-scan`              | Advisory sensitive-information detection (masked previews)                                              |
| `/api/v1/ai/template`                    | Validated editable template alternative from a saved release                                            |
| `/api/v1/ai/background`                  | Original mesh/pattern backdrop with provenance                                                          |
| `/api/v1/ai/usage`                       | Workspace AI request/token summary                                                                      |
| `/api/v1/store-specifications`           | Versioned App Store / Google Play rule registry with sources                                            |
| `/api/v1/store-connections`              | Encrypted store connections, verification, rotation, revocation and app mapping                         |
| `/api/v1/publish-jobs/preview`           | Read-only remote inventory review with an immutable confirmation hash                                   |
| `/api/v1/publish-jobs`                   | Confirmed asynchronous publish jobs, status, per-target progress, retry and cancellation                |
| `/api/v1/admin/queues`                   | Platform-admin queue mode, counts and oldest queued job                                                 |
| `/api/v1/admin/ai`                       | Platform-admin AI provider status and aggregated usage                                                  |
| `/api/v1/admin/assets/[assetId]/content` | Audited administrator access to a private capture (reason required)                                     |
| `/studio`                                | Renderer fixture studio (still no persistence; useful for renderer inspection)                          |
| `/design-system`                         | Tokens, components, themes, focus and overlay states                                                    |
| `/lab/render/phone`                      | Exact-size phone render with diagnostics                                                                |
| `/lab/render/tablet`                     | Exact-size tablet render                                                                                |
| `/lab/render/panorama?artboard=0`        | Panorama slice 1 (change `artboard` to `1` for slice 2)                                                 |
| `/lab/rtl`                               | Arabic-script shaping, bidi and measurement lab                                                         |
| `/api/health`                            | Runtime and service-status JSON                                                                         |
| `/api/v1/...`                            | Versioned workspace, app, project, release, revision, checkpoint, capture replacement and asset APIs    |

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
pnpm backup               # PostgreSQL dump or .data archive under backups/
pnpm restore <archive>    # dry run by default; add --confirm for a rehearsal restore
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

Store exports use a separate BullMQ queue (`appora-export`). Start the worker with
`REDIS_URL` set for production-style batch rendering. Without Redis, the export
Route Handler starts a detached worker process against the same private data
directory, so local PGlite development still exercises the real renderer and
Sharp validation without opening the database from two processes.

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
  store-specs/        Versioned store rules, accepted sizes, sources and verification dates
  export-core/        Validation, deterministic plans, manifest and ZIP packaging
  publish-core/       Store publishing plans, mock/Apple/Google adapters and credential-free types
  release-core/       Releases, comparisons, semantic captures, dependency hashes and portable bundles
  localization-core/  Locale config, stable-ID catalogs, RTL resolution, CSV/JSON import/export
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
- **Persistence:** PostgreSQL in deployment, embedded PGlite locally/CI, Drizzle schema and append-only SQL migrations. Redis is optional locally; exports fall back to a detached worker process.
- **Uploads:** authenticated multipart route, PNG/JPEG signature and Sharp decode validation, conservative SVG sanitization then rasterization, metadata stripping, thumbnails, 20MB/40MP limits, workspace-scoped duplicate detection and private read routes.
- **Templates:** built-in sets are immutable, code-defined versions; private templates snapshot a saved project revision into `template_versions`. Instantiation deep-clones the version and generates fresh workspace-owned sample captures, so editing a project never mutates the template and no private asset crosses a workspace boundary.
- **Brand kits:** tokens live in the document, and layers opt in with explicit `bindings`. Applying a kit is a single undoable command that updates only bound properties; editing a bound property removes that binding and preserves it as a deliberate override.
- **Store rules:** `@appora/store-specs` is the source of truth for Apple and Google Play counts, sizes, formats and alpha rules. It is versioned with verification dates and official source links, and exports snapshot the exact version used.
- **Exports:** Route Handlers validate and enqueue; the worker renders with bounded concurrency, re-encodes and decodes every file for format/dimension/alpha checks, and writes a deterministic ZIP plus SHA-256 manifest. The worker checks a cancel marker between files and never publishes a partial archive.
- **Localization:** stable `stringId` bindings keep source text on the layer and translations in the revision. Missing translations fall back to the source with explicit warnings, source edits mark reviewed rows stale without deleting them, RTL uses the browser's shaping/bidi pipeline plus the pinned Noto Sans Arabic fallback, and mirroring never flips device captures or logos. See [ADR-0011](./docs/adr/0011-localization-studio-and-rtl.md).
- **Releases and reuse:** releases own immutable revisions; duplication and restore-as-new never rewrite history. Each planned output has a dependency hash over the localized design, assets, fonts, renderer and specification version, so an explicit baseline can reuse only unchanged files after a worker checksum re-check. See [ADR-0012](./docs/adr/0012-release-history-and-local-projects.md).
- **Local-only projects:** `/local` stores documents and capture blobs in IndexedDB, renders and zips in the browser, and never uploads document/capture bytes. Portable store-only bundles validate schema, paths, sizes and CRCs; moving to cloud is an explicit, reviewed upload.
- **Public site:** the gallery, device pages and store reference render from the same template, device and specification modules as the product. Built-in sets are code-defined and immutable; administrator-published platform templates are stored as immutable database versions. SEO metadata, canonical URLs, a dynamic sitemap and `robots.txt` are included.
- **Administration:** `users.platform_role` grants the platform admin console. Store-specification drafts validate before publication; publish archives the previous version and rollback republishes an earlier version without rewriting it. Template, specification, device, role, content and support actions write append-only `audit_events`.
- **Private capture support access:** administrators see asset metadata only. Opening bytes requires a reason of at least ten characters, re-checks the admin role and writes the actor, workspace, reason, IP and user agent before returning a `no-store` response.
- **Public tools:** the dimension validator/resizer, image converter/compressor and mockup maker run in the browser. They reuse the store-specification registry and the shared renderer/device library; source files are not uploaded.
- **Security hardening:** unsafe Route Handler methods are same-origin checked, production responses carry CSP/HSTS/COOP/CORP headers, and auth/uploads/exports/AI have per-user operational rate limits. Export plans are bounded by file and pixel budgets; workers enforce wall-clock, memory and attempt limits. See the [production runbook](./docs/operations/production-runbook.md).
- **AI assistance:** provider-independent schemas and deterministic helpers live in `@appora/ai-core`; server-only adapters sit behind per-workspace consent, usage monitoring and bounded retries. Local-only projects never call server AI. See [ADR-0014](./docs/adr/0014-ai-provider-and-consent.md).
- **Advanced effects:** schema v2 adds mesh/pattern paints, image filters, redactions, feature callouts and pseudo-3D perspective, all rendered by the same shared draw path. Old documents migrate additively. See [ADR-0015](./docs/adr/0015-advanced-visual-effects.md).
- **Store publishing (optional):** `@appora/publish-core` builds a deterministic review plan from an immutable export, hashes it for confirmation, and runs Apple/Google screenshot-only adapters through durable per-target jobs. Credentials use server-only AES-256-GCM envelopes; live adapters are separately feature-flagged, default to mock mode and never submit an app for review. Manual ZIP export is independent. See [ADR-0016](./docs/adr/0016-sprint-13-store-publishing.md).
- **Operations:** `/api/health` checks database and storage, admin queue/AI monitors are available, and backup/restore scripts plus release, rollback, accessibility, browser-support and usability runbooks live under [`docs/operations`](./docs/operations).

### Environment

Copy `.env.example` to `.env` when you need to override defaults. The current sprint works without an environment file: it uses `AUTH_SECRET` development defaults, `.data/pglite` and private local storage. Set `DATABASE_URL` for PostgreSQL, `AUTH_SECRET` for a real deployment, and `APPORA_DATA_DIR` to relocate local data. Optional store publishing defaults to `PUBLISH_MODE=mock`; live mode requires `APPORA_PUBLISH_ENCRYPTION_KEY` (32-byte base64 or 64 hex characters) plus `APPLE_PUBLISH_ENABLED`/`GOOGLE_PUBLISH_ENABLED`. Validation lives in `apps/web/lib/env.ts` and `apps/worker/src/env.ts`; secrets are never included in client bundles.

### Local services

```bash
pnpm deps:up
# PostgreSQL  localhost:5432  appora / appora
# Redis       localhost:6379
# MinIO API   localhost:9000  console :9001
```

The app works locally with PGlite and the detached export worker. Start the Docker stack when you want the production-style BullMQ export path or are preparing a deployment.

---

## Testing and quality gates

- **Unit:** contracts, database migrations/constraints, design-document schema/migrations/token application, editor commands/history/theme bindings, artboard and panorama commands, responsive layout anchors/sizes/text fitting, device variants and inheritance, semantic capture resolution, localization catalogs/staleness/RTL resolution/localized captures/CSV-JSON import and validation, release comparison/semantic replacement/dependency hashes/portable-bundle validation, layer structure/grouping/guides, selection bounds/snapping/alignment, renderer coverage for every layer type and panorama slice offsets, device frame styles/presets/aspect checks, template catalog schema/render/compatibility checks, ZIP ordering, text wrapping and script detection, fixture asset mapping, studio store recovery, UI components.
- **Golden image:** worker output compared with committed goldens (`pixelmatch`, 0.5% baseline tolerance; exact dimensions).
- **Browser/worker parity:** Playwright renders each fixture through the web renderer and compares it with the worker-generated golden.
- **E2E:** public shell, theme persistence, dialog focus, studio editing/undo/export, layer add/rename/duplicate/delete/group, multi-select, resize/rotate handles, ruler guides, six-screen artboard sets, panorama shared layers, presentation mode, ordered ZIP export, device preset adaptation, variant overrides, capture-slot warnings, template gallery search/preview/instantiation, brand kit creation/application/token overrides, private template saving, asset folders/tags/duplicate detection, store validation/preview/export dialog, localization add-translate-review/search/import-reject/export-by-locale, RTL lab, release duplication/semantic capture replacement/revision restore, local-only ZIP export/bundle round-trip/corrupt bundle rejection, public template/device/store/tool discovery, sitemap/robots, non-admin redirect and API rejection, audited admin template/spec/device publishing, health/security headers, cross-origin rejection, skip-link landmarks, AI headline/sensitive-scan/consent, auth, workspace vertical slice, upload validation, cross-workspace ID substitution, stale revision conflict.
- **CI:** lint, type-check, unit tests, production build, worker goldens, Playwright.

Run the manual demos in the [Sprint 11 review](./docs/sprint-reviews/sprint-11.md) and [Sprint 12 review](./docs/sprint-reviews/sprint-12.md). Operational checks are in [`docs/operations`](./docs/operations).

---

## Current scope and limitations

Implemented through Sprint 12:

- pnpm/Turborepo monorepo, strict TypeScript, ESLint/Prettier, env validation, CI and Docker dependencies.
- Light/dark design system with buttons, inputs, dialogs, tooltips, menus, panels, toasts, alerts, skeletons and focus states.
- Public, auth, workspace, studio and admin route-group shells.
- Public landing page, searchable template gallery/details, device frame reference, source-backed store-size reference and local-only developer tools.
- Role-protected administration for template publishing, store specifications, device licensing metadata, users, exports, content, diagnostics and an append-only audit log.
- Engine-independent document schema, migration runner, command-based undo/redo and transaction grouping.
- Shared canvas renderer: text wrapping, custom fonts, RTL, rect/ellipse/line/arrow/icon shapes, solid/linear/radial/mesh gradients, reusable patterns, images with crop/masks/filters, redactions, feature callouts, pseudo-3D perspective, borders, shadows, device frames, groups and panorama clipping.
- Professional single-artboard editor: cursor-anchored wheel zoom, pan/fit, rulers, manual and smart guides, snapping, hover targeting, marquee and shift multi-select, drag/resize/rotate handles, inline on-canvas text editing, alignment/distribution and keyboard shortcuts.
- Layer tree with add, nested selection, inline rename, reorder, duplicate, delete, lock/hide and group/ungroup.
- Full typography, shape, image, device and callout inspectors plus gradient/stop, mesh, pattern, filter and perspective editors.
- Debounced autosave with local unsaved-draft recovery and conflict-safe reload.
- Ordered multi-artboard sets with live thumbnails, add/duplicate/duplicate-set/delete/reorder, artboard titles and fit-all presentation mode.
- Set-level shared layers and shared backgrounds, panorama coordinate space, per-artboard capture slots, batch capture mapping and ordered multi-screen ZIP export.
- Viewport-culled, debounced artboard thumbnail rendering and per-slice panorama rendering at exact boundaries.
- Curated original-vector device library (iPhone, Android phone, iPad, Android tablet) with realistic, minimal, clay and frameless presentations, versioned geometry, licensing metadata and portrait/landscape masks.
- Store presets separate from visual frames, device frame replacement that preserves captures, capture aspect validation and multiple device layers per artboard.
- Responsive layout engine with anchors, relative sizes, min/max bounds and text shrink-to-fit; device preset adaptation reflows instead of stretching.
- Device variants with explicit per-device overrides, inherited values and per-property or per-layer reset.
- Semantic capture slots by platform, device family and locale, with explicit missing-capture warnings and an assignment UI.
- Fourteen hand-authored and twenty-eight variant built-in multi-screen template sets, each with its own palette, categories, tags, device compatibility, published status and immutable version.
- Public gallery with search, category/style/device filters, full-set preview and a sign-up-to-project onboarding path.
- Original-vector public device pages with realistic, minimal, clay and frameless presentations, store-target mappings and licensing metadata.
- Store-size reference with accepted dimensions, source links, verification dates, alpha/format rules and administrator-published overrides.
- Free browser-local dimension validator/resizer, PNG/JPEG/WebP converter/compressor and shared-renderer device mockup maker.
- Platform administrator roles, audited template publishing, versioned store-specification publish/rollback and device metadata versions.
- Explicit, reasoned, audited support access to private captures without ambient workspace access.
- Dynamic sitemap, canonical metadata and a public/private robots policy.
- Template gallery with search, category/style/device filters, favorites, full-set canvas previews and related templates.
- Independent project instantiation from a template version with generated, workspace-owned sample captures and capture slots ready to replace.
- Private templates saved from the latest project revision, with draft/published status and workspace-scoped cloning.
- Brand kits with named colours, typography tokens, gradients, radii, logo/app-icon assets and font upload validation plus licence acknowledgement.
- Token-bound layers and artboards, one-click brand application with an impact preview, and automatic binding removal when a property is deliberately overridden.
- Asset library folders, tags, search, inline metadata editing, safe SVG sanitization/rasterization and workspace-scoped duplicate detection.
- Versioned App Store and Google Play specification registry with official sources, verification dates, accepted dimensions, orientation, count, format and transparency rules.
- Pre-export validation with blocking technical errors, actionable warnings and informational notes, including target size/aspect, counts, alpha, fonts, missing assets, captures, text fitting and synthetic captures.
- Storefront preview approximations for App Store and Google Play with screenshot order, orientation, feature graphic and light/dark approximation.
- Consent-gated AI panel: headline suggestions, stable-ID translation with reviewed-row preservation, on-device palette extraction/accessibility review, advisory sensitive-data detection with manual redaction, editable template alternatives and generated decorative backdrops with provenance.
- Provider-independent local/remote AI adapter with usage monitoring, bounded retries/timeouts and workspace-scoped consent; no core workflow depends on AI.
- Production hardening: same-origin mutation checks, CSP/HSTS/security headers, per-user auth/upload/export/AI limits, export file/pixel budgets, worker deadline/RSS/attempt limits, queue and AI monitoring, backup/restore scripts and release/incident/accessibility/browser-support runbooks.
- Export dialog for selected artboards and store targets with automatic/per-store PNG/JPEG format, quality, exact dimensions and file counts.
- Immutable export snapshots, BullMQ worker rendering, local worker fallback, progress, cancel, retry, bounded concurrency and crash-safe result files.
- Deterministic store/locale/target/artboard ZIP paths, sanitized filenames, manifest with specification versions and SHA-256 checksums, authorized download and 30-day storage retention.
- Decoded-output verification with Sharp (format, exact dimensions, no alpha, byte limits), bounded Chromium heap and per-job timeouts.
- Google Play feature graphics as dedicated 1024×500 artboards with size/alpha/format validation.
- Localization studio with stable string IDs, source/target translation table, search, missing/draft/stale/reviewed filters and live per-language canvas preview.
- Persian, Arabic, Pashto and mixed-bidi rendering with base direction, HarfBuzz shaping and a pinned Noto Sans Arabic fallback; script-aware wrapping, fitting estimates and visible overflow warnings.
- Optional RTL mirroring for text/shape layout, per-layer mirror opt-out and per-locale layer overrides; device captures and logos never mirror automatically.
- Locale-scoped capture slots with explicit layer binding, visible source fallback and blocking validation for missing required localized captures.
- Validated CSV/JSON translation import/export with stable IDs, row reports, duplicate-conflict rejection, spreadsheet formula protection and document-scoped glossary terms.
- Store-specific locale mappings and target × locale × artboard export planning with locale folders, manifest locale/store-locale entries and 54-file matrix coverage.
- Release creation/duplication/archive, notes, immutable checkpoints and thumbnail revision history with restore-as-new-revision semantics.
- Semantic capture replacement with impact preview across artboards, slots, device layers and locale bindings.
- Revision comparisons with changed capture/style/translation/structure indicators and affected artboard lists.
- Per-output dependency hashes and explicit baseline reuse that only copies unchanged files after a worker checksum re-check.
- Project export history with source release/revision, file counts, reuse counts, status, errors, downloads and retries.
- Guest/local-only projects at `/local` using IndexedDB document and capture storage, in-browser rendering and local ZIP export.
- Portable project bundles with schema/path/size/CRC validation and unrelated asset ID remapping on import.
- Explicit local-to-cloud migration with workspace/app selection, upload summary, re-validated captures and optional local cleanup.
- Auth.js credentials sign-in/sign-up, JWT sessions and protected dashboard routes.
- Workspaces, apps, projects, initial releases and immutable design revisions.
- Private PNG/JPEG/SVG uploads with signature/decode validation, safe SVG rasterization, thumbnails, metadata stripping and ownership-checked read/delete routes.
- Persisted starter project layout, debounced autosave, explicit save state, optimistic conflict handling and exact-size PNG export.
- Dashboard, apps, projects, assets and project studio pages with search, empty states and quick start.
- Browser render lab, RTL lab, worker CLI, BullMQ skeleton and golden-image fixtures.

Deferred deliberately:

- S3-compatible production storage, OIDC identity and production hardening — later sprints.
- Subscriptions, pricing, billing and payments are excluded from the product.

Known issues:

- Playwright Chromium must be installed separately for worker/e2e tests. This host also required system browser libraries and Fontconfig.
- The fixture studio at `/studio` still does not persist edits; use a real project studio for autosave.
- Local credentials are a development identity path. Production OIDC, account recovery and a production `AUTH_SECRET` must be configured before launch.
- Default local persistence is single-process PGlite. Set `DATABASE_URL` for multi-instance deployments.
- Native `100%` zoom on a 4K artboard can exceed available browser memory; preview uses a fit scale, exports are one artboard at a time.
- Batch store exports require the worker. Locally without Redis the Route Handler starts a detached worker process; production should run `pnpm dev:worker`/`start` against Redis and shared storage.
- Locale configuration, translations and glossary terms are revision-scoped. Workspace-level shared glossaries and translator accounts are later work. Automated translation is available through the consent-gated AI panel but remains deterministic and draft-only; human review is still required.
- Local-only projects are tied to a browser profile and can be evicted under storage pressure. Portable bundles are the recovery path; local mode is not complete offline support.
- Local-to-cloud migration is bounded to 200 captures per import and re-validates every capture through the normal upload pipeline.
- RTL mirroring uses the first artboard width for shared layers in multi-width panorama sets; per-locale variants can override individual layers.
- External store acceptance is outstanding: no App Store Connect or Play Console test accounts were used. Local validation is advisory and does not guarantee review approval.
- Store publishing ships in mock mode. Live Apple/Google adapters are separately feature-flagged and remain disabled until authorized test accounts, scopes and remote console verification are recorded. Live publishing cannot be treated as verified before that gate. Replace mode deletes reviewed screenshots and cannot be rolled back automatically; App Store Connect screenshot order must be checked in the console.
- AI defaults to a deterministic on-device provider. Remote provider quality/cost depends on the configured endpoint; sensitive-data detection is text/regex-advisory only and cannot read text baked into pixels.
- Variant previews live in the Devices panel; the main canvas edits the master document, and variant overrides are set in the inspector.
- Template sample captures are synthetic placeholders generated at instantiation; they are intentionally labelled and must be replaced with real app screenshots.
- Built-in template sets are code-defined and versioned with the release. Administrator-published platform templates add immutable database versions; existing projects keep the version they were created from.
- Platform administration requires `ADMIN_EMAILS`; there is no default administrator. Account recovery and production identity are still development-only.
- Public pages that read administrator-published content are dynamic, including the sitemap. The production CDN/caching runbook is in `docs/operations/production-runbook.md`; provider provisioning is an operator step.
- Custom font files are validated and served only to workspace members; the renderer still refuses to silently fall back if a required family has not loaded.
- Canvas shaping is verified in Chromium. Runtime capability detection and the supported-browser matrix are documented in `docs/operations/browser-support.md`; the full browser run still needs the reference host.
