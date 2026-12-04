import {
  fixtureAssets,
  getFixture,
  getFixtureAsset,
  type FixtureDefinition,
} from '@appora/test-fixtures';

export function fixtureAssetUrl(assetId: string): string {
  return `/api/fixtures/assets/${encodeURIComponent(assetId)}`;
}

export function fixtureAssetUrls(fixtureId: string): Record<string, string> {
  const fixture = getFixture(fixtureId);
  const urls: Record<string, string> = {};
  for (const assetId of fixture.assetIds) {
    if (!getFixtureAsset(assetId)) {
      throw new Error(`Fixture "${fixtureId}" references unknown asset "${assetId}".`);
    }
    urls[assetId] = fixtureAssetUrl(assetId);
  }
  return urls;
}

export function fixturePreviewList(): FixtureDefinition[] {
  return ['phone', 'tablet', 'panorama', 'rtl', 'feature-matrix'].map((id) => getFixture(id));
}

export { fixtureAssets };
