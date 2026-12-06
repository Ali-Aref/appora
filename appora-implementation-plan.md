# Appora — Implementation Plan

**Document:** Product engineering roadmap and sprint backlog  
**Status:** Proposed implementation baseline  
**Product:** Appora — professional App Store and Google Play screenshot design studio  
**Scope:** Browser-based Next.js fullstack web application (single app plus background worker), design engine, templates, device assets, localization, rendering, publishing and developer workflows  
**Delivery model:** A website accessed at a public URL in modern browsers. No native desktop application, Electron/Tauri wrapper, installer, auto-updater or browser extension.  
**Explicitly excluded:** Subscriptions, pricing, billing, payment processing, plan enforcement and monetization logic

---

## 1. Product objective

Build a professional, browser-based web studio that allows mobile developers, designers and agencies to turn real app screenshots into polished, editable, store-ready marketing assets.

Appora is a **website, not a native or Electron desktop application**. Users open it at a public URL in a supported browser; there is no installer, no auto-updater and no OS-level client to ship. The editor is optimized for desktop-sized browser viewports, but it is still delivered as a responsive web application. All local persistence uses browser storage (IndexedDB) and the File System Access API where available, not native file-system integrations.

The primary workflow is:

> Create an app → import captures → choose a template → customize the design → adapt devices and languages → preview and validate → export → reuse for the next release.

The product should combine the ease of a template editor with precise visual editing, responsive design, reliable rendering and developer automation. It must not be a generic design tool with a few phone mockups added on top.

### 1.1 Product principles

- **Fast first success:** A developer should be able to produce a basic screenshot set in under five minutes after preparing source captures.
- **Professional results:** Templates are complete, editable design sets, with strong composition, typography and visual consistency.
- **Design once:** Shared styling and responsive rules reduce repeated work across devices, screenshots and locales.
- **Preserve real app UI:** Never silently stretch, invent or modify application captures in a misleading way. Require authentic platform- and locale-specific captures where appropriate.
- **Predictable export:** Accurate pixel sizes, stable rendering, clear validation, deterministic file naming and recoverable jobs.
- **Developer-first:** Support repeated releases, structured documents, batch processing and eventual automation.
- **Browser-only delivery:** Ship one responsive website. Do not introduce a native desktop client, Electron/Tauri shell, browser extension or per-OS packaging at any milestone.
- **Privacy by design:** Private assets by default, optional cloud processing, and an isolated browser-local workflow for confidential captures.
- **No billing dependencies:** Every product feature in this plan must be usable without implementing subscriptions or payment logic.

### 1.2 Target users

| Persona | Primary need |
| --- | --- |
| Independent mobile developer | Create polished screenshots quickly without hiring a designer |
| Mobile development team | Maintain consistent screenshots for frequent releases |
| Designer or ASO specialist | Precise editing, localization and controlled exports |
| Agency | Multiple client apps, shared brand kits, templates and repeatable workflows |

### 1.3 Release strategy and sprint cadence

This is a **proposed 15-sprint roadmap**, with a two-week planning baseline per sprint. Treat the cadence as a planning assumption rather than a deadline; the editor, rendering and localization work may require additional iterations, particularly for a solo developer. Sprint gates, not dates, determine progression. Split a sprint if its critical acceptance criteria cannot be delivered to a high standard.

| Milestone | Sprints | Result |
| --- | --- | --- |
| M0 — Technical feasibility | 1 | Design system and renderer architecture validated |
| M1 — Working editor | 2–5 | Real projects, visual editing, panoramas and device variants |
| M2 — Production workflow | 6–9 | Templates, brand kits, store-ready exports, localization and release workflows |
| M3 — Public v1.0 | 10–11 | Administration, public website, privacy, accessibility and production hardening |
| M4 — Advanced studio | 12 | Optional AI-assisted and advanced visual workflows |
| M5 — Publishing & automation | 13–14 | Store APIs, CLI, CI/CD and MCP |
| M6 — Teams & expansion | 15 | Collaboration and additional marketing assets |

A two-week baseline implies approximately 30 weeks of sprint work, not a staffing estimate or guaranteed completion date. Template design, user testing, integration account setup and asset licensing can proceed in parallel where resources permit.

### 1.4 Sprint execution rules

1. Start each sprint from an accepted, tagged revision of the previous sprint.
2. Implement only the agreed sprint scope; keep incomplete future features behind feature flags or out of the visible UI.
3. Deliver an end-to-end usable increment, not a collection of disconnected UI mockups.
4. Use real persisted data for every completed user-facing feature. Seed data is permitted only as explicitly labeled demo content.
5. Update database migrations, schema versions, automated tests and documentation within the same sprint.
6. Deploy each increment to a staging environment or provide a reproducible local preview. Include seeded demo projects and test fixtures.
7. Complete the sprint review checklist, perform the manual demo and record pass/fail results. Do not mark the sprint complete if a blocking test fails.
8. Fix regressions before beginning the next sprint. Carry forward only documented, non-blocking issues.

---

## 2. Scope and feature priorities

| Capability | First usable increment | Target maturity |
| --- | --- | --- |
| Design system, application shell | S1 | S11 |
| Authentication, workspace, project, uploads | S2 | S11 |
| Canvas, layers, typography, images, shapes | S3 | S11 |
| Artboards and panoramas | S4 | S11 |
| Device frames, responsive design, overrides | S5 | S11 |
| Template gallery and brand kits | S6 | S10–11 |
| Store presets, preview, export and validation | S7 | S11 |
| Manual localization and RTL | S8 | S11 |
| Release management and local-only mode | S9 | S11 |
| Public site, administration, developer utilities | S10 | S11 / S15 |
| Production security, accessibility, performance | All sprints | S11 |
| AI assistance, advanced effects and mockups | S12 | S12 onward |
| App Store Connect and Google Play publishing | S13 | S13 onward |
| REST API, CLI, Fastlane, Maestro, CI/CD, MCP | S14 | S14 onward |
| Teams, approvals, additional assets | S15 | S15 onward |

### Version 1.0 boundary

Sprints 1–11 constitute the public release baseline. AI, external publishing, public automation interfaces and real-time collaboration are not blockers for v1.0. Manual export must work independently of every external provider.

---

## 3. Technical architecture

### 3.1 Proposed technology stack

The stack below is a recommendation, not an already approved requirement. Lock exact supported versions after the feasibility sprint and record changes in architecture decision records (ADRs).

| Area | Proposed technology |
| --- | --- |
| Monorepo | pnpm workspaces + Turborepo |
| Web app / public website | Next.js (App Router) fullstack application: React Server Components, client components for the studio, TypeScript strict mode |
| Server layer | Next.js Route Handlers, Server Actions and server-only modules on the Node.js runtime; no separate backend service |
| UI | Tailwind CSS, shadcn/ui, Radix UI, Lucide icons |
| Client state | Zustand + Immer for editor state; TanStack Query for server state |
| Design rendering | Konva.js + react-konva as the initial candidate; evaluate alternatives in S1 |
| Shared contracts | Zod schemas, TypeScript types, OpenAPI for HTTP interfaces |
| Database | PostgreSQL + Drizzle ORM and versioned SQL migrations |
| Object storage | S3-compatible private bucket(s); local MinIO or equivalent for development |
| Background jobs | Redis + BullMQ; jobs are enqueued by the Next.js server layer and consumed by a separate long-running worker process |
| Worker | BullMQ consumer plus isolated headless Chromium / Playwright rendering and ZIP packaging; no public HTTP API |
| Local persistence | IndexedDB, with explicit project file import/export |
| Image pipeline | Sharp in the worker; browser-side image decoding and canvas for local operations |
| Authentication | Auth.js (NextAuth) with a managed OIDC provider or an established identity provider; choose in S1 |
| Testing | Vitest, React Testing Library, Playwright, visual regression fixtures |
| Delivery | Docker, CI, staging deployment, production CDN/TLS, structured logging; Next.js app and worker deployed as separate processes |
| Product delivery | One website served to modern browsers; no Electron, Tauri, native shell, installer, auto-updater or browser extension |

**Tooling rule — pnpm only:** This repository uses **pnpm** exclusively. Do not use `npm`, `npx` (except where a tool is explicitly documented as a one-off external command), `yarn`, or any other package manager for installing dependencies, adding packages, running workspace scripts or generating lockfiles. Commit `pnpm-lock.yaml`, keep the `packageManager` field pinned, and run workspace scripts through `pnpm` or `pnpm --filter <workspace> <script>`. CI must use pnpm with a frozen lockfile.

The product is one Next.js fullstack application plus one background worker deployment. All HTTP endpoints, application logic, authorization and persistence live within the Next.js app; the worker exists only because BullMQ consumers and headless Chromium must run outside request/response lifetimes and cannot rely on serverless execution limits. The worker has no public HTTP API and shares the same `packages/database`, `packages/renderer` and `packages/contracts` code. Avoid microservices until there is an observed operational need. Do not serialize Konva objects as the durable project format; use an engine-independent document schema.

Deployment constraint: use the Node.js runtime for routes that touch the database, object storage, sessions or the queue. Do not attempt long exports, image processing or Chromium rendering inside a Route Handler or Server Action; validate, persist a snapshot and enqueue a job instead. If the Next.js app is hosted on a serverless platform, the worker must still run on a long-lived container or worker service.

### 3.2 Repository structure

```text
appora/
├── apps/
│   ├── web/                    # Next.js fullstack: public site, dashboard, studio, admin routes
│   │                           # Route Handlers and Server Actions; no separate API app
│   └── worker/                 # BullMQ consumer, headless rendering and ZIP packaging
│                               # Long-running process; no public HTTP API
├── packages/
│   ├── ui/                     # Shared design system
│   ├── contracts/              # API and domain Zod schemas
│   ├── design-document/        # Versioned document schema and migrations
│   ├── editor-core/            # Commands, selection, history, snapping
│   ├── layout-engine/          # Device/locale layout and override resolution
│   ├── renderer/               # Shared browser/worker rendering implementation
│   ├── device-library/         # Device definitions, masks and asset references
│   ├── template-engine/        # Template instantiation and token substitution
│   ├── store-specifications/   # Platform registry and validators
│   ├── localization/          # Locale mapping, strings and text fitting
│   ├── export-engine/          # Export job contracts, names, manifests
│   ├── database/              # Schema and migrations
│   └── test-fixtures/          # Synthetic app screenshots and golden documents
├── docs/
│   ├── adr/
│   ├── sprint-reviews/
│   └── implementation-plan.md
├── infra/
├── pnpm-workspace.yaml
└── turbo.json
```

Create packages only when their owning sprint needs them. Use workspace dependencies and explicit interfaces rather than empty architecture scaffolding.

### 3.3 Runtime design

```mermaid
flowchart TD
  U[Next.js web app: UI and editor] --> E[Editor core and shared renderer]
  E --> L[IndexedDB local drafts and optional local-only projects]
  U --> A[Next.js server layer<br/>Route Handlers and Server Actions]
  A --> P[(PostgreSQL)]
  U -->|Authorized signed uploads| S[(Private object storage)]
  A --> S
  A --> Q[Redis / BullMQ]
  Q --> W[Worker process<br/>BullMQ consumer]
  W --> R[Shared renderer and layout engine]
  R --> S
  W --> V[Validation and ZIP packaging]
  V --> S
  W --> P
  U -->|Job status and authorized downloads| A
  A -. later .-> I[Store and AI integration adapters]
```

The browser renderer provides editing and local exports; the worker handles larger exports. Both resolve the same immutable design snapshot, fonts, assets, device definitions and specification versions. The Next.js server layer owns authentication, authorization, persistence, signed uploads/downloads and job enqueueing; it never performs long-running rendering inline. Never trust a client-provided workspace ID, asset URL or renderer output for authorization.

### 3.4 Design document contract

A screenshot project is a versioned design document rather than a folder of flattened images. Begin with a minimal schema in S1 and add features through explicit schema migrations.

| Concept | Required behavior |
| --- | --- |
| Document | Stable ID, schema version, revision, ordered artboards, shared layers, tokens and asset bindings |
| Artboard | Logical canvas size, orientation, background, ordering and per-artboard layers |
| Layer | Stable ID, type, transforms, z-order, style, visibility, lock state and optional parent ID |
| Device layer | Frame ID/version, capture binding, fit/crop, clipping mask, orientation and transforms |
| Capture slot | Semantic name such as `dashboard`, with platform/device/locale-specific asset bindings |
| Text layer | Stable string ID, typography, alignment, text direction and fitting policy |
| Layout constraints | Anchors, relative dimensions, fixed values, min/max bounds and responsive rules |
| Overrides | Per-device, per-locale, combined variant and individual artboard overrides |
| Tokens | Brand colors, typography, shadows, radii and reusable styles |
| Panoramic layer | Group-level coordinates and clipping to each ordered artboard's output boundary |

Illustrative contract (not final API or production schema):

```ts
type DesignDocument = {
  schemaVersion: number;
  id: string;
  revision: number;
  artboards: Artboard[];
  sharedLayers: Layer[];
  tokens: BrandTokens;
  captureSlots: CaptureSlot[];
  strings: LocalizedString[];
  variants: VariantOverride[];
};
```

Required resolution order: base design → selected brand tokens → target layout rules → device overrides → locale overrides → combined device/locale overrides. Individual layer/artboard overrides must have a documented scope and take precedence over inherited defaults at the relevant level. Resolve conflicts predictably and display inherited/overridden status in the UI. Never silently flatten a master design to produce variants.

### 3.5 Persistence and core entities

| Entity | Purpose |
| --- | --- |
| User / Workspace / Membership | Identity, ownership and authorization |
| App | App name, icon, category, platform identifiers and target devices |
| Project / Release | Design project and reusable version-specific state |
| DesignRevision | Immutable snapshot, schema version, author, timestamps and parent revision |
| Asset / CaptureBinding | Private original files, metadata and semantic screenshot slots |
| BrandKit | Versioned brand tokens, logos, fonts and reusable styles |
| Template / TemplateVersion | Published editable design documents and template metadata |
| DeviceFrame / DeviceFrameVersion | Licensed visual frame, screen mask, screen geometry and supported orientations |
| StoreSpecification / Version | Platform rules, target sizes, limits, source references and verification date |
| Translation | Localized values, source revision, review status and locale mapping |
| ExportJob / ExportFile | Immutable input snapshot, status, outputs, checksums and manifest |
| StoreConnection / PublishJob | Encrypted credentials references, destinations and publishing progress |
| AuditEvent | Security-sensitive actions and operational traceability |

Persist large binary assets in object storage; use PostgreSQL JSONB for document snapshots and relational columns for ownership, metadata and indexing. Layers and artboards are document nodes, not necessarily separate database rows. Define retention and deletion policies for snapshots and export files. Migrations must preserve old projects.

### 3.6 API conventions (Next.js Route Handlers)

All HTTP endpoints are Next.js Route Handlers under `app/api/v1/...`, using authenticated sessions or scoped automation tokens, consistent validation/error contracts and explicit workspace/project scoping. Exact routes may evolve with ADRs.

Server Actions may handle internal UI mutations such as form submissions, but they are not a public API. Every Server Action and Route Handler must call the same server-only authorization, validation and persistence layer. Do not duplicate ownership checks per route. CLI, CI, webhooks and MCP clients use the versioned HTTP API, never Server Actions.

Route Handlers that touch PostgreSQL, object storage, sessions or BullMQ must run on the Node.js runtime. They validate input, create an immutable job snapshot and enqueue work; they must not render images, run Chromium or process large archives inline.

```text
app/api/v1/workspaces/route.ts
app/api/v1/apps/route.ts
app/api/v1/projects/route.ts
app/api/v1/projects/[id]/releases/route.ts
app/api/v1/releases/[id]/document/route.ts
app/api/v1/releases/[id]/revisions/route.ts
app/api/v1/assets/uploads/route.ts
app/api/v1/templates/route.ts
app/api/v1/device-frames/route.ts
app/api/v1/brand-kits/route.ts
app/api/v1/store-specifications/route.ts
app/api/v1/releases/[id]/translations/route.ts
app/api/v1/exports/route.ts
app/api/v1/exports/[id]/route.ts
app/api/v1/store-connections/route.ts      # S13
app/api/v1/publish-jobs/route.ts           # S13
```

Use optimistic concurrency or equivalent revision checks on document saves; return a conflict rather than silently overwriting a newer edit. All writes that can be retried must have safe retry semantics; export and publish operations require idempotency keys and audit metadata.

---

## 4. UX and design system

### 4.1 Visual direction

Build a refined creative workspace with neutral surroundings so users' artwork remains the focal point. Use a proposed restrained indigo accent, Geist or Inter typography, Lucide icons, thin borders, subtle shadows and functional motion. The product name is Appora; the palette is not finalized.

| Token | Initial proposal |
| --- | --- |
| Canvas (light) | `#FAFAFA` / neutral gray editor workspace |
| Surface (light) | `#FFFFFF` |
| Text (light) | `#171717` |
| Border (light) | `#E4E4E7` |
| Primary accent | `#4F46E5` |
| Radius | 6–12 px for most UI controls |
| Theme | Light and dark, tested contrast and focus states |

Avoid generic AI-generated-looking dashboards, oversized cards, busy gradients, excessive rounding and ornamental animation. Design editor interactions and empty/loading/error states as carefully as the marketing site.

### 4.2 Screen inventory

| Area | Screens |
| --- | --- |
| Public | Home, template gallery, template details, showcases, device library, size guide, tools, docs, privacy, support, authentication |
| Workspace | Dashboard, apps, app details, projects, release history, brand kits, asset library, exports, account/workspace settings |
| Studio | Quick-start wizard, visual editor, device variant selector, localization table, store preview, validation panel, export dialog, revision recovery |
| Administration | Overview, template/version publishing, device frame management, specification registry, assets, user/workspace administration, export monitoring, content and audit logs |
| Later integrations | Store connections, publish review, API credentials, automation runs, team members, comments, approvals |

### 4.3 Editor layout and interaction rules

- **Top bar:** breadcrumb, project/release, undo/redo, device and locale selector, save status, preview and export.
- **Left rail:** templates, devices, text, elements, backgrounds, assets; layer tree with selection/visibility/locking controls.
- **Center:** pan/zoom canvas with multiple ordered artboards, guides and panorama boundaries.
- **Right inspector:** context-specific typography, sizing, transforms, alignment, effects, layout rules and override controls.
- **Bottom strip:** screenshot thumbnails, ordering, add/duplicate/remove and zoom controls.
- Progressive disclosure: a quick template workflow for beginners and an advanced editor for experienced users; both operate on the same document.
- Keyboard shortcuts, clear focus indicators, accessible names, contextual menus, visible progress and recoverable errors.
- The full editor targets desktop-sized browser viewports first, because a precise canvas needs space. Public pages and the dashboard are responsive. Mobile browsers may offer limited preview/basic controls until a dedicated touch UX is implemented; do not pretend a desktop-optimized canvas is mobile-ready. This is a viewport strategy for one website, not a separate desktop client.

### 4.4 Template design requirements

Templates must be multi-screen, editable, licensed for intended commercial use, and built with genuine layout constraints and reusable brand tokens. Every published template has thumbnails, a complete preview, device compatibility metadata and sample captures that can be replaced.

Initial target: 40–60 distinct high-quality template sets by v1.0, including finance, productivity, business, fitness, education, e-commerce, travel, social, entertainment, games, food delivery, utility and AI apps. Count sets, not minor color variations. Release a smaller library only as an explicitly approved scope change, never as a hidden shortfall.

---

## 5. Sprint backlog

**How to read:** Each sprint contains a goal, implementation tasks, acceptance tests and a manual demo. Acceptance criteria are requirements for the sprint, not claims that the features already work. Every sprint inherits the general definition of done in Section 6.

### Sprint 01 — Foundation, design system and rendering proof of concept

**Goal:** Validate the hard technical decisions before investing in the full editor.

**Dependencies:** None.

#### Implementation tasks

- [ ] S01-01 — Initialize monorepo with one Next.js App Router fullstack app, a worker skeleton, strict TypeScript, lint/format rules, environment validation, CI and reproducible local development with Docker dependencies (PostgreSQL, Redis, object storage).
- [ ] S01-02 — Define UI tokens, light/dark themes and reusable buttons, inputs, dialogs, tooltips, menus, panels, toasts, skeletons and keyboard focus styles.
- [ ] S01-03 — Build the Next.js application shell and studio wireframe: route groups for public, auth, dashboard, studio and admin; responsive marketing/dashboard shell; editor layout optimized for desktop-sized browser viewports.
- [ ] S01-04 — Design initial engine-independent document schema, validation, serialization, schema migration strategy and command/history interfaces.
- [ ] S01-05 — Spike Konva or alternatives against layer transforms, masks, gradients, large images, text wrapping, custom fonts, mixed-direction RTL text and panorama clipping.
- [ ] S01-06 — Prototype browser and headless worker output from the same document. Test one phone, one tablet and one panorama at full output size. Establish visual-diff tolerance and record resource usage.
- [ ] S01-07 — Decide rendering engine, Next.js authentication/session approach (for example Auth.js), server/client boundaries, asset storage boundaries and worker isolation in ADRs. Record unresolved risks and mitigation plans.

#### Acceptance tests

- [ ] A clean checkout starts using documented commands; lint, type-check, tests and build pass in CI.
- [ ] Design system supports light/dark themes, keyboard focus and common component states.
- [ ] A fixture document containing text, a shape, capture and device mask renders at exact target dimensions in browser and worker.
- [ ] Browser and worker pass agreed visual regression thresholds; fonts are loaded before rendering, without silent fallback.
- [ ] Arabic/Persian/Pashto shaping, bidi behavior and clipping are investigated; any failure has a concrete technical solution or blocks the renderer decision.
- [ ] Large-image/panorama memory and render-time measurements are recorded; a safe export strategy is selected.

**Sprint demo:** Open the studio prototype, move a test element, change text, render the fixture in browser and worker, compare images and show the theme switch.

**Deliverable:** Tagged S01 staging build, design-system preview, engine spike, ADRs and baseline golden-image fixtures. **Gate M0:** Do not proceed until a viable renderer and text pipeline are selected.

---

### Sprint 02 — Authentication, workspaces, apps and first persisted export

**Goal:** Deliver a real vertical slice from account creation to a downloadable screenshot.

**Dependencies:** S01.

#### Implementation tasks

- [x] S02-01 — Implement authentication/session handling in the Next.js app, including sign-in/sign-out, protected route groups, middleware/redirects and account recovery as supported by the selected identity provider.
- [x] S02-02 — Implement a server-only authorization and data-access layer, then workspace ownership, app creation, project creation, initial release and app/project listing, rename, duplicate and delete operations through Route Handlers and Server Actions.
- [x] S02-03 — Build polished dashboard and app/project pages using Server Components for reads and client components for interaction, with search, empty states and quick-start flow.
- [x] S02-04 — Implement drag/drop and file picker for PNG/JPEG captures; detect dimensions, create thumbnails, validate MIME/signatures and enforce safe upload limits.
- [x] S02-05 — Implement authorized asset upload through a Next.js Route Handler, completion, private read URLs, object ownership and asset deletion policy.
- [x] S02-06 — Create one editable starter layout with a headline, background, capture slot and simple phone frame. Load it using the persisted document contract.
- [x] S02-07 — Implement autosave, explicit save state and revision conflict handling. Create a basic client PNG export for one supported size and an actual download action.

#### Acceptance tests

- [ ] Sign in, create an app and project, upload a capture, edit the starter headline and export a non-empty PNG at the selected resolution.
- [ ] Refresh or sign in again and reopen the saved project with the original capture and edits intact.
- [ ] A user cannot read, mutate or download another workspace's app, document, upload or asset by changing IDs, whether the request goes through a Route Handler or a Server Action.
- [ ] A malformed or oversized upload is rejected with a useful message; a failed network upload can be retried without corrupting the project.
- [ ] A stale document revision cannot silently overwrite a newer revision; unsaved/error states are visible.

**Sprint demo:** Create a new account/project, upload a real or synthetic app capture, customize the starter layout, refresh and export.

**Deliverable:** First usable cloud-backed screenshot generator with one editable layout. Record known limitations in the staging release notes.

---

### Sprint 03 — Professional single-artboard visual editor

**Goal:** Build the core editing experience and document-command foundation.

**Dependencies:** S02.

#### Implementation tasks

- [x] S03-01 — Implement canvas pan/zoom, fit to view, selection handles, drag, resize, rotate, multi-select and pointer/keyboard interactions.
- [x] S03-02 — Implement layer tree: add, rename, reorder, duplicate, group/ungroup, lock/hide, delete and nested selection.
- [x] S03-03 — Implement text editing and typography inspector: family, weight, size, line height, letter spacing, color, alignment and bounded wrapping.
- [x] S03-04 — Implement shapes, lines, arrows, icons, solid/linear/radial gradients, opacity, border and basic shadows.
- [x] S03-05 — Implement images: crop, fit/fill, rotate, replace, masks and opacity; sanitize user-uploaded SVG or rasterize through a safe pipeline.
- [x] S03-06 — Add rulers, alignment/distribution, snapping, guides, shortcuts, copy/paste and context menus.
- [x] S03-07 — Implement command-based undo/redo, transaction grouping for continuous dragging, autosave debouncing and unsaved recovery.
- [x] S03-08 — Add rendering tests for every supported layer type and transform combination; optimize preview thumbnails and avoid large main-thread blocking operations.

#### Acceptance tests

- [x] Create a complete screenshot from blank canvas with text, shape, device/capture and decorative images without modifying code.
- [x] Keyboard and pointer operations work; a locked layer cannot be moved; hidden layers do not appear in export.
- [x] Undo/redo correctly restores add/delete/reorder/transform/group changes; one drag gesture is one undo transaction.
- [x] The property inspector, layer tree and canvas selection remain consistent.
- [x] Replacing a capture preserves intended frame geometry, crop policy and unrelated styling.
- [x] The exported output matches the stored design within the established visual-diff tolerance, including gradients, masks and custom font fixtures.

**Sprint demo:** Recreate one polished app marketing image from scratch, edit layers, align elements, undo changes and export.

**Deliverable:** Stable single-artboard editor with real editing and persistence, not static inspector controls.

---

### Sprint 04 — Multi-artboard sets and panoramic editing

**Goal:** Make the editor screenshot-set oriented rather than single-image oriented.

**Dependencies:** S03.

#### Implementation tasks

- [x] S04-01 — Add multiple ordered artboards, thumbnails, add/duplicate/remove/reorder operations, artboard titles and selection navigation.
- [x] S04-02 — Implement independent versus set-level shared layers, shared backgrounds and bulk style changes.
- [x] S04-03 — Define panoramic coordinate space, artboard boundaries, layer ownership and clipping semantics; implement objects crossing artboard boundaries.
- [x] S04-04 — Render panorama slices independently at exact boundaries, using tiled/region rendering where needed to avoid oversized canvases.
- [x] S04-05 — Add per-artboard capture slots, batch import mapping, duplicate sets and presentation/fit-all mode.
- [x] S04-06 — Improve multi-artboard rendering performance with viewport culling or equivalent optimizations and thumbnail regeneration.

#### Acceptance tests

- [x] Create and reorder a six-screen set, duplicate an artboard and replace its capture without changing neighboring artboards.
- [x] A shared background or decorative element spans at least three artboards and remains continuous across adjacent exported edges within the agreed pixel tolerance.
- [x] Changing a shared style updates intended artboards; an individual override remains intact.
- [x] Undo/redo and autosave work across artboard creation, reordering and shared-layer modifications.
- [x] Exported files appear in the visible artboard order, with no gaps, off-by-one clipping or extra transparent margins.

**Sprint demo:** Design a five-screen panoramic sequence, move a device across two boundaries, export each image and place the outputs side by side to verify continuity.

**Deliverable:** Multi-screen visual editor with panorama support.

---

### Sprint 05 — Device frame library and responsive layout engine

**Goal:** Adapt designs to target device families without manually rebuilding each set.

**Dependencies:** S04.

#### Implementation tasks

- [x] S05-01 — Define versioned device frame geometry, clipping masks, cutouts, screen dimensions, asset licensing metadata and supported orientations.
- [x] S05-02 — Build a curated initial iPhone, Android phone, iPad and Android tablet frame library with realistic, minimal, clay and frameless options where available.
- [x] S05-03 — Implement device replacement, frame colors, orientation, capture fit and validated capture aspect ratio; support multiple device layers per artboard.
- [x] S05-04 — Implement responsive constraints, anchors, logical coordinates, relative sizes, min/max bounds and text-fitting rules.
- [x] S05-05 — Implement device variant generation and explicit per-device overrides with reset-to-inherited behavior.
- [x] S05-06 — Implement semantic capture slot mapping by device/platform/locale; provide explicit missing-capture warnings and assignment UI.
- [x] S05-07 — Add device presets and test layout fixtures across portrait, landscape, phone and tablet aspect ratios. Store presets are distinct from visual device frame definitions.

#### Acceptance tests

- [x] Change a master design from iPhone to Android and tablet; text, device placement and backgrounds reflow rather than stretch.
- [x] Replace the visual frame without losing the source capture binding or corrupting the design.
- [x] Change master typography; variants inherit it except where a user has set an explicit override.
- [x] A tablet override survives master edits; resetting it restores the resolved inherited layout.
- [x] A missing Android or tablet capture is flagged, not silently substituted with a misleading iOS capture.
- [x] Portrait and landscape output dimensions and device masks are correct; no unauthorized frame assets are included.

**Sprint demo:** Design a phone set once, adapt it to Android and iPad, assign authentic captures, override the tablet layout and switch between variants.

**Deliverable:** Responsive cross-device screenshot design engine. **Gate M1:** The core editor must be stable enough to create reusable templates on top of it.

---

### Sprint 06 — Template marketplace-style gallery and brand kits

**Goal:** Make excellent design achievable for a developer with no graphic design experience. No marketplace payments or sales.

**Dependencies:** S05.

#### Implementation tasks

- [x] S06-01 — Implement template metadata, versioning, categories, tags, device compatibility and published/draft status; instantiate independent project copies from immutable template versions.
- [x] S06-02 — Build template gallery, search, category/style/device filters, favorites, full-set previews and related templates.
- [x] S06-03 — Create 12–20 initial distinct multi-screen template sets using the production editor and responsive engine. Begin parallel design production toward 40–60 sets by S10–11.
- [x] S06-04 — Implement brand kits with named colors, typography, logo/app icon, gradients and style tokens; add uploaded font validation and license acknowledgment.
- [x] S06-05 — Implement one-click brand application, palette switching, bulk styling and preview before applying destructive changes.
- [x] S06-06 — Implement reusable asset library with folders/tags/search, thumbnails, drag/drop, safe SVG handling and duplicate detection within authorized scope.
- [x] S06-07 — Implement private custom templates saved from a project; ensure template cloning never exposes another workspace's private assets.

#### Acceptance tests

- [x] Browse and filter templates, preview a complete set, create a project from one and replace every sample capture with uploaded assets.
- [x] A template remains unchanged after its instantiated project is edited; the original version is still available for existing projects.
- [x] Apply a brand kit to six artboards and verify all token-bound elements update while deliberate local overrides are preserved.
- [x] Save an existing project as a private template and use it in another authorized project.
- [x] All published templates pass automated schema, render and compatibility checks, plus human visual review and licensing review.
- [x] A new user can get from uploaded captures to an editable polished design without learning the advanced inspector.

**Sprint demo:** Start with a finance or productivity template, apply a custom brand, replace captures, adjust the layout and save a personal template.

**Deliverable:** Polished template-first workflow, asset library, brand kits and at least 12–20 reviewed template sets.

---

### Sprint 07 — Store validation, preview and reliable production exports

**Goal:** Produce trustworthy downloadable assets for real App Store and Google Play submissions.

**Dependencies:** S06.

#### Implementation tasks

- [x] S07-01 — Create versioned store specification registry with source links, verification dates, accepted dimensions, orientations, formats, transparency rules, counts and device/locale mapping. Verify against current official Apple and Google documentation during implementation; do not assume earlier example sizes are mandatory.
- [x] S07-02 — Implement pre-export validation with severity levels: technical blockers, actionable design warnings and informational notes. Validate target compatibility, counts, format, dimensions, alpha channel, text overflow and capture assignments.
- [x] S07-03 — Build realistic App Store/Google Play preview modes with product page, screenshot order, light/dark approximation and relevant orientation/device variants.
- [x] S07-04 — Build export dialog for selected artboards/devices, individual PNG/JPEG, quality selection, output format restrictions, exact pixel dimensions and clear file counts.
- [x] S07-05 — Implement the export job pipeline: a Next.js Route Handler validates and enqueues an immutable document/asset/font/specification snapshot; a BullMQ consumer in the worker renders with progress, cancel, retry, deduplication and bounded concurrency.
- [x] S07-06 — Implement deterministic ZIP structure, filename sanitization, output manifest (order, locale, dimensions, specification version and checksums), storage retention and authorized download through a Next.js Route Handler.
- [x] S07-07 — Validate final decoded output files, not only design settings. Add worker memory limits, timeouts, image decode safeguards and crash recovery.
- [x] S07-08 — Add Google Play feature graphic output (verify current required dimensions and rules), with a dedicated artboard type.

#### Acceptance tests

- [x] Export a six-screen design for iPhone, Android phone and tablet; verify the requested variant count, exact sizes, file order, manifest and checksums.
- [x] Unsupported image dimensions, illegal transparency/format or screenshot counts trigger blocking errors; text overflow and uncertain content issues are clearly identified.
- [x] A worker restart or transient failure does not lose the job; retry is safe and the completed ZIP contains no duplicate output files.
- [x] Canceling an export stops remaining work and does not present an incomplete ZIP as complete.
- [x] Preview accurately represents screenshot order and aspect ratio; label storefront simulations as approximations rather than a guarantee of review approval.
- [x] Where test developer accounts are available, manually upload sample exports into non-production/test listings to confirm acceptance. Otherwise record that external verification is outstanding; do not claim store acceptance.

**Sprint demo:** Select devices, validate a deliberately broken design, fix it, preview the storefront and export a ZIP. Inspect the files with an independent image metadata tool.

**Deliverable:** Store-ready export pipeline with reproducible batch rendering and validation.

---

### Sprint 08 — Localization studio and RTL rendering

**Goal:** Manage and export multilingual screenshot sets without duplicating whole projects.

**Dependencies:** S07 and S01 text pipeline feasibility.

#### Implementation tasks

- [x] S08-01 — Implement language and locale configuration, stable string IDs, source language, store-specific locale mapping and translation review status.
- [x] S08-02 — Build translation table with source/target values, missing/stale filters, per-language preview and search.
- [x] S08-03 — Implement proper RTL shaping, bidi text, alignment, direction, mixed numbers, localized font fallback and script-aware wrapping/fitting.
- [x] S08-04 — Implement localized capture assignment and explicit fallback rules. Never hide a missing required localized capture.
- [x] S08-05 — Add per-locale layout overrides and optional mirroring of appropriate layout elements; do not automatically mirror device captures or logos.
- [x] S08-06 — Add validated CSV/JSON translation import/export with clear conflict handling and safe spreadsheet escaping on CSV export.
- [x] S08-07 — Extend store previews, validation, batch jobs and ZIP structure to device × locale combinations. Add translation glossary storage; automated translation follows in S12.

#### Acceptance tests

- [x] Create English, German and Persian or Arabic variants; include Pashto and mixed-direction fixtures in automated rendering tests.
- [x] Long translations either fit according to explicit rules or trigger visible overflow; text must not be silently clipped.
- [x] Arabic/Persian/Pashto letters render joined correctly; numbers and punctuation have expected bidi order in editor and worker exports.
- [x] Update source text; previously reviewed translations are marked stale without deleting translator edits.
- [x] Import and export a translation file, preserving stable IDs and rejecting malformed or unknown entries with a clear report.
- [x] Export six artboards × three devices × three locales = 54 images (when all combinations are valid); verify files, localized captures and locale directory mappings.

**Sprint demo:** Translate a complete set to German and Persian, assign locale-specific captures, resolve an overflow warning and export all variants in one ZIP.

**Deliverable:** Manual localization studio with production-grade RTL and bulk multilingual exports.

---

### Sprint 09 — Release management, revision history and local-only projects

**Goal:** Support repeated app releases and confidential screenshot workflows.

**Dependencies:** S08.

#### Implementation tasks

- [x] S09-01 — Implement app release creation, duplication, archive, release notes, immutable checkpoints and revision history with thumbnails and restore-as-new-revision.
- [x] S09-02 — Implement semantic capture replacement across affected artboards and device/locale bindings; show impact preview and allow scoped replacement.
- [x] S09-03 — Implement release comparisons, changed-capture/style/translation indicators and regeneration of only affected outputs using dependency hashes.
- [x] S09-04 — Build export history with source release, snapshot, target selections, job status and available download/retry actions.
- [x] S09-05 — Implement guest/local-only projects with IndexedDB, local capture blobs, local rendering and local ZIP export. Do not upload documents, captures or derived content to cloud/AI services in this mode.
- [x] S09-06 — Add portable project bundle import/export, schema validation, asset integrity verification, safe archive extraction and clear warnings about local storage limits or eviction.
- [x] S09-07 — Implement optional explicit migration from local project to cloud project with a clear user confirmation of what is uploaded.

#### Acceptance tests

- [x] Duplicate release 1.0 as 1.1, replace the dashboard screenshot in one semantic slot and verify affected designs update while 1.0 remains unchanged.
- [x] Restore an older revision as a new revision without deleting history; previous export snapshots remain identifiable.
- [x] Regenerate selected changed outputs; unchanged outputs are reused only when document, assets, fonts, renderer and spec hashes match.
- [x] Create and export a local-only project; network inspection confirms captures, document content and derived artwork never leave the browser. App shell/static asset requests may still occur; do not claim complete offline support unless tested.
- [x] Export a portable bundle, import it into a fresh browser profile and reproduce its design and assets.
- [x] Corrupt or malicious bundles are rejected; project storage errors are visible and recoverable where possible.

**Sprint demo:** Duplicate a release, replace one capture, regenerate its affected exports, recover an earlier revision, then create and export a local-only project without sending capture data to the server.

**Deliverable:** Repeatable release workflow, recoverable revision history and verified local-only mode. **Gate M2:** The core professional workflow is complete.

---

### Sprint 10 — Public website, admin console and initial developer utilities

**Goal:** Turn the core studio into a discoverable, maintainable product.

**Dependencies:** S09. Marketing pages and template production can be prepared in parallel earlier.

#### Implementation tasks

- [x] S10-01 — Build polished landing page with real studio imagery, product benefits, template previews, examples, workflow explanation and clear calls to action. No pricing section, subscription CTA or fake testimonials.
- [x] S10-02 — Build public template gallery/details, showcases, device frame pages, store size reference and documentation; provide SEO metadata, sitemap, canonical URLs, accessible responsive layouts and optimized previews.
- [x] S10-03 — Build the protected admin area inside the Next.js app with role-based administration: template draft/review/publish/archive, preview generation, device asset/version management and licensing metadata.
- [x] S10-04 — Add store-specification management with validation, preview, source evidence, versioned publish/rollback and audit logging; avoid editing historical versions in place.
- [x] S10-05 — Add user/workspace administration, export job monitoring, support diagnostics, content management and security-sensitive audit events. Admin access to private captures must be explicitly restricted and audited.
- [x] S10-06 — Build initial public tools: screenshot dimension validator/resizer, PNG/JPEG converter/compressor and device mockup maker. Reuse shared rendering/specification modules; prefer local image processing.
- [x] S10-07 — Finish the template production backlog toward 40–60 sets and verify complete previews, categories, real editable structures and license records.

#### Acceptance tests

- [x] A new visitor can browse public templates, start a project and produce an export through a coherent onboarding flow.
- [x] Public pages work at mobile, tablet and desktop breakpoints, have appropriate metadata and show no broken links or placeholder content.
- [x] A non-admin cannot access admin routes or APIs. An administrator can publish a template and new device/spec version; existing projects continue to resolve their pinned versions.
- [x] A malformed registry update is rejected before publication; admin changes and rollback are traceable.
- [x] Public utilities produce actual validated files; local-only tools do not upload source captures.
- [x] Template count and quality are reviewed against the target; any exception is explicitly approved before public release.

**Sprint demo:** Navigate from landing page to template gallery and editor, run a public validator, publish a new template in admin and verify it becomes available to users.

**Deliverable:** Complete public site, administrable product and initial free developer utilities.

---

### Sprint 11 — Production hardening, beta feedback and v1.0 launch gate

**Goal:** Release a stable, secure and polished production product rather than a feature demo.

**Dependencies:** S10.

#### Implementation tasks

- [x] S11-01 — Conduct end-to-end regression across account, app, template, editor, responsive variants, panorama, localization, export, release history and local mode.
- [x] S11-02 — Security review: authorization/IDOR across every Route Handler and Server Action, session and cookie security, CSRF/origin checks for Server Actions and cookie-authenticated mutations, XSS, SVG and archive attacks, SSRF, malformed/oversized images, private object access, dependency scanning and secret management. Verify no server-only module is imported into client components.
- [x] S11-03 — Apply worker resource budgets, per-user operational rate limits, job timeouts, concurrency controls and queue monitoring. These are safety limits, not subscription tiers.
- [ ] S11-04 — Profile editor interaction, memory, image decoding, thumbnail updates, autosave and bulk rendering on a documented reference machine; tune against measured baselines. (Baseline procedure and safeguards delivered; reference-machine measurement pending.)
- [x] S11-05 — Accessibility review: keyboard access, focus order, dialogs, contrast, reduced motion and screen-reader labels; provide accessible inspector and layer-tree alternatives to canvas-only controls.
- [ ] S11-06 — Test supported browsers (Chrome, Firefox, Edge, Safari) at desktop and mobile-sized viewports; resolve rendering/font differences or document unsupported paths with visible guidance. No desktop-app install matrix is required. (Runtime detection and support guidance delivered; browser matrix pending.)
- [ ] S11-07 — Configure production TLS/CDN, separate Next.js and worker deployments, backups and restoration drills, monitoring/alerts, migration/rollback procedure, privacy and deletion controls, support and incident runbooks. (Config, scripts, health/monitoring and runbooks delivered; provider provisioning and production drill pending.)
- [ ] S11-08 — Conduct user testing with representative developers/designers, validate the quick-start target, improve confusing interactions, finish template QA and update docs. (Test plan and QA checklist delivered; sessions pending.)
- [ ] S11-09 — Verify current official store specs and run sample exports through available test listings; record exactly which checks are external versus local. (Local/external split documented; official recheck and test listings pending.)

#### Acceptance tests / launch blockers

- [ ] All critical end-to-end tests pass on supported browsers, and all prior sprint gates remain satisfied. (Browser matrix still external.)
- [x] No unresolved critical/high security defects or known cross-workspace data exposure.
- [x] No known data-loss bug in save, refresh, crash recovery, release duplication or revision restoration.
- [x] Every tested exported image has exact intended dimensions, correct format, deterministic ordering and expected visual output.
- [x] Batch rendering can recover from a worker failure without unbounded retries or corrupt outputs.
- [x] Core workspace flows meet documented accessibility checks, or remaining limitations are explicitly tracked and do not block essential access.
- [ ] Backups have been restored in a rehearsal environment; production rollback and incident procedures have been exercised. (Local drill script; production provider drill external.)
- [ ] At least a small representative usability test is performed; record completion time, errors and user feedback. Treat the five-minute target as unverified until measured. (Plan ready; participants external.)
- [x] No subscriptions, pricing or payment code is present as a product dependency.

**Sprint demo:** Complete the full new-user workflow using a realistic multi-device, multilingual release; demonstrate recovery, local-only export, administration, validation and monitoring.

**Deliverable:** Release candidate, test report, operational runbook, known-issues list and production release tag. **Gate M3:** Public v1.0 only after launch blockers pass.

---
### Sprint 12 — Optional AI assistance and advanced creative features

**Goal:** Reduce repetitive design work while keeping every generated result editable and under the user's control.

**Dependencies:** S11. AI and advanced visual features may be split into separate sprints if needed.

#### Implementation tasks

- [x] S12-01 — Define a provider-independent AI adapter in server-only modules, explicit consent for sending project data, privacy controls, usage monitoring and bounded retries. Keep all existing manual workflows available.
- [x] S12-02 — Implement headline suggestions based on user-supplied app features, category and tone. Return several concise, editable options; require review before applying.
- [x] S12-03 — Implement automatic translation using stable string IDs, glossary, locale mapping and review status; preserve existing human-reviewed translations by default.
- [x] S12-04 — Implement local or consented palette extraction, category/template recommendation, and design suggestions for contrast, alignment and overflow.
- [x] S12-05 — Implement sensitive-information detection suggestions and manual blur/redaction tools. Treat detection as advisory, never as proof that a capture is safe.
- [x] S12-06 — Add structured AI-assisted template generation: output validated document operations, use licensed assets, preserve real captures and allow preview/apply/undo. Do not generate imaginary in-app features.
- [x] S12-07 — Add advanced visual controls such as mesh gradients, reusable patterns, image filters, magnifiers/callouts and perspective mockups. Validate rendering consistency before releasing each effect.
- [x] S12-08 — Add optional original decorative background generation, with asset provenance and safe storage; expand the frame library with licensed perspective or 3D assets where feasible.

#### Acceptance tests

- [x] Suggest headlines and translate a full set; users can reject, edit, apply and undo changes without affecting unrelated layers.
- [x] AI output that fails schema or layout validation cannot corrupt the document; unavailable providers do not block manual editing or export.
- [x] AI requests respect explicit consent and local-only mode; private captures are not sent by default.
- [x] Generated designs are editable layers and references to genuine captures, not a flattened or hallucinated representation of the application.
- [x] New effects produce equivalent browser/worker results and do not break previous documents.
- [x] Sensitive-data warnings are clearly advisory; a manually redacted derivative export does not contain unredacted pixels in the redacted area. Original source assets remain private and are removable according to policy.

**Sprint demo:** Generate several headlines, recolor a design, translate to a target locale, create an editable design alternative and export a perspective mockup with a feature magnifier.

**Deliverable:** Optional AI assistant and advanced creative tools, without any AI or billing dependency for core workflows. **Gate M4.**

---

### Sprint 13 — App Store Connect and Google Play publishing

**Goal:** Enable authorized developers to publish screenshot assets without manually downloading and re-uploading them.

**Dependencies:** S11; independent of S12. Requires suitable Apple/Google developer accounts and permission to use their current APIs.

#### Implementation tasks

- [x] S13-01 — Verify current official Apple and Google publishing APIs, authentication, required permissions, supported asset resources, locale mappings, rate limits and deprecated endpoints. Record findings in ADRs; do not rely on outdated endpoint assumptions.
- [x] S13-02 — Implement connection setup, verification, encrypted credential storage (or secret-manager references), rotation/revocation, least-privilege permissions and audit events in server-only modules. Never expose private keys to the browser, client components or logs.
- [x] S13-03 — Implement app/listing selection, read-only listing import where supported, existing screenshot inventory and destination validation.
- [x] S13-04 — Build a publish review screen showing app, platform, device, locale, screenshot order, additions/replacements/deletions and immutable export snapshot. Require explicit user confirmation before external changes.
- [x] S13-05 — Implement Apple asset upload adapter with current supported resource/placement flow, upload verification, processing-state checks and safe retry semantics.
- [x] S13-06 — Implement Google Android Publisher listing image upload adapter, edit lifecycle and commit/review behavior according to current documentation.
- [x] S13-07 — Build publish jobs enqueued by the Next.js server layer and processed asynchronously, with per-target status, progress, rate-limit backoff, partial failure handling, reconciliation and safe manual retry. Explain when remote rollback is not possible.
- [x] S13-08 — Ensure publishing changes screenshot assets only within the reviewed scope; do not automatically submit an app for review or release a version.

#### Acceptance tests

- [x] Connect an authorized test account and verify the selected destination app; invalid/expired credentials show actionable errors.
- [x] Publish a small set to an explicitly authorized test/non-production listing, then verify image order, device group and locale in the remote listing.
- [x] A publish operation cannot target an unreviewed app or locale, or overwrite assets outside the confirmed plan.
- [x] A rate-limit or partial upload failure is recoverable without silently duplicating or deleting unrelated remote assets.
- [x] Revoked credentials and disconnected integrations cannot be used; secrets do not appear in UI, logs or exported project files.
- [x] Mocked integration tests cover success/failure, but only real authorized remote verification satisfies the live-integration launch gate. If accounts, API capabilities or approvals are unavailable, disable the affected integration and record the blocker.

**Sprint demo:** Connect test accounts, select a listing, review changes, confirm a limited upload and inspect the resulting listing in the store consoles.

**Deliverable:** Separately feature-flagged Apple and Google publishing integrations. Manual ZIP export remains available regardless of connection status.

---

### Sprint 14 — Developer API, CLI, CI/CD and MCP integration

**Goal:** Enable repeatable automated screenshot workflows for developers and coding agents.

**Dependencies:** S11; S13 only for optional publishing commands.

#### Implementation tasks

- [ ] S14-01 — Publish a versioned REST API using Next.js Route Handlers, with OpenAPI docs for apps, projects, releases, capture slots, validated capture uploads, export creation, status and downloads.
- [ ] S14-02 — Implement scoped, revocable automation credentials in the Next.js server layer, with expiration, rate limits, audit trails and workspace authorization. Never use unrestricted user sessions as CI secrets.
- [ ] S14-03 — Build a Node.js/TypeScript CLI: authenticate, list apps/projects, duplicate release, import captures, assign semantic slots, validate, start export, wait/status and download. Support non-interactive CI and machine-readable JSON output.
- [ ] S14-04 — Implement documented capture import adapters for Fastlane and Maestro output folders; support configurable platform/device/locale/slot mappings. Add local ADB Android capture and macOS-only Xcode Simulator capture helpers where appropriate. These run on the developer's machine, not inside the browser.
- [ ] S14-05 — Provide GitHub Actions example and generic CI usage, including secrets, deterministic asset paths, failure exit codes and artifact downloads.
- [ ] S14-06 — Implement signed webhooks for export completion/failure, replay protection, bounded retry and idempotent event processing.
- [ ] S14-07 — Implement MCP tools, backed by a server-only package that calls the same application services as the Next.js Route Handlers, for listing projects, inspecting templates, updating authorized capture slots, validating and triggering exports. Require scoped credentials; expose no unrestricted shell or file-system tools.
- [ ] S14-08 — Explore Figma asset import through supported formats/APIs; start with safe SVG/PNG and structured token import. Full Figma document parity is not required and should not be promised.

#### Acceptance tests

- [ ] Run the CLI from a clean sample repository: create/duplicate a release, import capture fixtures, validate, export and download a correct ZIP without opening the website.
- [ ] Execute the workflow in CI and publish the ZIP as a build artifact; failures return a useful non-zero exit status.
- [ ] Fastlane and Maestro fixture directories map correctly to intended slots/locales/devices; ambiguous mappings fail with explicit diagnostics.
- [ ] Revoked or insufficiently scoped tokens fail; retrying the same idempotent export request does not create duplicate jobs.
- [ ] A webhook receiver verifies signatures and handles duplicate deliveries; secrets are redacted.
- [ ] MCP operations modify only authorized projects, return structured results and cannot bypass validation or publishing approval.
- [ ] If optional publish automation is enabled, it must target a previously authorized and reviewed scope, with an explicit publish step; default CI examples export only.

**Sprint demo:** Run a sample mobile release workflow from terminal/CI, replace captures, generate all variants, download the ZIP and use an MCP client to inspect export status.

**Deliverable:** Documented public API, CLI, integration examples, webhooks and a scoped MCP interface backed by the same Next.js application services. **Gate M5.**

---

### Sprint 15 — Team workflows and expanded marketing asset studio

**Goal:** Extend the mature studio for agencies, larger teams and adjacent app-launch assets.

**Dependencies:** S11; relevant S12–14 features only where used. This is intentionally a broad expansion milestone; break it into additional sprints if real-time collaboration or new asset types require more work.

#### Implementation tasks

- [ ] S15-01 — Add workspace invitations, owner/admin/editor/viewer roles, membership management and project sharing with explicit access controls and expiry/revocation where applicable.
- [ ] S15-02 — Implement comments anchored to artboards/layers, review requests, approval state, version-specific feedback and notification preferences.
- [ ] S15-03 — Implement presence and safe concurrent editing. Start with revision-based conflict handling or explicit editing sessions; add CRDT/OT real-time merging only after a separate technical feasibility review. Do not assume Next.js request handlers can host long-lived WebSocket collaboration; evaluate a managed realtime service or a dedicated realtime process before committing.
- [ ] S15-04 — Extend projects with alternative listing design variants for custom product pages and A/B testing assets; verify each platform's current specifications and supported API scope separately.
- [ ] S15-05 — Add reusable asset types: platform app icon size generation, promotional/social graphics, Product Hunt launch imagery, website hero assets and additional feature graphics.
- [ ] S15-06 — Expand frame library to watches and other supported device types after official format/usage verification, licensing and authentic capture requirements.
- [ ] S15-07 — Extend public utilities with screenshot redaction, app icon generator, feature graphic maker and ASO text length validation using current store rules. Consider demo video/animation as a separate later product track, not a v1 requirement.
- [ ] S15-08 — Add template packs and team-shared brand libraries; support governance and template version management without adding commercial marketplace or payment features.

#### Acceptance tests

- [ ] Invite an editor and viewer, verify permitted actions, revoke membership and confirm access ends.
- [ ] Review and approve a specific revision; later changes are not silently considered approved.
- [ ] Concurrent edits are safely merged or explicitly resolved according to the chosen collaboration model; no silent lost writes.
- [ ] Export at least three new asset types through the same rendering engine, with target-specific dimensions and format checks.
- [ ] Existing screenshot projects continue to open and render correctly after expanding the document schema.
- [ ] Team-shared assets, comments and templates respect workspace boundaries and audit requirements.

**Sprint demo:** Invite a teammate, review and approve a release design, create an alternative listing set, and export an app icon pack and promotional graphics.

**Deliverable:** Team-ready workspace and expanded app-launch creative studio. **Gate M6.**

---

## 6. Definition of done and sprint review protocol

### 6.1 Definition of done (every sprint)

- [ ] All sprint acceptance tests pass, or explicitly documented non-blocking exceptions are approved by the product owner.
- [ ] Implementation is functional end to end; no dead controls, fake data in production flows, placeholder exports or hardcoded success responses.
- [ ] TypeScript, lint, formatting, unit tests, integration tests, applicable end-to-end tests and production build pass.
- [ ] Database and design document migrations are versioned, tested with existing data, and documented; recovery or rollback procedure exists.
- [ ] New UI is visually reviewed in light/dark mode and relevant screen sizes; loading, empty, success, error and disabled states are implemented.
- [ ] Keyboard and basic accessibility checks are performed for all changed UI.
- [ ] Authorization, asset ownership, input validation and privacy implications are reviewed for each new Route Handler, Server Action or workflow.
- [ ] Server-only code is not imported into client components; the Next.js server/client boundary is checked in the production bundle when the change crosses it.
- [ ] Rendering changes include golden-image and exact-dimension tests; compare browser and worker outputs when applicable.
- [ ] Feature documentation, setup instructions, seeded fixtures and release notes are current.
- [ ] Staging deploy or reproducible local preview is available and the manual demo has been run.
- [ ] Known defects, architectural decisions, external dependencies and deferred scope are documented.
- [ ] Sprint review report is completed and accepted; tag the accepted commit (for example `sprint-03`).

### 6.2 Sprint review report template

Create a separate `docs/sprint-reviews/sprint-XX.md` after each sprint. Do not fill in unverified results as passed.

```markdown
# Sprint XX Review — [Sprint name]

- Status: Not started | In progress | Ready for review | Accepted | Rejected
- Build / commit / release tag:
- Staging URL or local start command:
- Database migration and seed instructions:
- Demo project / fixture:

## Completed tasks
- [ ] Task ID — Summary and implementation reference

## Manual demo
1. Step and expected result
2. Step and expected result
3. Step and expected result

## Acceptance results
| Test | Result (Pass / Fail / Not run) | Evidence / Notes |
| --- | --- | --- |
| Acceptance test 1 | Not run | |

## Automated verification
- Type-check:
- Lint:
- Unit/integration tests:
- E2E tests:
- Build:
- Visual regression:

## Known issues and external blockers
- Severity, impact, owner, planned resolution

## Decisions and scope changes
- ADR or approved deviation

## Review decision
- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
```

### 6.3 Required manual regression scenarios

Run the relevant subset in every sprint, and the full set in S11 and before major subsequent releases.

| ID | Scenario | Expected result |
| --- | --- | --- |
| REG-01 | Sign in → create app/project → import capture → edit → save | Persistent editable project |
| REG-02 | Refresh during editing and reopen | No silently lost committed work; recoverable drafts when supported |
| REG-03 | Edit locked/hidden/grouped layers, undo/redo | Consistent canvas, document and layer tree |
| REG-04 | Six-screen set with panoramic overlap | Continuous slices, correct order and dimensions |
| REG-05 | Phone → Android → tablet variants | Responsive layout, correct captures, explicit overrides |
| REG-06 | Apply brand kit and replace capture | Intended inherited changes, preserved individual overrides |
| REG-07 | Locale switch, long text and RTL script | Correct shaping/wrapping, actionable overflow warnings |
| REG-08 | Validate and export all device/locale targets | Correct files, counts, formats, manifest and checksums |
| REG-09 | Simulate slow network, upload interruption, render failure | Recoverable operations and understandable errors |
| REG-10 | Duplicate release and restore older revision | Original release and revision history preserved |
| REG-11 | Create local-only project and export | No private project/capture data transmitted |
| REG-12 | Attempt cross-workspace ID substitution | Denied consistently across all resource types |
| REG-13 | Publish approved template/spec version | New version available, old version still resolvable |
| REG-14 | Browser/font/asset changes | Golden fixtures pass within documented tolerance |
| REG-15 | Keyboard navigation, light/dark and responsive layout | Accessible controls, no clipping or unreadable states |
| REG-16 | Later: external integration partial failure | Clear per-target status, no unintended remote changes |
| REG-17 | Later: CLI/API/MCP scoped token revoked | Unauthorized operations fail |
| REG-18 | Later: team role changed or membership revoked | Permissions and access reflect the new state |

---

## 7. Engineering and testing strategy

### 7.1 Test layers

| Test type | Coverage |
| --- | --- |
| Unit | Document commands, history, schema migrations, layout resolver, masks, locale mapping, naming, validation and hashing |
| Component | Toolbar, layer tree, inspector, dialogs, uploads, validation messages, localization and keyboard handling |
| Integration | Route Handler and Server Action authorization, storage, database, revisions, jobs, retries, templates, device registry and external adapters |
| Golden image | Text, gradients, transforms, masks, perspective, panorama seams, font fallback, RTL and responsive variants |
| End-to-end | Full user workflows and critical manual regression scenarios |
| Security | IDOR, injection, malicious uploads, SVG/archive sanitization, SSRF, token expiry and private assets |
| Performance | Multi-artboard interaction, memory, upload/thumbnail operations, batch rendering and queue recovery |
| Accessibility | Keyboard, focus, semantic labels, contrast, reduced motion and alternative layer controls |

Use synthetic app captures and non-sensitive demo projects in tests. Never use real bank/customer information as test fixture data. Maintain a small stable golden fixture suite and expand it when new renderer functionality ships.

### 7.2 Export correctness requirements

Every completed export must:

1. Resolve an immutable project revision, target device/locale, asset versions, fonts and store specification version.
2. Load fonts and assets successfully before rendering; report missing dependencies rather than silently substitute them.
3. Produce the requested exact pixel dimensions and valid format. Flatten transparency where required by store rules.
4. Preserve authentic capture aspect ratios and explicit crop/fit decisions.
5. Verify output with an independent decode/metadata pass and record file checksums.
6. Package files in deterministic ordering with collision-safe filenames and a manifest.
7. Expose status, retry and cancellation semantics; never label a partial result as a complete export.
8. Allow reproduction of the output from pinned inputs and renderer version while assets and snapshots remain within documented retention.

Example ZIP layout (adapt to official platform locale/device conventions and selected automation tools):

```text
example-app-v2.1.zip
├── apple-app-store/
│   ├── en-US/
│   │   ├── iphone-large/
│   │   │   ├── 01-dashboard.png
│   │   │   └── 02-payments.png
│   │   └── ipad/
│   └── de-DE/
├── google-play/
│   ├── en-US/
│   │   ├── phone/
│   │   ├── tablet/
│   │   └── feature-graphic.png
│   └── de-DE/
└── manifest.json
```

### 7.3 Store rules and source verification

Use official documentation as the source of truth. The following are starting reference pages to verify during S07 and S13, not a guarantee of current requirements or API availability:

- Apple screenshot specifications: https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple App Store Connect API: https://developer.apple.com/documentation/appstoreconnectapi/
- Google Play preview asset guidance: https://support.google.com/googleplay/android-developer/answer/9866151
- Google Android Publisher API: https://developers.google.com/android-publisher/api-ref/rest
- Konva export documentation: https://konvajs.org/docs/data_and_serialization/High-Quality-Export.html

Maintain source URL, verified date, version, effective date where available, rule and reviewer in the specification registry. Distinguish accepted dimensions, mandatory device groups, recommended formats and advisory content guidelines. A validation pass does not guarantee app review approval.

### 7.4 Performance and quality targets

The following are proposed measurable goals, not existing benchmarks. Define a reference machine, browser, network and representative project in S01, then validate/refine targets in S11.

| Metric | Proposed target / measurement |
| --- | --- |
| Quick-start completion | Under 5 minutes after source captures are prepared; test with real users |
| Editing responsiveness | Aim for smooth 60 FPS on representative projects; measure p95 interaction latency and dropped frames |
| Output dimensions and format | 100% of validated successful exports match required metadata |
| Renderer parity | Golden-image differences within the agreed per-fixture tolerance, with strict geometry/text checks |
| Save/recovery | No known silent loss of committed work; documented behavior for offline or failed saves |
| Batch exports | Bounded memory and concurrency; benchmark 6 screens × 3 devices × 3 locales; set realistic p95 completion target after measuring |
| Accessibility | WCAG 2.2 AA as target for public/workspace UI, including accessible alternatives for key canvas operations |
| Compatibility | Supported versions of Chrome, Firefox, Edge and Safari documented and tested |
| Availability | Set a production service objective after infrastructure and load testing; do not promise an unmeasured SLA |

### 7.5 Privacy and security requirements

- Private-by-default workspace/project assets; authorization enforced in the Next.js server layer and re-checked at storage signing and job execution boundaries.
- Short-lived signed URLs; avoid exposing asset URLs or image contents in logs, analytics or error reports.
- Validate actual file type, dimensions, decoded resource usage, SVG content and archive paths; prevent SSRF from remote asset loading and isolate rendering workers.
- Encrypt store credentials and other secrets; use a secret manager, rotation and least privilege; never include them in project bundles or logs.
- Explicit AI consent and clear local-only behavior; avoid third-party analytics on private editor content and local-only routes.
- Document data retention, deletion, backups, user export, telemetry and admin access. Verify deletion policies cover derived thumbnails and generated output, subject to declared backup retention.
- Maintain separate development/staging/production environments and use synthetic fixtures rather than live customer data.
- Licensing metadata for all bundled fonts, photographs, icons and device assets; use official or properly licensed assets and review manufacturer trademark/marketing restrictions.

---

## 8. Risks, dependencies and implementation decisions

| Risk / dependency | Impact | Mitigation / gate |
| --- | --- | --- |
| Canvas RTL/text shaping | Incorrect Arabic, Persian, Pashto or mixed-direction exports | S01 proof of concept; switch engine or implement a verified shaping/rendering pipeline before S03 |
| Browser vs worker rendering | Export differs from what the user sees | Shared document/render package, pinned fonts, golden images and explicit visual tolerances |
| Next.js request/runtime limits | Long exports, large uploads or Chromium work time out, exhaust memory or fail on serverless hosts | Node.js runtime for server routes; Route Handlers only validate and enqueue; run BullMQ consumer and headless renderer in a separate long-lived worker; stream large files through object storage |
| Shared Next.js server/client boundary | Secrets, database code or authorization logic leaks into client bundles | `server-only` modules, lint rules, explicit data-access layer, code review checklist and bundle inspection in CI |
| Panorama and large export memory | Browser crashes or worker OOM | Region/tile rendering, downsampled previews, bounded concurrency and measured memory budgets |
| Responsive template complexity | Manual rework or inconsistent layouts | Engine-independent constraints and override model before scaling template creation |
| Template design workload | Delayed release or repetitive low-quality templates | Parallel human-reviewed design production from S06; prioritize quality and explicitly approve any scope reduction |
| Device frame/font/asset rights | Unlicensed commercial assets | Verify rights, keep provenance records, use original or licensed assets |
| Changing store specifications | Invalid outputs or publish failures | Versioned registry with official-source verification and admin publish/rollback |
| External store API access | Integration cannot be validated | Test accounts and explicit permissions; ship manual export independently; disable unverified integration |
| Sensitive app captures | Accidental exposure to cloud/AI services | Private storage, verified local-only mode, opt-in AI, redaction and strict logging policies |
| Complex solo-developer scope | Long schedule and quality regressions | Working incremental builds, split large sprints, defer optional advanced modules until v1.0 |
| Real-time collaboration | Data conflicts and corrupted design history | Start with explicit revision conflict resolution; evaluate real-time merging separately |

### Decisions made in this proposed plan

- The product is a single browser-based website. The editor is optimized for desktop-sized viewports, while public pages, the dashboard and the account flows are responsive. There is no native/Electron desktop app, installer or auto-updater.
- The initial product targets iOS and Android phones/tablets, with additional device families introduced later.
- A two-week sprint cadence is a planning baseline, not a user-confirmed schedule.
- Public v1.0 is defined as Sprints 1–11; advanced AI, publishing, automation and collaboration follow.
- The product is a single Next.js fullstack application (App Router, Route Handlers, Server Actions, server-only modules) plus a background worker for BullMQ and headless rendering. There is no NestJS app or standalone API service.
- TypeScript monorepo, the Next.js fullstack architecture and Konva are initial recommendations. The renderer and authentication approach are not finalized until S01 feasibility review.
- Cloud-backed editing is delivered early, and an isolated local-only workflow is completed before v1.0.
- No native desktop client, Electron/Tauri wrapper, installer, auto-updater or browser extension is required or permitted for v1.0; all deliverables ship as a website.
- No real-time collaborative editing, full Figma interoperability, automatic app submission, video production or commercial marketplace is required for v1.0.
- No subscriptions, pricing, payment, billing or monetization features are included anywhere in this roadmap.
- pnpm is the only supported package manager. npm, yarn and mixed lockfiles are not permitted.
- This plan is derived from the previous product research and architecture recommendations; no competitor editors, live store accounts or implementation have been tested as part of creating this file.

---

## 9. Development agent instructions (optional)

Use this section when handing the plan to a coding agent. Treat the current sprint as its full scope and require user review before advancing.

```text
Read the full implementation-plan.md and inspect the existing repository.

Implement only Sprint XX and its dependencies that already exist in the repository.
Before making changes:
1. Review the previous accepted sprint, ADRs, document schema and test suite.
2. Identify files, modules, migrations and UX flows affected by the current sprint.
3. Produce a short task breakdown mapped to sprint task IDs.
4. Record any blocking ambiguity or necessary architecture decision; do not silently
   choose an incompatible stack or modify the agreed scope.

During implementation:
- Use pnpm exclusively for installs, workspace scripts and lockfiles. Never run npm or yarn commands.
- Follow the established design system and product UX principles.
- Build functional end-to-end features, not mocked UI or fake API success responses.
- Reuse the shared design document, renderer, validation and authorization layers.
- Preserve earlier sprint functionality and existing project data.
- Add unit, integration, end-to-end and visual tests as appropriate.
- Keep secrets out of source, logs and fixtures.
- Do not implement subscription, pricing, billing or payment functionality.
- Do not publish changes to real store listings without explicit authorization.

Before reporting completion:
1. Run lint, type-check, tests and production build; report actual results.
2. Execute the current sprint acceptance tests and relevant regression scenarios.
3. Provide a reproducible staging/local preview and a demo fixture.
4. Create docs/sprint-reviews/sprint-XX.md using the review template.
5. Include exact manual steps the product owner can use to test the sprint.
6. Report known issues, untested paths, external blockers and scope deviations.
7. Stop at the sprint review gate. Do not start the next sprint automatically.
```

---

## 10. Final milestone checklist

- [ ] M0 — Rendering and architecture feasibility approved (S01)
- [ ] M1 — Core visual editor, panorama and responsive device engine approved (S02–S05)
- [ ] M2 — Templates, store-ready exports, localization and release workflows approved (S06–S09)
- [ ] M3 — Public website, admin and production launch checks approved (S10–S11)
- [ ] M4 — Optional AI and advanced visuals approved (S12)
- [ ] M5 — Store publishing and developer automation approved, with external limitations documented (S13–S14)
- [ ] M6 — Teams and additional marketing assets approved (S15)

**Start with Sprint 01.** The most important early decision is the design-document and rendering architecture. Test it using real representative layouts, complex RTL typography, large output dimensions and browser/worker parity before creating the full template library or investing in advanced integrations.
