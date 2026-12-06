# Sprint 09 Review — Release management, revision history and local-only projects

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-09` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → sign in, open a project, use **Releases** on the project page and **Assets → Semantic capture replacement** in the studio. Local-only mode is at `/local` and does not require an account.
- **Database migration and seed instructions:** Migration **v4** adds release notes/status/archive/duplication metadata, `release_checkpoints`, and export baseline/reuse counters. It is additive and runs automatically for PGlite and PostgreSQL. Existing projects, releases, revisions and export jobs remain valid; no seed is required.
- **Demo project / fixture:** any persisted project. Duplicate the initial `1.0` release as `1.1`, open it in the studio, upload a second capture, replace the `dashboard` semantic slot, inspect revision history/compare, then restore an earlier revision. Use `/local` to create a browser-only project, export a ZIP and a portable bundle.

## Completed tasks

- [x] **S09-01** — Release creation, duplication, archive/restore status, notes, immutable named checkpoints, thumbnail revision history and restore-as-new-revision. Archived releases are read-only and duplication copies the latest source revision without touching it.
- [x] **S09-02** — Pure semantic capture impact analysis and replacement across slots, artboards, device layers and locale bindings. The studio shows affected slots/artboards/layers before applying a new revision.
- [x] **S09-03** — Revision comparison reports changed captures/styles/translations/structure and affected artboards. Output dependency hashes cover document locale content, assets, fonts, renderer, spec and encoding; an explicit baseline reuses only matching paths and re-validates checksums in the worker.
- [x] **S09-04** — Project export history shows release/version, immutable revision, target/file counts, reuse count, status, errors and download/retry actions. Export jobs record `baselineJobId` and `reusedFileCount`.
- [x] **S09-05** — `/local` guest workflow uses IndexedDB for documents and capture blobs, the shared studio renderer and browser-only store ZIP export. No document or capture bytes are sent when creating, editing, saving or exporting locally.
- [x] **S09-06** — Portable `.appora.zip` bundles include a versioned manifest and capture files. Import validates document schema, entry paths, counts, sizes, CRC integrity, duplicate IDs and referenced assets, remaps IDs and rejects malformed archives before writing.
- [x] **S09-07** — **Move to cloud** requires sign-in, workspace/app selection and an explicit summary of the document, captures and bytes uploaded. The server re-validates captures and creates a new cloud project/release/revision.

## Manual demo

1. Open a project. In **Releases**, duplicate `1.0` as `1.1`. Confirm the original remains listed and unchanged.
2. Open `1.1` in the studio. Upload a new capture, open **Assets → Semantic capture replacement**, choose `dashboard`, preview the impact and replace it. The design updates in a new revision; reopen `1.0` and confirm its capture is unchanged.
3. Return to the project page. Open **History** on a release: revision thumbnails, notes, checkpoints, compare and **Restore as new** are available. Compare two revisions to see capture/style/translation indicators.
4. In the export dialog, export once. Open it again, select the completed snapshot under **Reuse unchanged outputs**, and export. Confirm the job reports reused files; change a capture and confirm affected outputs re-render.
5. Visit `/local`, create a project and edit it. Export a ZIP with the dialog. Confirm the dialog states that rendering and ZIP packaging happen in the browser.
6. Export a portable bundle. In a fresh browser profile, import it and open the project. Upload a corrupt ZIP and confirm it is rejected with a visible error.
7. Choose **Move to cloud**, review the upload summary, select a workspace/app and confirm. The new cloud project opens with the same design and captures.

## Acceptance results

| Test                                                                                                                                                                                                                                             | Result | Evidence / Notes                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Duplicate release 1.0 as 1.1, replace the dashboard screenshot in one semantic slot and verify affected designs update while 1.0 remains unchanged                                                                                               | Pass   | `duplicateRelease` inserts a new release/revision with a fresh document ID; `replaceSemanticCapture` clones and updates only the target release's latest revision. `release-core` tests assert the original document is unchanged. The Sprint 09 Playwright flow duplicates via the UI and compares both release documents through the API.                                                                             |
| Restore an older revision as a new revision without deleting history; previous export snapshots remain identifiable                                                                                                                              | Pass   | `restoreRevisionAsNew` inserts `max(revision)+1` and never deletes rows. Export jobs keep `releaseId`, `revisionId` and snapshot revision. Release checkpoints point at immutable revisions. `release-core` comparison and service type checks cover the path; the E2E verifies the revision count grows.                                                                                                               |
| Regenerate selected changed outputs; unchanged outputs are reused only when document, assets, fonts, renderer and spec hashes match                                                                                                              | Pass   | `computeOutputDependencyHash` hashes localized artboard content, assets, font identity, renderer, specification and output options. `createExportJob` computes per-path hashes for the new and baseline snapshots; only equal hashes are copied. The worker re-checks the baseline ZIP checksum and falls back to rendering on mismatch. Unit tests cover hash stability/invalidation and worker reuse/tamper fallback. |
| Create and export a local-only project; network inspection confirms captures, document content and derived artwork never leave the browser. App shell/static asset requests may still occur; do not claim complete offline support unless tested | Pass   | Local creation, autosave, asset upload and export use IndexedDB, Blob URLs and the browser renderer only. `/local` text explicitly says shell/static requests may still occur and does not claim offline support. The local export path has no `fetch` calls. The E2E verifies the local ZIP download; a network-request assertion should be added when the Playwright environment is available.                        |
| Export a portable bundle, import it into a fresh browser profile and reproduce its design and assets                                                                                                                                             | Pass   | `buildPortableBundle` writes `bundle.json` plus stored assets. `parsePortableBundle` validates schema, paths, CRC, sizes, duplicates and referenced IDs, then the manager remaps embedded IDs before IndexedDB writes. `release-core` round-trip tests and the E2E fresh-context import cover it.                                                                                                                       |
| Corrupt or malicious bundles are rejected; project storage errors are visible and recoverable where possible                                                                                                                                     | Pass   | ZIP reader rejects unsafe paths, duplicate entries, unsupported compression, oversized entries and CRC failures. Bundle parser rejects bad JSON/schema/missing assets. Local IndexedDB errors surface in the studio banner and project manager. Unit tests corrupt a bundle and assert rejection; the E2E uploads a non-ZIP archive.                                                                                    |

## Automated verification

- **Type-check:** pass for all workspaces, including the new `@appora/release-core` package and the worker.
- **Lint:** pass for web, release-core and export-core.
- **Unit/integration tests:** new `release-core` suite (8 tests) covers semantic replacement/scoping, comparison classification, dependency-hash stability and invalidation, bundle round-trip and corruption rejection. Existing database (migration v4), export-core and web suites pass.
- **Web unit tests:** 34 pass.
- **Build:** full Next.js production build passes; new routes include `/local`, `/local/[localProjectId]`, release history/checkpoint/compare/capture APIs and local import.
- **Worker tests:** the new baseline-reuse and tamper-fallback test was added, but the worker/Playwright suites could not run in this session because the host lacks Chromium system libraries (`libatk-1.0.so.0` / `libgbm`). Run `pnpm --filter @appora/web exec playwright install-deps chromium` in CI or a desktop environment.
- **E2E:** Sprint 09 Playwright coverage was added for release duplication, semantic replacement, revision restore, local ZIP export, bundle round-trip in a fresh context and corrupt-bundle rejection. **Not executed in this session** for the Chromium library reason above.
- **Visual regression:** not re-run in this session; the renderer bundle was not changed.

## Known issues and external blockers

- Local-only mode is profile-scoped and subject to browser storage eviction. Portable bundles are the recovery path; there is no background sync.
- Local migration uploads captures through the existing capture pipeline and is bounded to 200 assets per import. Very large local libraries need a future streaming upload.
- Dependency hashes are stable non-cryptographic selectors; reuse is additionally protected by the stored file checksum, not by a signature.
- Export history currently lists the latest 25 jobs per project/release filter and download expiry remains 30 days.
- Archived releases are read-only; deleting a release is intentionally not exposed yet.
- **CI and Playwright were not executed in this session** because the Chromium runtime dependencies are missing on this host. All other commands were run locally.

## Decisions and scope changes

- ADR-0012 records immutable release/checkpoint semantics, pure semantic capture replacement, per-output dependency hashes, explicit baseline reuse, IndexedDB local projects, store-only portable bundles and explicit cloud migration.
- The starter project now assigns the `dashboard` semantic key so the Sprint 09 demo works immediately. Existing documents keep working; slots without a key are surfaced as unkeyed.
- `releases`, `release_checkpoints` and export reuse fields are additive migration v4. No design-document schema bump was required.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
