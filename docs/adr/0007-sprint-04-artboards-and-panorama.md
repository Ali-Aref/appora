# ADR-0007 — Sprint 04 artboard sets, shared layers and panorama geometry

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Sprint 04 makes the editor screenshot-set oriented. Artboards must be ordered, reusable shared layers must render across them, panorama objects must cross slice boundaries, and exports must remain deterministic without creating oversized canvases.

## Decision

1. **Artboard order is the document order.** `designDocument.artboards` is the single ordering source for thumbnails, navigation and ZIP export. Reorder commands swap adjacent entries; export enumerates the array and prefixes files with a zero-padded index.
2. **Panorama geometry stores an explicit offset.** Each slice keeps `sliceIndex`, `sliceWidth` and an optional `offset` in panorama coordinates. New sets write cumulative offsets so artboards with different widths still align; older documents fall back to `sliceIndex * sliceWidth`. Shared layers with `panorama: true` are offset by `-artboardPanoramaOffset(artboard)` when drawn or hit-tested.
3. **Shared layers are document-level.** `document.sharedLayers` renders before artboard-local layers. A shared layer without `panorama` uses per-artboard coordinates; a panorama shared layer uses the common set coordinate space. Moving a layer between artboard and set adjusts its x position by the slice offset so the visual position is preserved.
4. **Rendering remains per artboard.** Each slice is rendered into its own exactly sized canvas. There is no giant panorama bitmap, so memory stays bounded and slice edges are clipped by the normal artboard clip. The presentation view places the independent renders edge-to-edge for verification.
5. **Per-artboard capture slots are explicit.** `captureSlot.artboardId` binds a slot to a screen. Replacing a capture updates only that artboard's device layers and slot. Legacy slots without `artboardId` are inferred from their device layer.
6. **Thumbnails are culled and debounced.** Each thumbnail observes intersection before rendering, waits 140ms after edits and then renders on an animation frame. A shared asset cache and fit-scale rendering keep thumbnail work off the interaction path.
7. **Multi-screen export uses a dependency-free store-only ZIP.** PNGs are already compressed, so the client writes ordered local and central headers with CRC32. This avoids adding a compression library and makes file order explicit.
8. **Schema changes remain additive.** `captureSlot.artboardId` and `artboard.panorama.offset` are optional; existing v1 documents parse without a destructive migration.

## Consequences

- Undo/redo and autosave cover artboard creation, duplication, deletion, reordering, panorama configuration and shared-layer changes through ordinary commands.
- Shared style edits update every artboard that renders the shared layer, while artboard-local overrides remain independent.
- The panorama view and export share the same renderer, so continuity is verified with ordinary golden/parity tests.
- Grouped panorama layers use an axis-aligned world-bounds approximation, consistent with the Sprint 03 nested-transform limitation.
