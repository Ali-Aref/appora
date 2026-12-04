# ADR-0003 — Engine-independent design document and migrations

- Status: Accepted for Sprint 01
- Date: 2026-12-04
- Deciders: Appora engineering
- Supersedes: none

## Context

A screenshot project must survive renderer changes, editor rewrites and feature additions. The plan requires a versioned document, stable layer IDs, capture slots, tokens, variants and explicit migrations. It also warns against persisting Konva objects.

## Decision

- `@appora/design-document` owns the canonical Zod schema and TypeScript types.
- Every persisted document has `schemaVersion`, stable `id`, monotonically increasing `revision`, ordered `artboards`, `sharedLayers`, `tokens`, `captureSlots`, `strings` and `variants`.
- Layers are a discriminated union with stable IDs: `shape`, `text`, `image`, `device`, `group`.
- Asset references use semantic IDs (`assetId`, `captureAssetId`); never raw filesystem paths or public URLs.
- Text layers carry direction (`ltr`/`rtl`/`auto`), alignment, wrapping box, max lines and overflow policy.
- Panorama layers are marked `panorama: true` and are resolved in a shared coordinate space; each artboard declares a `sliceIndex` and `sliceWidth`.
- `parseDesignDocument` migrates forward first, then validates. Migration entries advance exactly one version, are append-only after release and have tests.
- Future versions are rejected with `UNSUPPORTED_VERSION`; documents are never partially interpreted.
- Serialization is plain JSON. Editor framework state (Konva/DOM objects, undo stacks, selections) is never serialized.
- The editor uses commands (`applyDesignCommand`) and `DocumentHistory` for undo/redo. A pointer drag is one transaction, even though it produces many translate commands.

## Consequences

- The worker, browser, future API and future CLI can all consume the same document.
- Schema bumps require a migration, fixture and test in the same change.
- Unknown fields are stripped by Zod object parsing. Intentional forward-compatible extensions should use explicit optional fields or a version bump.
- Revision conflict handling belongs to the persistence layer (Sprint 02), not the document parser.

## Verification

- Schema round-trip test.
- Rejection of newer schema versions.
- Typed migration-runner test with a synthetic v0 → v1 migration.
- Fixtures parsed at module load so invalid documents fail at test/build time.
