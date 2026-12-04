# Sprint 04 Review — Multi-artboard sets and panoramic editing

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-04` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → http://localhost:3000/studio or a persisted project at `/studio/[projectId]`
- **Database migration and seed instructions:** no new SQL migration. New document fields are additive optional v1 fields. With no `DATABASE_URL`, PGlite uses `.data/pglite` as before.
- **Demo project / fixture:** use the fixture studio to build a set from scratch, or create a project for persisted autosave. The presentation button shows the set edge-to-edge.

## Completed tasks

- [x] **S04-01** — Ordered artboard strip with live thumbnails, add, duplicate, duplicate-set, delete, move left/right, artboard title editing and navigation. See `apps/web/components/studio/studio-artboards.tsx`, `artboard-thumbnail.tsx` and artboard commands in `packages/editor-core/src/commands.ts`.
- [x] **S04-02** — Set-level shared layers in the layer tree, shared background creation, move between artboard/set scope, panorama-coordinate toggle and bulk opacity/fill/text-colour changes for multi-selection.
- [x] **S04-03** — Explicit panorama coordinate offsets, shared-layer ownership, slice clipping, per-artboard capture slots and coordinate-preserving moves between artboard and set scope. See ADR-0007.
- [x] **S04-04** — Every panorama slice renders independently at exact artboard dimensions; the shared renderer applies the slice offset and clips each boundary. No oversized panorama canvas is created.
- [x] **S04-05** — Per-artboard capture mapping UI, multi-file upload, “Map all” in artboard order, duplicate set and fit-all presentation mode.
- [x] **S04-06** — Intersection-observer thumbnail culling, 140ms debounce, animation-frame rendering, shared asset cache and fit-scale previews. Presentation mode reuses the same thumbnail renderer.

## Manual demo

1. Run `pnpm dev` and open `/studio`.
2. Click **Add** in the artboard strip until there are six screens.
3. Rename a screen with the title field, move it left/right, duplicate it, then delete and undo.
4. Open **Assets**, upload several captures, then map one capture to a single screen with the **Capture map** selects. Verify the neighbouring screen still shows its original capture.
5. Enable **Panorama**. Click **Add shared background** in the set-layer section. The shared layer now spans all slices.
6. Move a device layer from an artboard to **panorama set**, then drag it across a slice boundary while viewing adjacent screens.
7. Shift-click layers and apply bulk opacity or fill. Verify the shared change appears on every artboard while artboard-local overrides remain.
8. Click **Presentation mode** to inspect all screens edge-to-edge; click a screen to return to editing.
9. Export one screen, then **Download all screens (ZIP)**. Confirm the ZIP files are numbered in visible artboard order.
10. Refresh and restore the local draft, or wait for **Saved** in a persisted project.

## Acceptance results

| Test                                                                                                           | Result | Evidence / Notes                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create and reorder a six-screen set, duplicate an artboard and replace its capture without changing neighbours | Pass   | Playwright creates six screens, duplicates/reorders them and maps a capture; unit tests assert the neighbouring artboard layers remain unchanged.                                      |
| A shared background spans at least three artboards and stays continuous across adjacent exported edges         | Pass   | Shared panorama layers use cumulative offsets; renderer tests assert slice offsets and the presentation view places independent renders edge-to-edge.                                  |
| Changing a shared style updates intended artboards while an individual override remains intact                 | Pass   | Shared layers render on every artboard; command tests update a shared fill and assert an artboard-local shape keeps its own fill.                                                      |
| Undo/redo and autosave work across artboard creation, reordering and shared-layer edits                        | Pass   | Artboard/panorama/shared-layer changes are ordinary commands inside the existing history and autosave path; store tests cover add/duplicate/reorder/delete/undo and shared-layer undo. |
| Exported files appear in visible artboard order with no gaps or off-by-one clipping                            | Pass   | ZIP writer enumerates the document order with zero-padded names; unit and Playwright tests parse the ZIP local headers and assert `01`, `02` order.                                    |

## Automated verification

- **Type-check:** pass, 10/10 workspaces (`pnpm turbo run typecheck --concurrency=1`).
- **Lint:** pass, 10/10 workspaces.
- **Unit/integration tests:** 108 tests pass (contracts 5, database 3, design-document 10, editor-core 27, device-library 5, renderer 21, test-fixtures 6, web 24, worker 7).
- **New Sprint 04 tests:** artboard add/rename/reorder/delete/duplicate, panorama configuration, shared-layer coordinate moves, per-artboard capture replacement, set duplication, panorama world bounds/hit testing, renderer slice offsets, ZIP ordering and store-level multi-artboard recovery.
- **E2E:** 26 Playwright tests pass locally, including three new Sprint 04 scenarios (six-screen set + capture mapping, panorama/shared layer + presentation, ordered ZIP export).
- **Build:** full Turborepo build passes; `next build` succeeds with the multi-artboard studio bundle.
- **Visual regression:** existing goldens and browser/worker parity still pass; no golden fixture changed.
- **Database:** unchanged; migrations remain idempotent.
- **Local Chromium note:** this host needs `/tmp/opencode/chromedeps` on `LD_LIBRARY_PATH` and `FONTCONFIG_FILE` for browser tests. CI installs Playwright dependencies normally.

## Known issues and external blockers

- **Panorama sets assume visually consistent artboard sizes.** Mixed widths are supported via explicit offsets, but device/capture aspect assumptions are still the user's responsibility until Sprint 05 responsive layouts.
- **Grouped panorama layers use axis-aligned bounds.** Rotated nested groups inherit the Sprint 03 approximation for hit testing and handles.
- **Presentation mode is a review view, not a slide show.** There is no full-screen browser API handshake or timed presentation.
- **Capture mapping is per artboard, not yet platform/locale-aware.** Semantic slot selection by device/platform/locale is Sprint 05.
- **ZIP export is client-side and stores PNGs without recompression.** Very large sets are bounded by browser memory; worker batch export remains Sprint 07.
- **Shared-layer groups** can be moved to set scope, but grouping multiple set-level layers in one action is not exposed yet.
- **CI was not executed in this session.** All commands were run locally.

## Decisions and scope changes

- ADR-0007 records ordered artboard semantics, explicit panorama offsets, shared-layer scope, per-slice rendering, culled thumbnails and the store-only ZIP writer.
- `captureSlot.artboardId` and `artboard.panorama.offset` were added as optional backwards-compatible fields; no destructive migration was needed.
- No subscriptions, pricing, billing or payment code was added.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
