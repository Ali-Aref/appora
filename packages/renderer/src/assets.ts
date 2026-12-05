import type { RenderAsset, RenderAssets } from './draw';

/**
 * Loads image bytes for a render. URLs may be same-origin public paths or data
 * URLs supplied by the worker. Rendering never fetches remote third-party URLs
 * directly; callers must resolve authorized asset bytes first.
 */
export async function loadAssetsFromUrls(
  urls: Record<string, string>,
): Promise<RenderAssets> {
  const entries = await Promise.all(
    Object.entries(urls).map(async ([id, url]) => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load render asset "${id}" (${response.status}).`);
      }
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) {
        throw new Error(`Render asset "${id}" is not an image (${blob.type || 'unknown'}).`);
      }
      let source: CanvasImageSource;
      let width: number;
      let height: number;
      try {
        const bitmap = await createImageBitmap(blob);
        source = bitmap;
        width = bitmap.width;
        height = bitmap.height;
      } catch {
        // Some browsers do not decode SVG blobs through createImageBitmap.
        // An HTMLImageElement is an equally valid CanvasImageSource.
        const image = await loadImageElement(url);
        source = image;
        width = image.naturalWidth;
        height = image.naturalHeight;
      }
      const asset: RenderAsset = { id, source, width, height };
      return [id, asset] as const;
    }),
  );
  return new Map(entries);
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image decoding is unavailable in this environment.'));
      return;
    }
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be decoded.'));
    image.src = url;
  });
}

export function disposeRenderAssets(assets: RenderAssets): void {
  for (const asset of assets.values()) {
    if (typeof ImageBitmap !== 'undefined' && asset.source instanceof ImageBitmap) {
      asset.source.close();
    }
  }
  assets.clear();
}
