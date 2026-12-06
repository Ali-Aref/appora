# Performance baseline and profiling

## Reference workloads

Use the same fixtures for every comparison:

- Phone: `packages/test-fixtures` `phone` fixture, 1290×2796.
- Tablet: `tablet` fixture at its native artboard size.
- Panorama: two slices, shared panorama layers.
- Bulk export: 6 artboards × 2 targets × 2 locales (24 files) with real captures and one custom font.
- Editor interactions: drag a group continuously for 5 seconds, zoom from fit to 100%, and paste a 20-layer group.

## Commands

```bash
pnpm benchmark:renderer                 # writes docs/spikes/renderer-benchmark.json
pnpm --filter @appora/worker render phone --out out/phone.png
pnpm --filter @appora/worker test       # includes parity and budget checks
pnpm --filter @appora/web test          # store/autosave unit tests
```

For browser interaction profiling, use Chrome DevTools performance recording with CPU
throttling at 4× and memory snapshots before/after opening a 6-artboard project. Record:

| Signal                                  | Where                                               | Target                                             |
| --------------------------------------- | --------------------------------------------------- | -------------------------------------------------- |
| Canvas render (phone)                   | `renderArtboardToCanvas` result / Performance panel | ≤ 80 ms at fit zoom on the reference machine       |
| Full-size export (phone)                | worker benchmark                                    | ≤ 2.5 s per image, exclusive of queue wait         |
| Editor interaction                      | long-task duration during drag                      | no long task > 200 ms                              |
| Autosave request                        | Network panel                                       | ≤ 1 save per 1.2 s idle window; no unbounded queue |
| Heap after opening a 6-artboard project | Memory snapshot                                     | < 250 MB on desktop Chrome                         |
| Thumbnail update                        | React profiler                                      | < 50 ms per thumbnail after a text edit            |

These are review targets, not hard guarantees. Record the machine, browser version, commit and
dataset with every run. If a target regresses, attach the profile to the release ticket and
either fix it or document an accepted exception.

## Implemented safeguards

- Autosave is debounced (1.2 s) and coalesces in-flight saves.
- A local draft is written after 250 ms and recovered after a crash/refresh.
- Export plans are bounded by file and pixel budgets before enqueueing.
- Worker render jobs have a wall-clock deadline, forced bounded attempts, concurrency limits
  and an RSS check before each file.
- Export outputs are deduplicated by dependency hash; unchanged files are reused only when
  document, asset, font, renderer and specification hashes match.
- Browser-local previews render at a reduced scale; exact-size rendering is reserved for
  export verification.

## Known measurement gaps

The CI host used for sprints 01–12 lacks Chromium system libraries, so Playwright and the
renderer benchmark were not executed there. Run the commands above on the documented
reference machine before the v1.0 tag and paste the results into the sprint review.
