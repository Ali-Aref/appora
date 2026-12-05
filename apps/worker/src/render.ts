import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { chromium, type Browser } from 'playwright';
import type { DesignDocument } from '@appora/design-document';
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

export type RenderDocumentResult = {
  artboardIndex: number;
  width: number;
  height: number;
  bytes: Buffer;
  checksum: string;
  renderMs: number;
  totalMs: number;
  warnings: RenderWarning[];
  fonts: { family: string; weight: number }[];
  jsHeapUsedBytes?: number;
  rendererVersion: string;
};

export type RenderDocumentOptions = {
  timeoutMs?: number;
  /** Extra @font-face CSS for workspace-owned fonts. */
  fontCss?: string;
  format?: 'png' | 'jpeg';
  quality?: number;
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
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        // Bounded V8 heap per renderer process; the host process memory limit
        // is also configured by APPORA_EXPORT_MEMORY_MB in the runner.
        `--js-flags=--max-old-space-size=${process.env.APPORA_EXPORT_MEMORY_MB ?? 1024}`,
      ],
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

function decodeDataUrl(dataUrl: string): Buffer {
  const separator = dataUrl.indexOf(',');
  if (separator === -1) throw new Error('Renderer returned a malformed data URL.');
  return Buffer.from(dataUrl.slice(separator + 1), 'base64');
}

/**
 * Renders an arbitrary persisted document with the same browser bundle the
 * Next.js client imports. The document, fonts and assets are all passed
 * explicitly; nothing is fetched from a user-controlled URL.
 */
export async function renderDocument(
  designDocument: DesignDocument,
  artboardIndex: number,
  assets: Record<string, string>,
  options: RenderDocumentOptions = {},
): Promise<RenderDocumentResult> {
  const env = getWorkerEnv();
  const artboard = designDocument.artboards[artboardIndex];
  if (!artboard) {
    throw new Error(
      `Document "${designDocument.id}" has no artboard ${artboardIndex}. Available: ${designDocument.artboards.length}.`,
    );
  }

  const started = performance.now();
  const [bundle, fontCss] = await Promise.all([getRendererBrowserBundle(), getWorkerFontCss()]);
  const extraFontCss = options.fontCss ? `\n\n${options.fontCss}` : '';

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
    await page.addStyleTag({ content: `${fontCss}${extraFontCss}` });
    await page.addScriptTag({ content: bundle });

    const renderResult = (await page.evaluate(
      async (payload: {
        document: unknown;
        artboardIndex: number;
        assets: Record<string, string>;
        scale: number;
        format: 'png' | 'jpeg';
        quality: number;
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
        document: designDocument,
        artboardIndex,
        assets,
        scale: 1,
        format: options.format ?? 'png',
        quality: options.quality ?? 0.9,
      },
    )) as BrowserPageResult;

    const bytes = decodeDataUrl(renderResult.dataUrl);
    if (renderResult.width !== artboard.width || renderResult.height !== artboard.height) {
      throw new Error(
        `Rendered image is ${renderResult.width}x${renderResult.height}, expected ${artboard.width}x${artboard.height}.`,
      );
    }

    return {
      artboardIndex,
      width: renderResult.width,
      height: renderResult.height,
      bytes,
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

export async function renderFixture(
  fixtureId: string,
  options: { artboardIndex?: number; timeoutMs?: number } = {},
): Promise<WorkerRenderResult> {
  const fixture = getFixture(fixtureId);
  const artboardIndex = options.artboardIndex ?? fixture.defaultArtboardIndex;
  const assets = await fixtureAssetDataUrls(fixture.assetIds);
  const result = await renderDocument(fixture.document, artboardIndex, assets, {
    timeoutMs: options.timeoutMs,
    format: 'png',
  });
  return {
    fixtureId,
    artboardIndex: result.artboardIndex,
    width: result.width,
    height: result.height,
    bytes: result.bytes,
    pngBytes: result.bytes.byteLength,
    checksum: result.checksum,
    renderMs: result.renderMs,
    totalMs: result.totalMs,
    warnings: result.warnings,
    fonts: result.fonts,
    jsHeapUsedBytes: result.jsHeapUsedBytes,
    rendererVersion: result.rendererVersion,
  };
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
