import type { Artboard, DesignDocument } from '@appora/design-document';
import { drawArtboard, RenderError, type RenderAssets, type RenderWarning } from './draw';
import { ensureDocumentFonts } from './fonts';

export type RenderToCanvasOptions = {
  assets: RenderAssets;
  /** 1 renders at exact output dimensions; <1 is used for editor previews. */
  scale?: number;
  missingAsset?: 'throw' | 'warn';
  /** Output encoding for exports. Previews can keep the PNG default. */
  format?: 'png' | 'jpeg';
  /** JPEG quality between 0 and 1; ignored for PNG. */
  quality?: number;
};

export type RenderToCanvasResult = {
  width: number;
  height: number;
  scale: number;
  warnings: RenderWarning[];
  fonts: { family: string; weight: number }[];
};

export function getArtboard(designDocument: DesignDocument, artboardIndex: number): Artboard {
  const artboard = designDocument.artboards[artboardIndex];
  if (!artboard) {
    throw new RenderError(
      'ARTBOARD_NOT_FOUND',
      `Artboard ${artboardIndex} does not exist in document "${designDocument.id}".`,
    );
  }
  return artboard;
}

export function sizeCanvasForArtboard(
  canvas: HTMLCanvasElement,
  artboard: Artboard,
  scale: number,
): CanvasRenderingContext2D {
  if (typeof canvas.getContext !== 'function') {
    throw new RenderError('CANVAS_UNAVAILABLE', 'A valid HTMLCanvasElement is required.');
  }
  const width = Math.max(1, Math.round(artboard.width * scale));
  const height = Math.max(1, Math.round(artboard.height * scale));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    throw new RenderError('CANVAS_UNAVAILABLE', 'Could not acquire a 2D canvas context.');
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, artboard.width, artboard.height);
  return ctx;
}

/**
 * Browser entry point. Fonts are verified before any drawing so a missing font
 * fails loudly instead of producing a fallback-font export.
 */
export async function renderArtboardToCanvas(
  canvas: HTMLCanvasElement,
  designDocument: DesignDocument,
  artboardIndex: number,
  options: RenderToCanvasOptions,
): Promise<RenderToCanvasResult> {
  const artboard = getArtboard(designDocument, artboardIndex);
  const fonts = await ensureDocumentFonts(designDocument);
  const scale = options.scale ?? 1;
  const ctx = sizeCanvasForArtboard(canvas, artboard, scale);
  const result = drawArtboard(ctx, designDocument, artboard, {
    assets: options.assets,
    missingAsset: options.missingAsset,
  });
  return {
    width: canvas.width,
    height: canvas.height,
    scale,
    warnings: result.warnings,
    fonts,
  };
}

export type RenderToDataUrlOptions = RenderToCanvasOptions;

export type RenderToDataUrlResult = RenderToCanvasResult & {
  dataUrl: string;
  renderMs: number;
};

export async function renderArtboardToDataUrl(
  designDocument: DesignDocument,
  artboardIndex: number,
  options: RenderToDataUrlOptions,
): Promise<RenderToDataUrlResult> {
  if (typeof globalThis.document === 'undefined') {
    throw new RenderError(
      'CANVAS_UNAVAILABLE',
      'renderArtboardToDataUrl requires a browser-like environment.',
    );
  }
  const started = performance.now();
  const canvas = globalThis.document.createElement('canvas');
  const result = await renderArtboardToCanvas(canvas, designDocument, artboardIndex, options);
  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL('image/png');
  } catch (error) {
    throw new RenderError(
      'CANVAS_UNAVAILABLE',
      `Canvas export failed (possibly a tainted canvas or memory limit): ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    );
  }
  return {
    ...result,
    dataUrl,
    renderMs: performance.now() - started,
  };
}

export async function renderArtboardToEncodedDataUrl(
  designDocument: DesignDocument,
  artboardIndex: number,
  options: RenderToDataUrlOptions & { format?: 'png' | 'jpeg'; quality?: number },
): Promise<RenderToDataUrlResult> {
  if (typeof globalThis.document === 'undefined') {
    throw new RenderError(
      'CANVAS_UNAVAILABLE',
      'renderArtboardToEncodedDataUrl requires a browser-like environment.',
    );
  }
  const started = performance.now();
  const canvas = globalThis.document.createElement('canvas');
  const result = await renderArtboardToCanvas(canvas, designDocument, artboardIndex, options);
  const format = options.format ?? 'png';
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL(
      mime,
      format === 'jpeg' ? (options.quality ?? 0.9) : undefined,
    );
  } catch (error) {
    throw new RenderError(
      'CANVAS_UNAVAILABLE',
      `Canvas export failed (possibly a tainted canvas or memory limit): ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    );
  }
  return {
    ...result,
    dataUrl,
    renderMs: performance.now() - started,
  };
}

export type TextMetricsSample = {
  text: string;
  family: string;
  width: number;
  direction: 'ltr' | 'rtl' | 'auto';
  actualBoundingBoxAscent: number;
  actualBoundingBoxDescent: number;
};

/** Used by the RTL lab page to inspect shaping and measurement in the browser. */
export function measureTextSample(
  family: string,
  weight: number,
  size: number,
  text: string,
  direction: 'ltr' | 'rtl' | 'auto' = 'auto',
): TextMetricsSample {
  const canvas = globalThis.document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new RenderError('CANVAS_UNAVAILABLE', 'Could not acquire a 2D canvas context.');
  if (direction !== 'auto') ctx.direction = direction;
  ctx.font = `normal ${weight} ${size}px "${family}"`;
  const metrics = ctx.measureText(text);
  return {
    text,
    family,
    width: metrics.width,
    direction,
    actualBoundingBoxAscent: metrics.actualBoundingBoxAscent,
    actualBoundingBoxDescent: metrics.actualBoundingBoxDescent,
  };
}
