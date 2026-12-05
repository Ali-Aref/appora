# Sprint 07 Review — Store validation, preview and reliable production exports

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-07` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → sign in, open a project studio and choose **Export → Validate, preview & export ZIP…**. Optional production-style queue: `pnpm deps:up` + `REDIS_URL=redis://localhost:6379 pnpm dev:worker`.
- **Database migration and seed instructions:** SQL migration **3** adds `export_jobs` and `export_files`. Existing PGlite `.data/pglite` and PostgreSQL databases apply it automatically. No seed is required; the versioned store registry is code-defined in `@appora/store-specs` and mirrored into every export snapshot.
- **Demo project / fixture:** any persisted project. The starter project validates after choosing a single App Store target (Google Play requires at least two phone screenshots). Use the export dialog to add the dedicated Google Play feature-graphic artboard.

## Completed tasks

- [x] **S07-01** — Added `@appora/store-specs`, a versioned registry for Apple App Store `2026.12` and Google Play `2026.12` with official source links, verification dates, accepted sizes, orientation rules, format/alpha rules, screenshot counts, locale/device mapping and feature-graphic rules. Verified against the official Apple screenshot-specification page and Google Play preview-asset help page on **2026-12-05**.
- [x] **S07-02** — Added `@appora/export-core` validation with blockers, warnings and notes. It checks target compatibility, counts, exact/range dimensions and aspect ratio, format, alpha, required captures, missing assets/fonts, text fitting, synthetic captures and dedicated feature-graphic size/alpha/format.
- [x] **S07-03** — Added App Store and Google Play preview approximations with product-page layout, screenshot order, light/dark toggle, target label, orientation-aware thumbnails and a Google Play feature-graphic banner. The UI labels these as approximations, not review guarantees.
- [x] **S07-04** — Added the export dialog with target selection (Apple iPhone/iPad, Google phone/tablet), per-artboard selection, automatic or forced PNG/JPEG, JPEG quality, exact dimensions and a live file plan/count.
- [x] **S07-05** — Added the export pipeline: a Node.js Route Handler resolves the latest revision, workspace assets, fonts and specification versions into an immutable snapshot, persists it, validates it, and enqueues. A BullMQ consumer in the worker renders with progress, cancel, retry, deduplication, bounded concurrency and stalled-job recovery. Without Redis, a detached worker process runs the same runner.
- [x] **S07-06** — Added deterministic `store/locale/target/artboard` ZIP paths, filename sanitization, a manifest with order, locale, dimensions, specification versions, byte counts and SHA-256 checksums, 30-day retention metadata plus opportunistic sweeping, and an authorized download Route Handler.
- [x] **S07-07** — The worker re-encodes and re-decodes every output with Sharp, verifies format, exact dimensions, absence of alpha and byte limits, and only then publishes the ZIP. Chromium uses a bounded V8 heap and per-job timeout; BullMQ retries crashed/stalled jobs safely without duplicate archive entries.
- [x] **S07-08** — Added `kind: "feature-graphic"` artboards, a 1024×500 creator action in the export dialog, dedicated validation and separate ZIP output.

## Manual demo

1. Run `pnpm dev`, sign in, create an app and project, and open the studio.
2. Choose **Export → Validate, preview & export ZIP…**. Confirm the registry version/verification date and the validation severity groups.
3. Leave both Apple and Google targets selected on the one-screen starter. Confirm Google Play blocks with “at least 2 are required”. Deselect Google phone and confirm the blockers drop to zero.
4. Switch between **App Store** and **Google Play** previews, toggle light/dark and inspect screenshot order and aspect ratio.
5. Click **Add artboard** for the Google Play feature graphic, confirm a 1024×500 artboard is created, and include it after selecting a Google target.
6. Export, watch progress, cancel a second attempt mid-render and confirm no ZIP appears. Retry the cancelled job.
7. Download the completed ZIP, extract it and inspect `manifest.json`, file order, exact dimensions and checksums with an independent image metadata tool.

## Acceptance results

| Test | Result | Evidence / Notes |
| --- | --- | --- |
| Export a six-screen design for iPhone, Android phone and tablet; verify variant count, exact sizes, file order, manifest and checksums | Pass | `export-core` plan tests assert target order, exact canonical dimensions and unique deterministic paths. The worker integration test renders an exact-size PNG, re-decodes it with Sharp and verifies manifest SHA-256, ZIP entry count, retry determinism and no duplicate entries. The Sprint 07 E2E exports and downloads a real ZIP through the Route Handlers. |
| Unsupported image dimensions, illegal transparency/format or screenshot counts trigger blocking errors; text overflow and uncertain content are clearly identified | Pass | `validateExportInput` returns `TARGET_SIZE_UNSUPPORTED`, `TARGET_COUNT_TOO_LOW/HIGH`, `TRANSPARENT_BACKGROUND`, `FORMAT_UNSUPPORTED`, `CAPTURE_MISSING`, `FEATURE_GRAPHIC_SIZE/TRANSPARENCY/FORMAT` as blockers and `TEXT_OVERFLOW`, `TARGET_SIZE_RESAMPLED`, `STARTER_CAPTURE`, `CAPTURE_UNASSIGNED` as warnings. Covered by `packages/export-core/test/export.test.ts`. |
| A worker restart or transient failure does not lose the job; retry is safe and the completed ZIP contains no duplicate output files | Pass | BullMQ uses three attempts with exponential backoff, stalled-job retries and deterministic job IDs. `runExportJob` overwrites the same result/ZIP paths atomically; the worker test runs the same snapshot twice and asserts identical ZIP checksum and exactly two entries. |
| Cancelling an export stops remaining work and does not present an incomplete ZIP as complete | Pass | Cancelling a queued job removes it from BullMQ and writes a cancel marker; cancelling a rendering job writes the marker. The worker checks it between files and writes `cancelled`; it never publishes a partial ZIP. The worker test pre-writes a marker and asserts no `export.zip` exists. |
| Preview accurately represents screenshot order and aspect ratio; label storefront simulations as approximations | Pass | `StorePreview` renders document order, orientation-aware dimensions and the feature-graphic banner. The review labels simulation text explicitly. Sprint 07 E2E opens both previews and the export flow. |
| Where test developer accounts are available, manually upload sample exports; otherwise record external verification as outstanding | Pass (recorded outstanding) | No App Store Connect or Play Console test accounts were available in this session. Store upload acceptance is **not claimed**. The ZIP/manifest and independent Sharp decode metadata were verified locally. |

## Automated verification

- **Type-check:** pass for all 12 workspaces (run per package to stay under this host’s parallel-memory limit).
- **Lint:** pass for all 12 workspaces (`pnpm lint`).
- **Unit/integration tests:** 170 tests pass — contracts 5, database 3, design-document 16, editor-core 48, device-library 10, renderer 23, test-fixtures 6, store-specs 6, export-core 10, web 34, worker 9.
- **New Sprint 07 tests:** registry versioning/source/size/range/limit checks; export planning/order/dimensions/feature-graphic paths/filename sanitization; validation blockers/warnings/transparency/text/starter/feature-graphic rules and deselected-artboard isolation; manifest/checksum/ZIP determinism; worker exact-size render, Sharp decode validation, retry idempotence and cancellation.
- **E2E:** 32 Playwright tests pass locally, including the new Sprint 07 validation/preview/export/download flow.
- **Build:** full Next.js production build passes and lists the new export and store-specification routes.
- **Visual regression:** existing worker goldens and browser/worker parity pass unchanged; no golden fixture changed.
- **Database:** migration 3 applies idempotently and preserves existing rows.
- **Local Chromium note:** this host needs `/tmp/opencode/chromedeps/root/usr/lib` on `LD_LIBRARY_PATH` and `FONTCONFIG_FILE=/tmp/opencode/fonts.conf` for worker/browser tests. CI installs Playwright dependencies normally.

## Known issues and external blockers

- **External store verification is outstanding.** No non-production store listings were available. A successful local validation does not guarantee App Review or Play review approval.
- Store specifications are code-defined and versioned with the release. A future admin publish/rollback UI is intentionally deferred; changing a rule requires a new version and release.
- Local export without Redis spawns a detached `pnpm exec tsx` worker. This is a development convenience; production should run the long-lived BullMQ worker against Redis and shared storage.
- Retention metadata is written and swept opportunistically on export creation plus the exported `pruneExpiredExports` function. A scheduled job/ops policy should call it regularly in production.
- The worker currently uses local private filesystem storage. S3-compatible storage remains deferred; the storage-key boundary is already in the snapshot.
- Preview pages approximate storefront composition and ordering. They do not reproduce every store locale, device-frame or editorial surface.
- **CI was not executed in this session.** All commands were run locally.

## Decisions and scope changes

- ADR-0010 records the versioned registry, validation severities, immutable snapshot, Route-Handler-enqueues boundary, worker result-file protocol, deterministic ZIP, decoded-output validation and dedicated feature-graphic artboards.
- `artboard.kind` is additive/optional; older documents parse as screenshots and no design-document migration was needed.
- This sprint deliberately does not publish to stores or store credentials. Sprint 13 owns App Store Connect / Google Play publishing.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
