import type { DesignDocument } from '@appora/design-document';
import { loadAssetsFromUrls } from './assets';
import { renderArtboardToEncodedDataUrl } from './browser';
import { RENDER_FONTS } from './fonts';

export const RENDERER_VERSION = '0.1.0';

export type BrowserRenderPayload = {
  document: DesignDocument;
  artboardIndex: number;
  /** Asset ID -> same-origin URL or data URL. */
  assets: Record<string, string>;
  scale?: number;
  format?: 'png' | 'jpeg';
  quality?: number;
};

export type BrowserRenderResult = {
  dataUrl: string;
  width: number;
  height: number;
  warnings: { code: string; message: string; layerId?: string }[];
  fonts: { family: string; weight: number }[];
  renderMs: number;
  rendererVersion: string;
  jsHeapUsedBytes?: number;
};

export type ApporaRendererApi = {
  version: string;
  fonts: typeof RENDER_FONTS;
  render: (payload: BrowserRenderPayload) => Promise<BrowserRenderResult>;
};

declare global {
  interface Window {
    ApporaRenderer?: ApporaRendererApi;
  }
}

const api: ApporaRendererApi = {
  version: RENDERER_VERSION,
  fonts: RENDER_FONTS,
  async render(payload) {
    const assets = await loadAssetsFromUrls(payload.assets);
    try {
      const result = await renderArtboardToEncodedDataUrl(payload.document, payload.artboardIndex, {
        assets,
        scale: payload.scale ?? 1,
        format: payload.format ?? 'png',
        quality: payload.quality,
      });
      const memory = (
        performance as Performance & { memory?: { usedJSHeapSize?: number } }
      ).memory?.usedJSHeapSize;
      return {
        dataUrl: result.dataUrl,
        width: result.width,
        height: result.height,
        warnings: result.warnings,
        fonts: result.fonts,
        renderMs: result.renderMs,
        rendererVersion: RENDERER_VERSION,
        jsHeapUsedBytes: memory,
      };
    } finally {
      for (const asset of assets.values()) {
        if (typeof ImageBitmap !== 'undefined' && asset.source instanceof ImageBitmap) {
          asset.source.close();
        }
      }
    }
  },
};

if (typeof window !== 'undefined') {
  window.ApporaRenderer = api;
}
