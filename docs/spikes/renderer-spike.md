# Renderer spike — Sprint 01

- Status: Evidence collected (local run; regenerate with `pnpm benchmark:renderer`)
- Engine: shared Canvas 2D renderer + Playwright Chromium worker
- Reference machine: recorded in `docs/spikes/renderer-benchmark.json`
- Golden tolerance: max 0.1% changed pixels (`pixelmatch`, threshold 0.1, antialiasing excluded); geometry and dimensions must match exactly.

## Feature coverage

| Requirement | Fixture / evidence | Result |
| --- | --- | --- |
| Layer transforms | `feature-matrix` (rotated cards, rotated group, scaled images) | Covered |
| Masks | Circle/rounded image masks, device screen masks | Covered |
| Gradients | Solid, linear and radial paints | Covered |
| Large images | 2048² decorative image; 4096² benchmark artboard | Covered |
| Text wrapping | Long English paragraph and clamped two-line text | Covered |
| Custom fonts | Pinned Inter + Noto Sans Arabic, verified before draw | Covered |
| RTL shaping | Persian/Arabic/Pashto fixture and RTL lab | Investigated |
| Panorama clipping | Two 1290 × 2796 slices with shared device crossing the seam | Covered |
| Exact dimensions | Phone 1290×2796, tablet 2048×2732, slices 1290×2796 | Covered |
| Browser/worker parity | Browser lab compared with worker golden in Playwright | Covered |

## Font policy

Both runtimes load the same woff2 bytes copied from `@fontsource` by `scripts/setup-fonts.mjs`:

- Inter variable (latin), 100–900
- Noto Sans Arabic 400/600/700 (arabic subset)

`ensureDocumentFonts` calls `FontFaceSet.load` and then verifies a loaded `FontFace` exists for every required family. If not, rendering throws; it does not fall back to a system font. The worker embeds the files as data URLs and injects the same `@font-face` rules before calling the renderer.

## RTL findings

- Chromium shapes Arabic-script text through its HarfBuzz path; per-character placement is not used.
- `ctx.direction` is set from the layer direction and `textAlign` is resolved against it, so `start`/`end` behave correctly.
- Mixed Persian digits and Latin punctuation render in bidi order inside the same line; the `rtl` fixture and RTL lab keep this visible.
- Font verification prevents an accidental Latin-only fallback for Persian/Arabic/Pashto.
- Residual risk: Firefox/Safari shaping and line breaking may differ slightly. Sprint 11 must test supported browsers and either document or fix differences.

## Panorama findings

- Shared layers use global coordinates. Artboard `sliceIndex` subtracts `sliceIndex * sliceWidth` before drawing.
- Each slice is rendered independently at its exact output size; no oversized combined canvas is required.
- A device crossing the boundary appears in both slices without duplication of layer data.
- Seam continuity is covered by golden images for both slices and can be extended to a pixel-column continuity assertion in Sprint 04.

## Measurements

Run:

```bash
pnpm benchmark:renderer
```

Output: `docs/spikes/renderer-benchmark.json` (machine, fixture, dimensions, draw time, total time, PNG size, JS heap, Node RSS, warnings).

Fill the table below with the latest accepted run:

Reference run: 2026-12-04, Linux 6.18 / Intel i7-1365U / 32 GB RAM, Google Chrome 156.0.8078.73 (headless), device scale factor 1, concurrency 1. Cold start (first render, includes browser launch) 540 ms; cold draw 93 ms.

| Fixture | Dimensions | Draw ms | Total ms | PNG KiB | JS heap MiB |
| --- | --- | ---: | ---: | ---: | ---: |
| phone | 1290 × 2796 | 101.6 | 380.8 | 2,059 | 10.1 |
| tablet | 2048 × 2732 | 172.4 | 441.7 | 3,565 | 9.5 |
| panorama 1 | 1290 × 2796 | 84.0 | 400.4 | 3,130 | 11.3 |
| panorama 2 | 1290 × 2796 | 114.2 | 386.9 | 2,414 | 10.7 |
| feature-matrix | 1600 × 2000 | 73.1 | 344.7 | 1,101 | 9.5 |
| benchmark | 4096 × 4096 | 430.0 | 1,121.4 | 10,532 | 19.6 |

Notes:

- `renderMs` is measured inside the page around document draw + PNG encode. `totalMs` includes page/context setup, asset/font payload injection and decoded PNG validation.
- The 4096² benchmark produces a 10.5 MB PNG and raises Node RSS to ~547 MiB while the browser page heap is ~20 MiB. Canvas backing memory is not fully represented by JS heap; worker memory limits and region rendering remain required for production batches.
- `feature-matrix` emits 2 expected text-overflow warnings (clamped two-line text and a fixed-height paragraph). Warnings are surfaced rather than silently clipped.
- The worker reuses one browser process; each job gets a fresh page/context that is closed in a `finally` block.

## Safe export strategy selected for later sprints

1. Preview uses a scaled backing store; export always renders at scale 1.
2. One artboard per canvas; never allocate a combined panorama canvas.
3. Worker concurrency is bounded (default 2) and page contexts are closed after each render.
4. For very large sets, add region/tile rendering and stream PNG encoding; do not lower output dimensions silently.
5. Keep Chromium, renderer and font versions pinned in the golden manifest so a diff is explainable.
6. Fail the job on missing fonts/assets or dimension mismatch; never ship a fallback-font export.

## Open risks

- Playwright Chromium download/install is required for worker and parity tests. CI installs it explicitly.
- Canvas memory is not fully represented by JS heap metrics; Node RSS and Chromium process budgets will be measured more rigorously in Sprint 11.
- Device frame geometry is original/generic; licensed or manufacturer-approved frame assets remain a later design-production task.
