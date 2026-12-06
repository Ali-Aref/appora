# ADR 0015 — Additive v2 visual effects and redaction model

- **Status:** Accepted
- **Date:** 2026-12-06
- **Sprint:** 12

## Context

Sprint 12 needs mesh gradients, reusable patterns, image filters, magnifiers/callouts,
perspective mockups and redaction. Existing v1 documents must keep opening, and browser previews
must match worker exports.

## Decision

1. Bump the design-document schema to **v2** and register an additive v1→v2 migration. All new
   fields are optional so v1 documents parse unchanged.
2. Add paint variants `mesh-gradient` and `pattern`. Mesh stops are soft radial lights over a
   solid base. Patterns are generated as deterministic canvas tiles; no SVG filters are needed.
3. Add optional `filters` to image/device layers and optional `redactions` (normalised regions,
   blur/pixelate/solid). Redactions are applied to rendered derivative pixels; source assets are
   never mutated. Redaction support is part of export parity tests because it is privacy-critical.
4. Add a `callout` layer that references a source layer (or asset) and draws a zoomed crop with a
   ring, optional connector and label. It is an editable vector layer, not flattened artwork.
5. Add optional `perspective` to device layers, rendered as a deterministic affine approximation.
   It is documented as pseudo-3D, not a true mesh.
6. Add `provenance` to layers and artboard backgrounds. Generated content is labelled with
   provider/model/time/licence.
7. Keep one shared draw implementation (`packages/renderer`) for browser and worker; all new
   effects are implemented there and covered by unit/parity tests.

## Consequences

- Older documents need no manual migration; unknown future effects remain additive.
- Canvas filter support varies slightly by browser; the studio warns when the primitive is
  missing and worker output is still validated after encoding.
- Redaction is destructive only in the derivative; the original private asset remains until the
  user deletes it under the normal retention policy.
- Callouts reference another layer, so deleting the source leaves a missing-asset warning rather
  than silently drawing unrelated content.
