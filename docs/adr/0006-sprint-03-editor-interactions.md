# ADR-0006 — Sprint 03 editor interaction and recovery model

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Sprint 03 turns the persisted starter layout into a professional single-artboard editor. The editor needs predictable undo/redo, grouped gestures, multi-selection, snapping and recovery without serializing framework state into the design document.

## Decision

1. **The design document remains the single source of truth.** Canvas selection, camera, panning, marquee state, hover state and context menus stay in the Zustand studio store or component state. Nothing framework-specific is serialized into `@appora/design-document`.
2. **All document changes are commands.** Structural edits (add, delete, reorder, duplicate, group, ungroup, guide changes) and property edits run through `@appora/editor-core` command builders. `DocumentHistory` owns ordering and exposes human labels for the UI.
3. **Continuous gestures are one transaction.** Drag, resize, rotate and guide dragging call `beginDrag`/`endDrag`, so a pointer gesture creates exactly one undo step even when it emits many `layer.translate`, `layer.size.set` or `layer.transform.set` commands.
4. **Selection and geometry are derived.** `apps/web/lib/studio/bounds.ts` walks nested groups to resolve world bounds, hit testing, marquee selection, snapping targets, alignment and distribution. The canvas and inspector therefore agree without duplicating geometry rules.
5. **Preview rendering is deferred to an animation frame and capped by fit scale.** Asset loads are cached, fonts are verified by the shared renderer and the canvas re-renders only when the document, artboard, assets or scale change. Panning and selection overlays do not re-render the canvas.
6. **Local recovery is a browser draft, not a second server revision.** Every edit writes a document snapshot to `localStorage` keyed by release or fixture. A successful server save clears the draft. On load, the studio offers restore/discard instead of silently overwriting either side.
7. **New layer capabilities are additive schema changes.** Line, arrow and icon shapes, artboard guides and richer shape/image patches extend the existing v1 schema without a breaking migration. Older documents parse unchanged; new optional fields receive safe defaults.

## Consequences

- Undo/redo is deterministic and testable outside React.
- Locked and hidden layers are enforced consistently in commands, hit testing and export.
- The renderer remains shared by browser preview, exact-size export and the worker.
- The browser draft can conflict with a newer server revision; restore is explicit and the normal save path still uses optimistic revision checks.
- Nested rotated groups are approximated with axis-aligned world bounds. Precise per-child rotation accumulation is deferred until grouping/transform requirements grow.
