# ADR-0008 — Sprint 05 device presets, responsive layout and variants

- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Sprint 05 adapts one design to iPhone, Android phone, iPad and Android tablet without rebuilding every set by hand. The sprint needs versioned frame geometry, responsive constraints, per-device overrides, semantic capture slots and explicit missing-capture warnings, while keeping existing documents and golden renders unchanged.

## Decision

1. **Visual frames and store presets are separate objects.** `DeviceFrame` describes versioned geometry, screen mask, cutout, orientation support and licensing. `DevicePreset` describes the store-facing device class (capture size, platform, family, store key) and points at a frame. Replacing a frame never changes the preset or the capture binding, and a preset can outlive a frame restyle.
2. **Frame presentations share one screen mask.** Every base frame is available as realistic, minimal, clay and frameless. The style changes only body painting; the screen rectangle, aspect and capture fitting stay identical, so switching presentation cannot corrupt a design. Frameless geometry collapses the body to the screen and drops buttons/cutouts.
3. **Frames remain original vector assets.** No manufacturer artwork or trademarks are bundled. Licensing metadata (`license`, `note`, `attributionRequired`) ships with every frame and is displayed in the inspector.
4. **Responsive constraints are additive v1 layer fields.** `layer.layout` stores horizontal/vertical anchors, fixed/relative sizing modes and min/max bounds. `text.autoFit` and `text.minFontSize` add text-fitting rules. Older documents parse unchanged; no migration is required.
5. **Layout resolution is deterministic and renderer-independent.** `@appora/editor-core/layout` resolves anchors, relative sizes and clamps, and estimates wrapped text height for shrink-to-fit. The canvas renderer remains authoritative for painting and measures real text when `autoFit: "shrink"` is active.
6. **Variants are resolved views, not duplicated artboards.** A variant stores a preset/orientation/target size plus explicit layer patches. Resolution applies responsive layout first and patches last, so master edits inherit automatically and explicit overrides win until reset. Removing a patch restores the inherited result without deleting history.
7. **Semantic capture resolution never crosses platform or family.** Slots are matched by artboard, platform, family, locale and semantic key. A missing Android or tablet slot is reported as missing; an iOS phone capture is never silently substituted. Required slots surface explicit warnings in the Devices panel.
8. **Everything is a command.** Frame replacement, layout adaptation, capture-slot updates and variant patches run through `@appora/editor-core` commands, so they share undo/redo, autosave and transaction semantics with the rest of the editor.
9. **Renderer defaults are preserved.** The realistic frame branch and `autoFit: "none"` path keep the exact previous drawing operations. Existing golden images are unchanged.

## Consequences

- Users can adapt an artboard to another device preset, keep the same capture, and inspect a resolved variant preview without materialising duplicate artboards.
- Master typography and layout changes propagate to variants unless a property is explicitly overridden; reset is per property or per layer.
- Missing captures are visible problems instead of misleading exports.
- The layout engine's text estimate can differ from canvas measurement; shrink-to-fit is re-measured by the renderer, and a warning is emitted when the minimum font size still overflows.
- Variant previews are rendered in the Devices panel rather than replacing the main canvas; the main canvas always edits the master document, and variant overrides are set in the inspector.
