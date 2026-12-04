# Sprint 01 Review — Foundation, design system and rendering proof of concept

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-01` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → http://localhost:3000
- **Database migration and seed instructions:** none in Sprint 01. Local PostgreSQL/Redis/MinIO are available via `pnpm deps:up` for Sprint 02.
- **Demo project / fixture:** synthetic fixtures in `@appora/test-fixtures`; open `/studio`, `/lab/render/phone`, `/lab/render/tablet`, `/lab/render/panorama`, `/lab/rtl`.

## Completed tasks

- [x] **S01-01** — pnpm/Turborepo monorepo, one Next.js App Router app, worker skeleton, strict TypeScript, ESLint/Prettier, env validation, GitHub Actions CI and Docker dependencies. See `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.github/workflows/ci.yml`, `infra/docker-compose.yml`, `apps/web/lib/env.ts`, `apps/worker/src/env.ts`.
- [x] **S01-02** — UI tokens, light/dark themes and reusable buttons, inputs, dialogs, tooltips, menus, panels, toasts, alerts, skeletons and focus styles. See `packages/ui` and `/design-system`.
- [x] **S01-03** — Public, auth, workspace, studio and admin route groups; responsive marketing/dashboard shell; desktop-first studio layout. See `apps/web/app/(public|auth|workspace|studio|admin)`.
- [x] **S01-04** — Engine-independent Zod document schema, serialization, migration runner, commands and undo/redo interfaces. See `packages/design-document` and `packages/editor-core`.
- [x] **S01-05** — Renderer spike covering transforms, masks, gradients, large images, wrapping, pinned fonts, RTL and panorama clipping. See fixtures `feature-matrix`, `rtl`, `benchmark` and `docs/spikes/renderer-spike.md`.
- [x] **S01-06** — Browser and headless worker output from the same renderer bundle; full-size phone/tablet/panorama fixtures; visual-diff threshold and resource measurements. See `apps/worker`, `apps/web/e2e/worker-parity.spec.ts`, `docs/spikes/renderer-benchmark.json`.
- [x] **S01-07** — ADRs for monorepo/runtime boundaries, rendering engine, document model, and auth/storage/server boundaries. See `docs/adr/0001`–`0004`.

## Manual demo

1. Run `pnpm install`, then `pnpm dev`. Open `/` and verify the landing page renders a real canvas preview, then switch theme via the header control. Expected: dark mode persists after refresh.
2. Open `/design-system`. Open the dialog with keyboard, verify focus is in the app-name field, press Escape, and trigger a toast. Expected: focus returns to the trigger; toast is announced.
3. Open `/studio`. Select **Headline**, edit the text, drag the phone layer, use undo/redo, then **Export → Download PNG (exact size)**. Expected: one undo step per drag; exported file is 1290 × 2796.
4. Switch the fixture selector to **Panorama**, switch to slice 2, and verify the canvas renders without stale content. Expected: 1290 × 2796 and slice-specific copy.
5. Open `/lab/render/phone` and `/lab/render/tablet`. Expected: canvas backing stores are exactly 1290 × 2796 and 2048 × 2732; font list includes Inter.
6. Open `/lab/rtl`. Expected: Noto Sans Arabic faces load before render; Persian, Arabic, Pashto and mixed numbers are visible without an error state.
7. Run `pnpm --filter @appora/worker render phone --out out/phone.png` with a local Chrome/Chromium available. Expected: PNG dimensions 1290 × 2796, sha256 printed, zero warnings.

## Acceptance results

| Test | Result | Evidence / Notes |
| --- | --- | --- |
| Clean checkout starts with documented commands; lint, typecheck, tests and build pass in CI | Pass (local) / CI not run | `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` all passed locally on Node 24 / pnpm 12.24.0. CI workflow is committed but has not executed on GitHub. |
| Design system supports light/dark themes, keyboard focus and common states | Pass | `/design-system`; Playwright theme persistence and dialog focus tests pass. |
| Fixture with text, shape, capture and device mask renders at exact target dimensions in browser and worker | Pass | Phone, tablet, panorama (both slices), RTL and feature-matrix renders; worker validates decoded PNG dimensions. |
| Browser and worker pass agreed visual-regression thresholds; fonts loaded without fallback | Pass (local) | Same-run browser/worker parity: **0 differing pixels**. Worker goldens: 0 diff locally. Fonts verified via loaded `FontFace` check. Baseline tolerance is 0.5% to absorb a possible CI Chrome-version delta. |
| Arabic/Persian/Pashto shaping, bidi and clipping investigated; failure has solution or blocks renderer | Pass | `/lab/rtl`, `rtl` golden; Chromium/Noto Sans Arabic pipeline selected. Cross-browser (Firefox/Safari) remains a Sprint 11 verification item. |
| Large-image/panorama memory and render-time measurements recorded; safe export strategy selected | Pass | 4096² render: 430 ms draw, 1.12 s total, 10.5 MB PNG, ~20 MiB page JS heap, ~547 MiB Node RSS. Strategy documented in `docs/spikes/renderer-spike.md`. |

## Automated verification (actual local results)

- **Type-check:** pass, 8/8 workspaces.
- **Lint:** pass, 8/8 workspaces.
- **Unit/integration tests:** 64 tests pass (design-document 10, editor-core 15, device-library 5, renderer 16, test-fixtures 6, web 5, worker 7).
- **E2E tests:** 16 Playwright tests pass (public shell, theme, dialog focus, toast, navigation, studio edit/undo/export/drag, fixture switching, RTL lab, six golden-render comparisons, same-run worker parity).
- **Build:** `next build` passes; routes are statically generated where possible and dynamic for fixtures/health/lab.
- **Visual regression:** browser and worker match committed goldens at 0 diff locally; same-run parity at 0 px. Goldens generated with Chrome 156; CI installs Playwright Chromium 159, so the 0.5% baseline tolerance is intentional and must be monitored.
- **Benchmark:** `pnpm benchmark:renderer` writes `docs/spikes/renderer-benchmark.json`.

## Known issues and external blockers

- **Playwright browser download:** the managed Chromium download failed in this environment (CDN timeouts). Local verification used system Google Chrome 156 via `APPORA_CHROMIUM_EXECUTABLE=/opt/google/chrome/chrome`. CI uses Playwright-managed Chromium. Severity: medium; mitigation: documented env override + CI install step.
- **Chrome-version drift:** committed goldens are from Chrome 156; CI may use 159. Baseline threshold is 0.5%, same-run parity remains exact. If CI fails, regenerate goldens in CI's pinned browser and record the version. Owner: engineering.
- **CI not executed:** workflow is committed but not run on GitHub in this session. Severity: medium for the sprint gate.
- **Cross-browser text:** Firefox/Safari shaping and line breaking are untested. Planned for Sprint 11; Chromium is the pinned export runtime.
- **Studio prototype is not persisted:** fixture demo only; real uploads/autosave arrive in Sprint 02.
- **Large canvas memory:** browser-backed memory is not fully represented by JS heap; production batch rendering needs worker memory limits and eventual region/tile rendering.
- **No staging deployment:** local preview only, as permitted by the sprint execution rules.

## Decisions and scope changes

- ADR-0001: pnpm/Turborepo monorepo; one Next.js fullstack app + one worker; no separate backend.
- ADR-0002: shared Canvas 2D renderer + headless Chromium worker; Konva evaluated but not selected as canonical renderer.
- ADR-0003: engine-independent versioned document, command/history layer and forward-only migrations.
- ADR-0004: Auth.js JWT sessions, server-only authorization and private asset boundary; implementation starts in Sprint 02.
- Added `pnpm`-only rule to the implementation plan and repository docs.
- No subscriptions, pricing, billing or payment code.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
