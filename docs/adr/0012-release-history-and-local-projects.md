# ADR-0012 — Release workflow, dependency reuse and local-only projects

- **Status:** Accepted
- **Date:** 2026-12-05
- **Sprint:** 09

## Context

Sprint 09 adds repeatable app releases, revision recovery, semantic capture replacement, selective regeneration and a confidential browser-only workflow. The studio already stores every save as an immutable `design_revisions` row, and export jobs already snapshot the document, assets, fonts, specifications and request.

The new requirements must not mutate shipped releases or silently reuse outputs after a change. Local-only mode must never upload documents or captures, while remaining honestly distinct from full offline support.

## Decisions

### Releases and checkpoints

- A release owns an arbitrary number of immutable revisions. Release metadata (`notes`, `status`, `archivedAt`, `duplicatedFromId`) is additive; no revision is rewritten.
- Duplicating a release copies the latest source revision into a new release at revision 0 with a fresh document ID. The source release and all of its revisions remain untouched.
- Archived releases are read-only. Users duplicate them to continue editing.
- Checkpoints are named pointers to an immutable revision (`release_checkpoints`). They do not copy document bytes and remain valid when later revisions are added.
- Restore-as-new reads the selected revision, clones its document, assigns the next revision number and inserts it as a new revision. History is never deleted, so earlier export snapshots remain identifiable by release, revision and job ID.

### Semantic capture replacement

- `@appora/release-core` owns the pure impact and replacement logic. A query targets `semanticKey`, slot, platform/family/locale or an artboard scope.
- Replacement updates matching capture slots and the device/image layers those slots drive. The original document is deep-cloned, and the server writes one new revision.
- The impact preview runs against the same pure function as the write path, so the UI cannot promise a different scope from what is applied.

### Comparisons and selective regeneration

- `compareDocuments` classifies changes as capture, style, translation or structure and reports affected artboards. It ignores revision metadata and timestamps.
- Each planned output has a dependency hash over the localized artboard, shared layers, tokens, relevant strings/variants, referenced asset hashes, font identity, renderer version, store specification version and output encoding options.
- A baseline export job can be supplied explicitly. The new job reuses a previous file only when both jobs produce the same path and the dependency hash matches, then the worker re-validates the baseline checksum before copying it. Missing, expired or tampered baselines fall back to a full render.
- Reuse is not implicit: the user selects a baseline in the export dialog, and the job records `baselineJobId` and `reusedFileCount`.

### Local-only projects

- Local projects live in IndexedDB (`projects` and `assets` stores) with capture bytes stored as browser `Blob`s. The studio saves through the same document schema and renderer.
- Local ZIP export builds the normal deterministic export plan, renders in the browser, and writes the manifest and ZIP without any server request.
- Portable bundles are store-only ZIP archives containing `bundle.json` plus `assets/*`. Import validates the manifest and document schema, entry paths, sizes, CRC integrity, duplicate IDs and all referenced captures before writing to IndexedDB.
- Local assets are remapped to fresh IDs on import so importing the same bundle twice cannot overwrite another project's assets.
- Migration to cloud is an explicit dialog listing the document, capture count and byte count. It requires an authenticated workspace/app and re-validates every capture through the normal upload pipeline before creating a cloud project.
- The UI states that browser storage is evictable and that app shell/static requests may still occur. Local-only mode is not described as complete offline support.

## Consequences

- Old releases are cheap to keep: only release metadata and checkpoint rows are added, not copies of every revision.
- Selective regeneration is deterministic and conservative. A false negative causes a re-render; it never reuses a stale file.
- Dependency hashes use a stable non-cryptographic FNV pair. They select reuse, not security boundaries; the worker still verifies the stored file checksum.
- Local projects are tied to a browser profile. Portable bundles are the recovery and transfer mechanism.
- Server-side local import can be memory-heavy for very large bundles; imports are bounded to 200 captures and the normal per-capture limits.
