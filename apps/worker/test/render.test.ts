import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { getFixture, goldenFixtureIds } from '@appora/test-fixtures';
import { goldenDir } from '../src/paths';
import { closeRenderer, renderFixture } from '../src/render';

// Goldens are committed and generated with a pinned local Chrome. CI may run a
// slightly newer Playwright Chromium, so the baseline comparison tolerates
// small anti-aliasing/hinting drift. Same-run browser/worker parity is checked
// separately in apps/web/e2e/render-parity.spec.ts and must be exact.
const MAX_DIFF_RATIO = 0.005;

afterAll(async () => {
  await closeRenderer();
});

describe('worker golden images', () => {
  for (const fixtureId of goldenFixtureIds) {
    const fixture = getFixture(fixtureId);
    for (let artboardIndex = 0; artboardIndex < fixture.document.artboards.length; artboardIndex += 1) {
      it(`matches ${fixtureId} artboard ${artboardIndex}`, async () => {
        const goldenPath = join(goldenDir(), `${fixtureId}-${artboardIndex}.png`);
        const golden = PNG.sync.read(await readFile(goldenPath));
        const rendered = await renderFixture(fixtureId, { artboardIndex });

        expect(rendered.width).toBe(golden.width);
        expect(rendered.height).toBe(golden.height);
        expect(rendered.fonts.length).toBeGreaterThan(0);

        const actual = PNG.sync.read(rendered.bytes);
        const diff = new PNG({ width: golden.width, height: golden.height });
        const changed = pixelmatch(
          golden.data,
          actual.data,
          diff.data,
          golden.width,
          golden.height,
          { threshold: 0.1, includeAA: false },
        );
        const ratio = changed / (golden.width * golden.height);
        expect(
          ratio,
          `${fixtureId}[${artboardIndex}] differs from golden by ${(ratio * 100).toFixed(4)}% (${changed} px)`,
        ).toBeLessThanOrEqual(MAX_DIFF_RATIO);
      });
    }
  }
});

describe('worker determinism', () => {
  it('renders the same document identically twice', async () => {
    const first = await renderFixture('phone');
    const second = await renderFixture('phone');
    expect(second.width).toBe(first.width);
    expect(second.height).toBe(first.height);
    expect(second.checksum).toBe(first.checksum);
  });
});
