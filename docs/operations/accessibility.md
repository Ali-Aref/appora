# Accessibility review — v1.0

## Implemented

- Global “Skip to content” link and a single `#main-content` target.
- Visible focus rings for keyboard users; dialogs use Radix focus management and labelled
  close buttons.
- Studio layer list is a DOM-based, keyboardable alternative to canvas-only controls.
  Layers can be selected, renamed, hidden, locked, reordered, duplicated, grouped and deleted.
- Inspector fields are labelled and grouped; new AI, filter, perspective, redaction and callout
  controls use labelled inputs, `aria-pressed` tab buttons and textual status.
- Colour is never the only signal: contrast findings include ratios and “below AA” text;
  render warnings and errors have icons plus text.
- Reduced-motion media query disables non-essential animation and smooth scrolling.
- Increased-contrast preference strengthens borders and muted text.
- Live regions announce render warnings, save state and AI status where appropriate.
- Canvas has an accessible name and the surrounding UI exposes the same operations through
  the layer tree and inspector.

## Manual checks

1. Tab through the landing page, gallery, sign-in and studio. Confirm focus is always visible
   and the skip link is first.
2. Open every dialog with the keyboard, press Escape, and confirm focus returns to the opener.
3. Use the studio with the canvas hidden from the accessibility tree: add, rename, reorder and
   delete a layer using the layer list only.
4. Check contrast of body text, muted text, primary buttons and warning banners in light and
   dark themes. Record any pair below 4.5:1 (normal text) or 3:1 (large text/UI).
5. Enable reduced motion and confirm no content depends on animation.
6. Run a screen reader over the AI panel: tabs, consent, generated candidates and apply/reject
   actions must be announced without reading decorative icons.

## Known limitations

- The canvas itself is pointer-oriented. Keyboard nudge, undo/redo, selection via the layer
  tree, alignment and inspector editing are available; freeform resize/rotate remains a
  pointer interaction. This is tracked as a non-blocking limitation for v1.0.
- Zoom-and-pan uses mouse/trackpad plus the topbar controls; a dedicated keyboard pan mode is
  not implemented.
- Very large layer trees remain usable but verbose for screen readers. Search/filter is not yet
  available in the layer tree.
- Automated axe/Pa11y runs are not part of CI on the current host. Add them when Chromium
  system libraries are available, and record the report with the release checklist.
