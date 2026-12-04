import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { PNG } from 'pngjs';
import { getFixture } from '@appora/test-fixtures';
import { RENDERER_VERSION, type RenderWarning } from '@appora/renderer';
import { fixtureAssetDataUrls } from './assets';
import { getRendererBrowserBundle } from './browser-bundle';
import { getWorkerEnv } from './env';
import { getWorkerFontCss } from './fonts';

export type WorkerRenderResult = {
  fixtureId: string;
  artboardIndex: number;
  width: number;
  height: number;
  bytes: Buffer;
  pngBytes: number;
  checksum: string;
  renderMs: number;
  totalMs: number;
  warnings: RenderWarning[];
  fonts: { family: string; weight: number }[];
  jsHeapUsedBytes?: number;
  rendererVersion: string;
  outPath?: string;
};

type BrowserPageResult = {
  dataUrl: string;
  width: number;
  height: number;
  warnings: RenderWarning[];
  fonts: { family: string; weight: number }[];
  renderMs: number;
  rendererVersion: string;
  jsHeapUsedBytes?: number;
};

let browserPromise: Promise<Browser> | null = null;
let browserRef: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserPromise) return browserPromise;
  browserPromise = chromium
    .launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
      ...(process.env.APPORA_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.APPORA_CHROMIUM_EXECUTABLE }
        : {}),
    })
    .then((browser) => {
      browserRef = browser;
      browser.on('disconnected', () => {
        browserPromise = null;
        browserRef = null;
      });
      return browser;
    });
  return browserPromise;
}

export async function closeRenderer(): Promise<void> {
  if (browserRef) {
    await browserRef.close();
    browserRef = null;
    browserPromise = null;
  }
}

function decodePng(dataUrl: string): Buffer {
  const base64 = dataUrl.split(',')[1];
  if (!base64) throw new Error('Renderer returned a malformed data URL.');
  return Buffer.from(base64, 'base64');
}

function validatePng(bytes: Buffer, expectedWidth: number, expectedHeight: number): PNG {
  const png = PNG.sync.read(bytes);
  if (png.width !== expectedWidth || png.height !== expectedHeight) {
    throw new Error(
      `Rendered PNG is ${png.width}x${png.height}, expected ${expectedWidth}x${expectedHeight}.`,
    );
  }
  return png;
}

/**
 * Renders a fixture with the same browser bundle the Next.js client imports.
 * The document, fonts and assets are all passed explicitly; nothing is fetched
 * from a user-controlled URL.
 */
export async function renderFixture(
  fixtureId: string,
  options: { artboardIndex?: number; timeoutMs?: number } = {},
): Promise<WorkerRenderResult> {
  const env = getWorkerEnv();
  const fixture = getFixture(fixtureId);
  const artboardIndex = options.artboardIndex ?? fixture.defaultArtboardIndex;
  const artboard = fixture.document.artboards[artboardIndex];
  if (!artboard) {
    throw new Error(
      `Fixture "${fixtureId}" has no artboard ${artboardIndex}. Available: ${fixture.document.artboards.length}.`,
    );
  }

  const started = performance.now();
  const [bundle, fontCss, assets] = await Promise.all([
    getRendererBrowserBundle(),
    getWorkerFontCss(),
    fixtureAssetDataUrls(fixture.assetIds),
  ]);

  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1280 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(options.timeoutMs ?? env.APPORA_RENDER_TIMEOUT_MS);

  try {
    await page.setContent(
      '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#ffffff}</style></head><body><canvas id="render-target"></canvas></body></html>',
    );
    await page.addStyleTag({ content: fontCss });
    await page.addScriptTag({ content: bundle });

    const renderResult = (await page.evaluate(
      async (payload: {
        document: unknown;
        artboardIndex: number;
        assets: Record<string, string>;
        scale: number;
      }) => {
        const api = (
          window as unknown as {
            ApporaRenderer?: { render: (input: typeof payload) => Promise<BrowserPageResult> };
          }
        ).ApporaRenderer;
        if (!api) throw new Error('Renderer bundle did not initialise in the worker page.');
        return api.render(payload);
      },
      {
        document: fixture.document,
        artboardIndex,
        assets,
        scale: 1,
      },
    )) as BrowserPageResult;

    const bytes = decodePng(renderResult.dataUrl);
    const png = validatePng(bytes, artboard.width, artboard.height);

    return {
      fixtureId,
      artboardIndex,
      width: png.width,
      height: png.height,
      bytes,
      pngBytes: bytes.byteLength,
      checksum: createHash('sha256').update(bytes).digest('hex'),
      renderMs: renderResult.renderMs,
      totalMs: performance.now() - started,
      warnings: renderResult.warnings,
      fonts: renderResult.fonts,
      jsHeapUsedBytes: renderResult.jsHeapUsedBytes,
      rendererVersion: RENDERER_VERSION,
    };
  } finally {
    await page.close().catch(() => undefined);
    await context.close().catch(() => undefined);
  }
}

export async function renderFixtureToFile(
  fixtureId: string,
  outPath: string,
  options: { artboardIndex?: number } = {},
): Promise<WorkerRenderResult> {
  const result = await renderFixture(fixtureId, options);
  const destination = resolve(outPath);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, result.bytes);
  return { ...result, outPath: destination };
}
