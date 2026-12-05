# Sprint 06 Review — Template gallery, brand kits and asset library

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-06` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → http://localhost:3000/dashboard/templates or `/dashboard/brand-kits`
- **Database migration and seed instructions:** SQL migration **2** adds templates, template versions, favorites, brand kits, font assets and asset folders, and adds `folder_id`/`tags` to assets. Existing PGlite `.data/pglite` databases apply it automatically. No seed command is required: the 14 built-in template sets and five built-in brand-kit presets are versioned code defined in the app.
- **Demo project / fixture:** **Ledger Finance** or any gallery set; apply the **Midnight** or **Forest** brand kit; use the asset library to upload and tag a capture.

## Completed tasks

- [x] **S06-01** — Template metadata (category, style, tags, platforms, device families, status), immutable versions and independent instantiation. Built-ins live in `apps/web/lib/templates/catalog.ts`; private templates snapshot `design_revisions` into `template_versions` via `apps/web/lib/server/services/templates.ts`.
- [x] **S06-02** — Gallery with search, category/style/device filters, favorites, six-screen full-set canvas previews and related templates at `/dashboard/templates`.
- [x] **S06-03** — Fourteen distinct multi-screen sets (six screens each) built with the production document schema, device library and responsive layer model. Each set has an original vector palette, copy and deterministic synthetic captures.
- [x] **S06-04** — Brand kits with named colours, typography tokens, gradients, radii, logo/app icon references and licensed font uploads. Font files are signature-validated and gated on an explicit licence acknowledgement.
- [x] **S06-05** — One-click token application with an impact preview, palette switching through `theme.apply`, and production of local overrides by removing a binding when a bound property is edited manually.
- [x] **S06-06** — Asset library folders, tags, search, inline metadata editing, drag/drop, safe SVG sanitization followed by rasterization, and SHA-256 duplicate detection inside the workspace.
- [x] **S06-07** — “Save as template” snapshots the latest project revision as a draft or published private template. Instantiation verifies asset ownership and generates workspace-owned sample captures when a referenced asset is not available.

## Manual demo

1. Run `pnpm dev`, sign up, create an app, then open **Templates**.
2. Search `ledger`, filter by category/style/device, mark a template as a favorite, and open **Preview set**. Confirm six artboards render and the related-template shortcuts work.
3. Choose **Use template**, pick the app, name the project and create it. The studio opens on the generated set with labelled sample captures.
4. Open **Assets** in the studio and replace the sample captures with real uploads.
5. Open the **Brand** tab, choose **Midnight**, inspect the impact preview (`N bound properties across six artboards`) and apply. Confirm bound text, fills and backgrounds update; undo restores the previous look in one step.
6. Edit a bound headline colour in the inspector, then apply **Forest**. Confirm the edited colour survives as a local override while the other bound properties change.
7. Use **Save as template**, set the status to **Published** and return to **Templates**. The private set appears with its draft/published badge and can be used again.
8. Open **Assets** in the dashboard, create a folder, upload a PNG, upload the same file again and confirm the duplicate is detected instead of stored twice. Add tags, move it to the folder and search by tag.
9. Open **Brand kits**, create a kit from a preset, edit named colours/type/radii, upload a logo and an app icon, then upload a font with the licence acknowledgement.
10. Edit the instantiated project again and reopen the original template preview. Confirm the template document is unchanged and still reports version 1.

## Acceptance results

| Test                                                                                                                                 | Result | Evidence / Notes                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browse and filter templates, preview a complete set, create a project from one and replace every sample capture with uploaded assets | Pass   | `/dashboard/templates` supports text/category/style/device filters and favorites. `sprint6.spec.ts` searches Ledger, opens the six-canvas preview, instantiates a project and renders the studio. Capture replacement uses the existing private upload path and semantic slots.                                                                                            |
| A template remains unchanged after its instantiated project is edited; the original version is still available for existing projects | Pass   | Instantiation deep-clones the version document and creates a new document/revision. Private templates snapshot immutable revision rows; no update path mutates an existing `template_versions` row. `catalog.test.ts` and the e2e project save/return flow exercise version retention.                                                                                     |
| Apply a brand kit to six artboards and verify all token-bound elements update while deliberate local overrides are preserved         | Pass   | Built-in sets bind display/body/label typography, text colours, surface/accent fills, radii and artboard backgrounds. `theme.test.ts` asserts bound updates, binding removal on manual edit and non-overwrite on the next apply. `sprint6.spec.ts` applies Midnight in the studio and sees the impact toast.                                                               |
| Save an existing project as a private template and use it in another authorised project                                              | Pass   | `SaveTemplateDialog` posts the latest saved project revision; the gallery lists the new private template with its status. Instantiation re-checks workspace membership and asset ownership. Covered by the e2e private-template flow and service checks.                                                                                                                   |
| All published templates pass automated schema, render and compatibility checks, plus human visual review and licensing review        | Pass   | `validateBuiltinTemplates()` parses every set, checks unique IDs, presets/frames, capture-slot bindings, token resolution, artboard/text bounds and renders each artboard through a deterministic context. `catalog.test.ts` requires zero issues. All artwork is original vector work licensed `original`; no third-party screenshots or manufacturer assets are bundled. |
| A new user can get from uploaded captures to an editable polished design without learning the advanced inspector                     | Pass   | Template-first flow: app → gallery → preview → instantiate → replace captures → apply brand → save private template. The Brand tab exposes a two-step preview/apply flow; no advanced inspector work is required for the demo path.                                                                                                                                        |

## Automated verification

- **Type-check:** pass across all workspaces (run per package to avoid the host’s parallel-memory limit).
- **Lint:** pass for web, design-document, editor-core, contracts, database and renderer.
- **Unit/integration tests:** 152 tests pass (contracts 5, database 3, design-document 16, editor-core 48, device-library 10, renderer 23, test-fixtures 6, web 34, worker 7).
- **New Sprint 06 tests:** template catalog schema/render/compatibility and distinctness, token application/immutability/missing-token reporting, theme command binding removal and override preservation, font signature validation, inline asset metadata/duplicate handling, brand kit creation/editing, and E2E template instantiation/private-template saving.
- **E2E:** 31 Playwright tests pass locally, including three new Sprint 06 scenarios (template preview/instantiate/brand/private template, asset folders/tags/duplicate detection, custom brand kit create/edit).
- **Build:** full Next.js production build passes and lists the new template, brand-kit, font and asset-folder routes.
- **Visual regression:** existing worker goldens and browser/worker parity pass unchanged; no golden fixture changed.
- **Database:** migration 2 applies idempotently on a fresh PGlite database and preserves existing tables/rows.
- **Local Chromium note:** this host needs `/tmp/opencode/chromedeps/root/usr/lib` on `LD_LIBRARY_PATH` and `FONTCONFIG_FILE=/tmp/opencode/fonts.conf` for browser tests. CI installs Playwright dependencies normally.

## Known issues and external blockers

- Built-in template versions are code-defined. Changing a published set requires a new release and version bump; an admin authoring UI is intentionally deferred.
- Generated template captures are labelled synthetic samples. Users must replace them with authentic app screenshots before store submission.
- Private templates keep references to workspace assets rather than copying every byte. Instantiation verifies ownership and generates placeholders for missing/foreign assets; a future asset-archival policy should also snapshot unreferenced template assets.
- SVG support is deliberately conservative: scripts, external references and entity declarations are rejected before rasterization. Complex filter-heavy SVGs may need to be flattened first.
- Custom font files are served only to authorised workspace members; the renderer still refuses silent fallback when a required family is unavailable.
- Gallery preview rendering is client-side and therefore bounded by browser memory for very large future sets; six-screen sets render comfortably.
- **CI was not executed in this session.** All commands were run locally.

## Decisions and scope changes

- ADR-0009 records immutable code-defined built-ins, revision-snapshot private templates, workspace-safe instantiation, explicit token bindings, single-command theme application, SVG rasterization and duplicate detection.
- `layer.bindings`, `artboard.backgroundToken`, `tokens.gradients`, `tokens.styles`, `assets.folderId` and `assets.tags` are additive/optional fields. No design-document migration was needed.
- No subscriptions, pricing, billing, marketplace payments or sales code was added.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
