import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fixtureAssetById } from '@appora/test-fixtures';
import { fixtureAssetDir } from './paths';

const cache = new Map<string, string>();

export async function fixtureAssetDataUrls(assetIds: readonly string[]): Promise<Record<string, string>> {
  const entries = await Promise.all(
    assetIds.map(async (assetId) => {
      const cached = cache.get(assetId);
      if (cached) return [assetId, cached] as const;
      const asset = fixtureAssetById.get(assetId);
      if (!asset) throw new Error(`Unknown fixture asset "${assetId}".`);
      const bytes = await readFile(resolve(fixtureAssetDir(), asset.file));
      const url = `data:${asset.mimeType};base64,${bytes.toString('base64')}`;
      cache.set(assetId, url);
      return [assetId, url] as const;
    }),
  );
  return Object.fromEntries(entries);
}
