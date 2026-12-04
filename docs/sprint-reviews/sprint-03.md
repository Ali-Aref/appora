# Sprint 03 Review — Professional single-artboard visual editor

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-03` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → http://localhost:3000/studio or a persisted project at `/studio/[projectId]`
- **Database migration and seed instructions:** no new SQL migration. The document schema changes are additive and older v1 documents parse unchanged. With no `DATABASE_URL`, PGlite creates `.data/pglite` as in Sprint 02.
- **Demo project / fixture:** use `/studio` for the synthetic fixture demo or create a project through the dashboard for persisted editing. All layer creation happens in the UI; no code changes are required.

## Completed tasks

- [x] **S03-01** — Canvas pan/zoom/fit, rulers, marquee and shift multi-select, drag, resize, rotate, arrow-key nudging, space-drag panning, ctrl/command-wheel zoom and exact-size preview rendering. See `apps/web/components/studio/studio-canvas.tsx`, `apps/web/components/studio/studio-rulers.tsx`, `apps/web/lib/studio/bounds.ts`.
- [x] **S03-02** — Layer tree with nested rows, add menu, inline rename, reorder, duplicate, delete, lock/hide, nested selection, group and ungroup. See `apps/web/components/studio/layer-list.tsx` and structural commands in `packages/editor-core/src/commands.ts`.
- [x] **S03-03** — Text content editing and a full typography inspector: family, weight, size, line height, letter spacing, color, alignment, direction, padding, max lines, overflow and bounded wrapping. See `apps/web/components/studio/studio-inspector.tsx`.
- [x] **S03-04** — Rectangles, ellipses, lines, arrows and a vector icon set, with solid/linear/radial gradients, stop editing, opacity, borders and shadows. See `packages/design-document/src/schema.ts`, `packages/renderer/src/draw.ts`, `apps/web/components/studio/paint-editor.tsx`.
- [x] **S03-05** — Image crop window, cover/contain/fill, rotation, replacement, radius, rounded/circle masks and opacity. Uploads remain PNG/JPEG only; SVG is rejected before decode, so there is no unsanitised SVG path.
- [x] **S03-06** — Click rulers to add guides, drag guides to move, double-click to remove; smart snapping to artboard and layer edges/centres; align/distribute; copy/paste; keyboard shortcuts; canvas context menu.
- [x] **S03-07** — Command-based undo/redo for every structural and property edit, one transaction per drag/resize/rotate/guide gesture, debounced persistence, explicit save state, optimistic conflict handling and a local unsaved-draft restore/discard flow. See ADR-0006.
- [x] **S03-08** — Renderer tests cover every layer type, gradients, masks, shadows, groups, device frames, transforms, opacity, hidden layers and missing-asset warnings. Preview rendering is animation-frame deferred, capped at fit scale and only re-runs when the document/artboard/assets/scale change.

## Manual demo

1. Run `pnpm dev` and open `/studio`.
2. Add a **Text** layer and a **Rectangle** layer from the layer-tree **+** menu.
3. Choose a gradient fill in the inspector, adjust corner radius and add a border/shadow.
4. Add an **Icon**, **Line** and **Arrow**; change the icon and stroke colour.
5. Add an **Image**, then edit crop, fit and mask. Add a **Device frame** and replace its capture.
6. Shift-click several layers, then **Group**, align and distribute them.
7. Drag the selection, resize with a corner handle, rotate with the round handle and watch smart guides snap to the artboard and other layers.
8. Click the top or left ruler to add a guide; drag it and double-click to remove it.
9. Use **Ctrl/⌘ Z** to undo and **Ctrl/⌘ Shift Z** to redo. Verify one drag is one undo step.
10. Rename, reorder, duplicate, hide, lock and delete layers from the tree.
11. Reload the page and restore the offered local draft. For a persisted project, wait for **Saved** and verify the draft is cleared.
12. Export the current artboard and confirm the PNG includes text, gradients, borders, shadows, masks, images and the device frame.

## Acceptance results

| Test                                                                                                                         | Result | Evidence / Notes                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Create a complete screenshot from blank canvas with text, shape, device/capture and decorative images without modifying code | Pass   | Playwright adds text and a rectangle from the UI, groups them and undoes the group. The inspector creates every layer through normal commands.                                       |
| Keyboard and pointer operations work; a locked layer cannot be moved; hidden layers do not appear in export                  | Pass   | Arrow-key nudging and drag tests pass. Locked layers are filtered before move/resize/rotate; renderer tests assert hidden/zero-opacity layers produce no paint.                      |
| Undo/redo restores add/delete/reorder/transform/group changes; one drag gesture is one undo transaction                      | Pass   | Command tests cover add/delete/duplicate/reorder/group/ungroup/guides; studio and history tests verify grouped gestures.                                                             |
| Inspector, layer tree and canvas selection remain consistent                                                                 | Pass   | All three read the same store selection; e2e selects, renames and edits the same layer from tree, inspector and canvas.                                                              |
| Replacing a capture preserves frame geometry, crop policy and unrelated styling                                              | Pass   | Capture replacement is a `device.capture.set` command; inspector and e2e exercise replacement without touching width, fit, shadow or transform.                                      |
| Exported output matches the stored design within visual tolerance, including gradients, masks and custom fonts               | Pass   | Existing browser/worker parity and golden tests still pass (23 Playwright tests, 7 worker golden tests). New draw coverage exercises gradients, masks, rotations, scale and opacity. |

## Automated verification

- **Type-check:** pass, 10/10 workspaces (`pnpm turbo run typecheck --concurrency=1`).
- **Lint:** pass, 10/10 workspaces.
- **Unit/integration tests:** 91 tests pass (contracts 5, database 3, design-document 10, editor-core 21, device-library 5, renderer 19, test-fixtures 6, web 15, worker 7).
- **New Sprint 03 tests:** layer structure commands, guide commands, size/style validation, studio bounds/hit-testing/snapping/alignment, studio store grouping/recovery and a renderer coverage test for every layer type and transform combination.
- **E2E:** 23 Playwright tests pass locally, including the four new Sprint 03 editor scenarios (add/group/undo, rename/duplicate/delete, resize/rotate handles, ruler guide add/remove) plus the full Sprint 02 workspace slice.
- **Build:** full Turborepo build passes; `next build` produces the same 35 routes with the upgraded studio client bundle.
- **Visual regression:** committed goldens still match; no fixture or golden was changed in this sprint.
- **Database:** unchanged; existing migrations remain idempotent.
- **Local Chromium note:** this Arch host needs the extracted libraries under `/tmp/opencode/chromedeps` and `FONTCONFIG_FILE` for Chromium tests. CI installs Playwright dependencies normally.

## Known issues and external blockers

- **Nested rotated groups are approximated.** World bounds for hit testing, marquee and handles are axis-aligned; a rotated parent with a further-rotated child can be off by a few pixels when dragging. Severity: low for the single-artboard workflow.
- **Group resize changes the group box, not child scale.** Resize handles on a group update its clip/selection box; per-child proportional scaling is deferred to the multi-artboard sprint.
- **The demo studio at `/studio` still uses browser-local drafts only.** Real projects autosave to the server. The fixture demo is deliberately not a second backend.
- **Manual guides are per artboard and not yet snapped to by the ruler itself.** Smart snapping does use every guide.
- **Text editing happens in the inspector**, not as an on-canvas caret. Double-clicking text selects it and focuses the content field. An in-canvas rich text caret is deferred.
- **Worker batch export and ZIP packaging remain Sprint 07.** Sprint 03 exports one exact-size artboard PNG.
- **Local credentials remain a development identity path.** Production OIDC and recovery are still outstanding from Sprint 02.
- **CI was not executed in this session.** All commands were run locally.

## Decisions and scope changes

- ADR-0006 records the command/transaction, derived-geometry, deferred-preview and browser-draft decisions.
- Line, arrow and icon support and artboard guides were added as additive, backwards-compatible v1 schema fields; no destructive migration or golden fixture change was needed.
- No subscriptions, pricing, billing or payment code was added.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
