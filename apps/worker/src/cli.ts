#!/usr/bin/env tsx
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { cpus, platform, release, totalmem } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { RENDER_FONTS, RENDERER_VERSION } from '@appora/renderer';
import { getFixture, goldenFixtureIds } from '@appora/test-fixtures';
import { runExportJob } from './export-runner';
import { enqueueExportJob, enqueueRenderJob } from './queue';
import { docsDir, goldenDir, webPublicFontDir } from './paths';
import { closeRenderer, renderFixture, renderFixtureToFile } from './render';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    artboard: { type: 'string' },
    out: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  },
});

const command = positionals[0] ?? 'help';

function usage(): void {
  console.info(`
Appora renderer worker

Usage:
  pnpm --filter @appora/worker render <fixture> [--artboard 0] [--out path.png]
  pnpm --filter @appora/worker goldens
  pnpm --filter @appora/worker benchmark
  pnpm --filter @appora/worker queue:fixture <fixture>
  pnpm --filter @appora/worker export:local <exportJobId>
  pnpm --filter @appora/worker export:enqueue <exportJobId>

Fixtures: phone, tablet, panorama, rtl, feature-matrix, benchmark
`);
}

function artboardOption(): number | undefined {
  if (values.artboard === undefined) return undefined;
  const parsed = Number.parseInt(values.artboard, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`--artboard must be a non-negative integer, received "${values.artboard}".`);
  }
  return parsed;
}

async function sha256File(path: string): Promise<string> {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}

async function generateGoldens(): Promise<void> {
  const dir = goldenDir();
  await mkdir(dir, { recursive: true });
  const manifestEntries: {
    fixture: string;
    artboardIndex: number;
    artboardName: string;
    width: number;
    height: number;
    file: string;
    checksum: string;
  }[] = [];

  for (const fixtureId of goldenFixtureIds) {
    const fixture = getFixture(fixtureId);
    for (let artboardIndex = 0; artboardIndex < fixture.document.artboards.length; artboardIndex += 1) {
      const artboard = fixture.document.artboards[artboardIndex]!;
      const file = `${fixtureId}-${artboardIndex}.png`;
      const result = await renderFixtureToFile(fixtureId, join(dir, file), { artboardIndex });
      manifestEntries.push({
        fixture: fixtureId,
        artboardIndex,
        artboardName: artboard.name,
        width: result.width,
        height: result.height,
        file,
        checksum: result.checksum,
      });
      console.info(
        `[goldens] ${file} ${result.width}x${result.height} ${(result.pngBytes / 1024).toFixed(0)} KiB`,
      );
    }
  }

  const fonts = await Promise.all(
    RENDER_FONTS.map(async (font) => ({
      family: font.family,
      weight: font.weight,
      file: font.file,
      sha256: await sha256File(resolve(webPublicFontDir(), font.file)),
    })),
  );

  await writeFile(
    join(dir, 'manifest.json'),
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        rendererVersion: RENDERER_VERSION,
        node: process.version,
        fonts,
        images: manifestEntries,
      },
      null,
      2,
    )}\n`,
  );
  console.info(`[goldens] wrote ${manifestEntries.length} images to packages/test-fixtures/golden`);
}

async function benchmark(): Promise<void> {
  const started = performance.now();
  const cold = await renderFixture('phone');
  const coldStartMs = performance.now() - started;

  const targets: { fixtureId: string; artboardIndex?: number }[] = [
    { fixtureId: 'phone' },
    { fixtureId: 'tablet' },
    { fixtureId: 'panorama', artboardIndex: 0 },
    { fixtureId: 'panorama', artboardIndex: 1 },
    { fixtureId: 'feature-matrix' },
    { fixtureId: 'benchmark' },
  ];

  const results = [];
  for (const target of targets) {
    const result = await renderFixture(target.fixtureId, {
      artboardIndex: target.artboardIndex,
    });
    results.push({
      fixture: target.fixtureId,
      artboardIndex: result.artboardIndex,
      width: result.width,
      height: result.height,
      renderMs: Number(result.renderMs.toFixed(1)),
      totalMs: Number(result.totalMs.toFixed(1)),
      pngBytes: result.pngBytes,
      jsHeapUsedBytes: result.jsHeapUsedBytes ?? null,
      nodeRssBytes: process.memoryUsage().rss,
      warnings: result.warnings.length,
    });
    console.info(
      `[benchmark] ${target.fixtureId}[${result.artboardIndex}] ${result.width}x${result.height} render=${result.renderMs.toFixed(1)}ms total=${result.totalMs.toFixed(1)}ms png=${(result.pngBytes / 1024).toFixed(0)}KiB`,
    );
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    rendererVersion: RENDERER_VERSION,
    node: process.version,
    machine: {
      platform: platform(),
      release: release(),
      cpu: cpus()[0]?.model ?? 'unknown',
      cpuCount: cpus().length,
      totalMemoryBytes: totalmem(),
    },
    reference: {
      browser: 'Playwright Chromium (headless, bundled)',
      deviceScaleFactor: 1,
      concurrency: 1,
      note: 'Single render per fixture after one cold-start render. renderMs measures document draw + PNG encode; totalMs includes page setup and validation.',
    },
    coldStartMs: Number(coldStartMs.toFixed(1)),
    coldRenderMs: Number(cold.renderMs.toFixed(1)),
    results,
  };

  await mkdir(docsDir(), { recursive: true });
  const path = join(docsDir(), 'renderer-benchmark.json');
  await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`);
  console.info(`[benchmark] wrote ${path}`);
}

async function main(): Promise<void> {
  switch (command) {
    case 'render': {
      const fixtureId = positionals[1];
      if (!fixtureId) throw new Error('render requires a fixture id. Run with --help for usage.');
      const artboardIndex = artboardOption();
      const fixture = getFixture(fixtureId);
      const index = artboardIndex ?? fixture.defaultArtboardIndex;
      const out = values.out ?? `out/${fixtureId}-${index}.png`;
      const result = await renderFixtureToFile(fixtureId, out, { artboardIndex: index });
      console.info(
        JSON.stringify(
          {
            path: result.outPath,
            width: result.width,
            height: result.height,
            checksum: result.checksum,
            renderMs: Number(result.renderMs.toFixed(1)),
            totalMs: Number(result.totalMs.toFixed(1)),
            warnings: result.warnings,
            fonts: result.fonts,
          },
          null,
          2,
        ),
      );
      break;
    }
    case 'goldens':
      await generateGoldens();
      break;
    case 'benchmark':
      await benchmark();
      break;
    case 'enqueue': {
      const fixtureId = positionals[1];
      if (!fixtureId) throw new Error('enqueue requires a fixture id.');
      const id = await enqueueRenderJob({
        fixtureId,
        artboardIndex: artboardOption(),
        idempotencyKey: `s01-${fixtureId}-${Date.now()}`,
      });
      console.info(`[enqueue] job ${id} queued for fixture ${fixtureId}`);
      break;
    }
    case 'export:local': {
      const jobId = positionals[1];
      if (!jobId) throw new Error('export:local requires an export job id.');
      const result = await runExportJob(jobId);
      console.info(
        JSON.stringify({
          jobId,
          status: result.status,
          files: result.completedFiles,
          zipBytes: result.zipBytes ?? null,
          error: result.error ?? null,
        }),
      );
      if (result.status !== 'completed') process.exitCode = 1;
      break;
    }
    case 'export:enqueue': {
      const jobId = positionals[1];
      if (!jobId) throw new Error('export:enqueue requires an export job id.');
      const id = await enqueueExportJob(jobId);
      console.info(`[enqueue] export job ${id} queued for ${jobId}`);
      break;
    }
    case 'help':
    default:
      usage();
      if (command !== 'help') process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error(`[worker] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeRenderer().catch(() => undefined);
  });
