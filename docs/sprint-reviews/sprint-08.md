# Sprint 08 Review — Localization studio and RTL rendering

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-08` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → sign in, open a project studio and choose the **Locale** tab in the left rail.
- **Database migration and seed instructions:** No SQL migration is required. Localization configuration, translations, glossary terms, localized capture slots and locale variants are additive fields inside the immutable design revision, so existing PGlite/PostgreSQL databases and projects open unchanged. No seed is required; the starter project now ships stable string IDs for its headline, subtitle and badge.
- **Demo project / fixture:** any persisted project. Add German and Persian from the Locale tab, translate the starter strings, assign locale captures for a device layer and export all locales in one ZIP. `rtl` fixture covers Pashto and mixed bidi in worker/browser parity tests.

## Completed tasks

- [x] **S08-01** — Added document-scoped locale configuration with source locale, direction, enablement, mirroring choice, explicit App Store/Google Play locale mappings, stable string IDs on text layers and draft/reviewed/stale translation status.
- [x] **S08-02** — Added the Locale tab with source/target translation rows, search, missing/draft/stale/reviewed filters, review actions, stable-ID binding for unbound text and a live locale canvas preview.
- [x] **S08-03** — Added base direction, canvas bidi/shaping through Chromium's text stack, pinned Noto Sans Arabic fallback for Arabic-script text, script-aware wrapping/fitting estimates and visible overflow diagnostics instead of silent clipping.
- [x] **S08-04** — Added locale- and layer-bound capture slots, base-capture fallback notices and blocking validation for required localized captures with no asset.
- [x] **S08-05** — Added optional RTL mirroring for text/shape layout, per-layer mirror opt-out/opt-in, per-locale layer variants and hard exclusions for device captures and images/logos.
- [x] **S08-06** — Added CSV/JSON translation export and validated import with stable IDs, quoted/multiline CSV parsing, spreadsheet formula protection, unknown-ID/locale rejection, source-row protection and duplicate-conflict reporting.
- [x] **S08-07** — Extended export planning, validation, worker rendering, manifests and ZIP folders to target × locale × artboard, with store-specific locale mappings and document-scoped glossary storage.

## Manual demo

1. Run `pnpm dev`, sign in and open a project studio. Confirm the starter headline, subtitle and badge already have stable string IDs.
2. Open **Locale → Add German**. Translate the headline and subtitle, mark the headline Reviewed and inspect the live preview.
3. Add **Persian**, enter Persian translations and confirm the preview switches to RTL with mirrored text/shape layout. Confirm the device capture is not flipped.
4. Edit the source headline. Confirm the reviewed translations become Stale and the German/Persian values remain intact.
5. Search the table, filter by Missing/Stale, export CSV, import it back, then import a CSV with an unknown ID and confirm the row report rejects it.
6. Assign a Persian capture to the phone layer, clear it and confirm validation blocks the required locale capture instead of hiding it.
7. Open **Export → Validate, preview & export ZIP…**, select three locales and an Apple target, export and inspect locale folders, localized screenshots, manifest locale/store-locale fields and the 54-file matrix in the test suite.

## Acceptance results

| Test                                                                                                                                                               | Result | Evidence / Notes                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Create English, German and Persian or Arabic variants; include Pashto and mixed-direction fixtures in automated rendering tests                                    | Pass   | Localization tests create en-US/de-DE/fa-IR catalogs; the E2E adds German and Persian and exports all three locales. The existing `rtl` fixture includes Persian, Arabic, Pashto and mixed numbers and is covered by browser/worker parity and worker golden tests.                                                                                          |
| Long translations either fit according to explicit rules or trigger visible overflow; text must not be silently clipped                                            | Pass   | `validateLocalization` and export validation emit `TRANSLATION_OVERFLOW`/`TEXT_OVERFLOW`; the Locale preview lists notices; worker rendering returns text-fitting warnings. `localization.test.ts` forces a translated fixed box to overflow and asserts the warning.                                                                                        |
| Arabic/Persian/Pashto letters render joined correctly; numbers and punctuation have expected bidi order in editor and worker exports                               | Pass   | The shared canvas renderer sets base direction, lets Chromium's HarfBuzz/bidi pipeline shape text and appends the pinned Noto Sans Arabic face without replacing the authored family. Renderer tests cover script detection, Pashto/mixed logical order; worker export test renders a translated Persian document; the RTL fixture golden remains unchanged. |
| Update source text; previously reviewed translations are marked stale without deleting translator edits                                                            | Pass   | The `text.set` command marks non-source rows stale and preserves values/source audit. `commands.test.ts` and `localization.test.ts` assert stale status and retained Persian text.                                                                                                                                                                           |
| Import and export a translation file, preserving stable IDs and rejecting malformed or unknown entries with a clear report                                         | Pass   | `csv.ts` exports stable-ID CSV/JSON and validates imports. Unit tests cover round-trip, quoted commas/newlines, formula injection, unknown IDs, disabled locales, read-only source rows and conflicts. The Sprint 08 E2E imports an unknown ID and asserts the visible report.                                                                               |
| Export six artboards × three devices × three locales = 54 images (when all combinations are valid); verify files, localized captures and locale directory mappings | Pass   | `export.test.ts` builds 6 artboards × 3 targets × 3 locales = 54 unique paths, asserts target → locale → artboard order, store locale folders and locale metadata. Worker tests render device × locale combinations and verify folder/manifest mapping; localization tests verify localized capture replacement and required-missing blockers.               |

## Automated verification

- **Type-check:** pass for all 13 workspaces (run per package to stay under this host’s parallel-memory limit).
- **Lint:** pass for all 13 workspaces (`pnpm lint`).
- **Unit/integration tests:** 196 tests pass — contracts 5, database 3, design-document 16, editor-core 53, device-library 10, renderer 26, test-fixtures 6, store-specs 6, localization-core 14, export-core 13, web 34, worker 10.
- **New Sprint 08 tests:** stable-ID catalogs and health counts; duplicate/unbound text; translation application and source fallback; RTL mirroring with device/logo exclusions; per-locale variants; localized capture replacement/missing blockers; source-edit staleness; CSV/JSON round-trip, quoting, formula protection, conflict/unknown rejection; localization validation; 54-file planning; localized worker render and manifest folders; script detection and Arabic fallback font stack.
- **E2E:** the new Sprint 08 Playwright flow adds German/Persian, reviews translations, rejects an unknown CSV ID, exports all locales and downloads the ZIP. Full suite: 33 Playwright tests pass locally.
- **Build:** full Next.js production build passes.
- **Visual regression:** existing worker goldens, including the RTL fixture, pass unchanged.
- **Database:** no migration; existing v1 documents parse because localization fields are additive with defaults.

## Known issues and external blockers

- Locale configuration, translations and glossary terms are revision-scoped. Workspace-level shared glossaries and translator-specific accounts are deferred.
- RTL mirroring uses the first artboard width for shared layers in multi-width panorama sets. Per-locale variants are the explicit escape hatch; a later sprint can mirror shared layers per artboard.
- CSV import reports row-level errors but applies valid rows in the same pass. A future bulk-review dialog can offer all-or-nothing staging.
- Automated translation is intentionally deferred to Sprint 12. The glossary is stored and editable now.
- Store locale identifiers are user-editable strings. Duplicate physical folders are blocked, but Appora cannot confirm a store’s accepted locale list beyond the configured mapping.
- External store acceptance remains unverified as recorded in Sprint 07; localization does not change that limitation.
- **CI was not executed in this session.** All commands were run locally.

## Decisions and scope changes

- ADR-0011 records stable string IDs, document-scoped locale configuration, explicit review status, visible source fallback, renderer-owned RTL, selective mirroring, layer-bound localized captures, safe CSV/JSON interchange and target × locale × artboard exports.
- `document.localization`, `layer.mirror`, `captureSlot.layerId` and extended translation rows are additive. No design-document schema bump or SQL migration was needed.
- The translation source remains the text layer itself. This avoids a second source of truth and makes stale detection immediate when designers edit copy.
- Locale layout overrides reuse the Sprint 05 variant model with `locale` set, so existing override/reset UI keeps working.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
