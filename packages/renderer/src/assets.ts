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
      const bitmap = await createImageBitmap(blob);
      const asset: RenderAsset = {
        id,
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
      };
      return [id, asset] as const;
    }),
  );
  return new Map(entries);
}

export function disposeRenderAssets(assets: RenderAssets): void {
  for (const asset of assets.values()) {
    if (typeof ImageBitmap !== 'undefined' && asset.source instanceof ImageBitmap) {
      asset.source.close();
    }
  }
  assets.clear();
}
