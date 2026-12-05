# ADR-0010 — Store specification registry and trustworthy export pipeline

- **Status:** Accepted
- **Date:** 2026-12-05
- **Sprint:** 07

## Context

Appora must produce files that a user can upload to App Store Connect and Google
Play without silent surprises. Store rules change, and a validation result must
never be presented as a guarantee of review approval. Rendering Chromium work
inside a Next.js Route Handler is unsafe: request lifetimes, memory limits and
serverless file systems are all wrong for batch image work.

## Decision

1. **Versioned specification registry.** `@appora/store-specs` contains
   immutable, code-defined store specifications with a version, verification
   date, official source links, accepted dimensions, orientations, formats,
   alpha rules, screenshot counts and feature-graphic rules. The registry was
   verified against the official Apple App Store Connect and Google Play Help
   pages on 2026-12-05. Unknown or changed rules require a new version and a
   review; editing a published rule in place is not allowed.
2. **Separate validation.** `@appora/export-core` validates the immutable
   snapshot before a job exists. Blockers stop enqueueing, warnings identify
   actionable design risk (resampling, capture assignment, text fitting,
   synthetic captures) and notes record advisory storefront behaviour.
3. **Immutable snapshot.** A Route Handler resolves the release revision,
   workspace-owned asset metadata/checksums, fonts, request and specification
   versions into one JSON snapshot. The snapshot is persisted in
   `export_jobs.snapshot` and in private storage before any rendering begins.
4. **Route Handlers only validate and enqueue.** With Redis configured, the
   long-lived BullMQ worker renders. Local development without Redis uses a
   detached worker process that executes the same runner against the shared
   private data directory. Neither path renders Chromium inside the Next.js
   request.
5. **Result-file protocol.** The worker writes `result.json` and `export.zip`
   atomically under the private storage prefix. It does not open PGlite or
   PostgreSQL. GET routes reconcile the database index with the result file.
   This keeps local PGlite single-writer safety and gives production workers a
   narrow, serialisable boundary.
6. **Deterministic ZIP.** Paths are sanitised and ordered store → locale →
   target → artboard. The manifest records order, locale, dimensions,
   specification version, byte count and SHA-256 per decoded file. ZIP metadata
   uses the snapshot timestamp so retries are reproducible.
7. **Decoded-output validation.** The worker re-encodes with Sharp, removes
   alpha, verifies format, exact dimensions, byte limits and checksums, and only
   then writes a completed ZIP. A cancel marker is checked between files; a
   cancelled job never publishes a partial archive.
8. **Feature graphics are artboards.** Google Play feature graphics use a
   dedicated `kind: "feature-graphic"` artboard at 1024×500. They are emitted
   separately from the ordered screenshot sequence and validated for size,
   alpha and format.

## Consequences

- Store rules are auditable and reproducible in exports.
- Workers need shared storage access, not database access.
- Local development without Redis can still exercise the real renderer, but the
  fallback uses `pnpm` and `tsx`; production should run the BullMQ worker.
- The registry is code-defined like the built-in template catalog. An admin
  authoring/publish UI is deferred, and a registry change requires a release.
- A successful validation remains advisory. Store acceptance is only proven by
  uploading to a non-production listing, which is recorded as an external
  verification item.
