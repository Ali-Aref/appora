# Store specification verification

## Local checks (implemented and testable)

- Exact output dimensions, PNG/JPEG format, no alpha for JPEG, and store byte limits are
  validated after encoding by `apps/worker/src/export-runner.ts`.
- Screenshot order, device group and locale directory mapping come from the immutable export
  plan; tests cover deterministic sorting and duplicate detection.
- Feature graphics are a separate artboard kind with their own size and limit.
- The active store registry is versioned by administrators; export creation snapshots the exact
  specification version and existing jobs keep it.
- Public `/store-sizes` renders the same source-backed registry.
- Malformed registry updates are rejected before publication and rollback republishes an
  immutable prior version.

## External checks (require store accounts)

These were **not** performed in this environment and must not be claimed as verified:

- Upload a small export set to an Apple App Store Connect test listing and a Google Play
  internal-testing listing.
- Confirm the remote listing shows the expected device group, locale, order and image bytes.
- Confirm current Apple/Google documentation, limits, alpha rules and API deprecations at the
  time of release.
- Record console screenshots/listing IDs and the reviewer in the release ticket.

## Release rule

A local validation pass proves file shape and deterministic output. It does not prove store
acceptance. Keep manual ZIP export available even when publishing integrations are disabled.
