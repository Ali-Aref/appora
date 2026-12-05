# Sprint 05 Review — Device frame library and responsive layout engine

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-05` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → http://localhost:3000/studio or a persisted project at `/studio/[projectId]`
- **Database migration and seed instructions:** no new SQL migration. New document fields are additive optional v1 fields and parse without migration. With no `DATABASE_URL`, PGlite uses `.data/pglite` as before.
- **Demo project / fixture:** select the **Responsive · devices** fixture in the studio, or open any project. The Devices tab contains the preset, variant and capture-slot workflow.

## Completed tasks

- [x] **S05-01** — Versioned `DeviceFrame` geometry now carries style, screen mask, cutout, orientation support and licensing metadata (`license`, `note`, `attributionRequired`). `resolveDeviceGeometry` remains the single geometry source. See `packages/device-library/src/types.ts` and `frames.ts`.
- [x] **S05-02** — Six base frames cover iPhone, Android phone, iPad and Android tablet, each available as realistic, minimal, clay and frameless (24 curated frames). All geometry is original vector work; no manufacturer assets are bundled.
- [x] **S05-03** — The device inspector supports frame replacement, store preset, frame colour, orientation, capture fit, shadow and capture selection. `device.frame.set` changes only the visual frame; width and capture binding are preserved. Capture aspect is validated against the frame and orientation with an explicit warning. Multiple device layers per artboard are supported and listed in the Devices tab.
- [x] **S05-04** — `@appora/editor-core/layout` implements horizontal/vertical anchors, fixed/relative sizes, min/max bounds and text shrink-to-fit with a minimum font size. The inspector exposes every constraint, and the renderer honours `autoFit: "shrink"` with real canvas measurement.
- [x] **S05-05** — Device variants are created per preset/orientation, resolved from the master design plus responsive layout plus explicit patches. The inspector shows inherited vs overridden values and resets one property or the whole layer. See ADR-0008 and `packages/editor-core/src/variants.ts`.
- [x] **S05-06** — Capture slots carry platform, family, locale, semantic key and required flags. Resolution never crosses platform/family, and required missing or empty slots produce explicit warnings plus a full assignment UI in the Devices tab.
- [x] **S05-07** — Store presets are separate from visual frames. Fixtures cover portrait/landscape phone and tablet geometry, and the **Responsive · devices** fixture exercises constraints, variants and semantic slots.

## Manual demo

1. Run `pnpm dev` and open `/studio`.
2. Select the **Responsive · devices** fixture (or keep the phone fixture).
3. Select **Phone frame**, change **Frame** to a clay or frameless presentation and verify **Capture** keeps its value.
4. Open **Devices**, change **Master device** from iPhone to Android phone, then back to a tablet preset. Text and placement reflow; the capture binding stays.
5. Click **iPad Pro 12.9"** under **Device variants** and inspect the preview thumbnail.
6. Select **Headline**, change **Variant Font size**, verify it shows _overridden_, edit the master font size in the normal typography section, then **Reset Font size override** and verify it returns to _inherited_.
7. In **Capture slots**, change platform/family/locale or add a required slot without a capture and observe the warning.
8. Export one screen and confirm the device mask and dimensions match the artboard.

## Acceptance results

| Test                                                                                                                        | Result | Evidence / Notes                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change a master design from iPhone to Android and tablet; text, device placement and backgrounds reflow rather than stretch | Pass   | `artboard.responsive.apply` resolves anchors/relative sizes; store test adapts 1290×2796 → 1080×2400 and asserts a stretched band and preserved capture; Playwright changes the preset to Android phone.                                                               |
| Replace the visual frame without losing the source capture binding or corrupting the design                                 | Pass   | `device.frame.set` touches only `deviceId`, `deviceVersion` and `presetId`; Playwright switches to frameless and then Android, asserting the capture select value never changes.                                                                                       |
| Change master typography; variants inherit it except where a user has set an explicit override                              | Pass   | `resolveVariantDocument` applies layout then patches; editor-core test changes master font size from 80 → 96 and asserts inheritance, while an overridden variant stays at 120.                                                                                        |
| A tablet override survives master edits; resetting it restores the resolved inherited layout                                | Pass   | Same test resets the patch and asserts the inherited size returns; store test confirms the patch survives a master command; Playwright exercises override/reset through the inspector.                                                                                 |
| A missing Android or tablet capture is flagged, not silently substituted with a misleading iOS capture                      | Pass   | `resolveSemanticCapture` rejects platform/family mismatches; editor-core capture tests cover Android tablet with only iOS/Android phone slots; the Responsive fixture has a deliberately unassigned required tablet slot and the Playwright scenario sees the warning. |
| Portrait and landscape output dimensions and device masks are correct; no unauthorized frame assets are included            | Pass   | Device-library tests assert screen-inside-body for all 24 frames, landscape area/screen swap, frameless body equals screen and identical screen masks across styles; all frames declare original-vector licensing. Existing golden renders are unchanged.              |

## Automated verification

- **Type-check:** pass, 10/10 workspaces (`pnpm typecheck`).
- **Lint:** pass, 10/10 workspaces.
- **Unit/integration tests:** 139 tests pass (contracts 5, database 3, design-document 12, editor-core 45, device-library 10, renderer 23, test-fixtures 6, web 28, worker 7).
- **New Sprint 05 tests:** frame styles/presets/aspect validation, responsive anchors/relative sizes/clamps/text fitting/groups, variant patch merge/reset/inheritance, semantic capture matching without cross-platform fallback, required-slot warnings, device preset adaptation, frame replacement preserving captures, variant store behavior and renderer frame-style/text-shrink coverage.
- **E2E:** 28 Playwright tests pass locally, including two new Sprint 05 scenarios (frame/preset/variant override workflow and required capture warning).
- **Build:** full Turborepo build passes; `next build` succeeds.
- **Visual regression:** worker goldens and browser/worker parity pass unchanged; no golden fixture changed.
- **Database:** unchanged; migrations remain idempotent.
- **Local Chromium note:** this host needs `/tmp/opencode/chromedeps/root/usr/lib` on `LD_LIBRARY_PATH` and `FONTCONFIG_FILE` for browser tests. CI installs Playwright dependencies normally.

## Known issues and external blockers

- Variant previews live in the Devices panel; the main canvas always edits the master document. Direct on-canvas editing of a resolved variant is not exposed.
- The layout engine estimates text height for shrink-to-fit decisions; the renderer re-measures and may emit a remaining-overflow warning at the minimum font size.
- Device presets use nominal store capture sizes. Official store specifications are not verified in this sprint; the versioned store-specification registry and validation arrive in Sprint 07.
- Frame colour is a free-form string; invalid colours fall back to the frame default at render time.
- The fixture studio remains non-persistent; use a project studio for autosave and draft recovery.
- **CI was not executed in this session.** All commands were run locally.

## Decisions and scope changes

- ADR-0008 records frame/preset separation, shared screen masks across styles, additive layout schema, resolved variants, strict capture semantics and preserved renderer defaults.
- `layer.layout`, `text.autoFit`, `text.minFontSize`, `device.presetId`, `captureSlot.family/semanticKey/required`, `artboard.devicePresetId` and richer variant metadata are optional additive v1 fields; no destructive migration was needed.
- No subscriptions, pricing, billing or payment code was added.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
