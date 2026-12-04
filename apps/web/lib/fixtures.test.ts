import { describe, expect, it } from 'vitest';
import { fixtureAssetUrl, fixtureAssetUrls } from './fixtures';

describe('fixture asset URLs', () => {
  it('maps fixture assets to the same-origin fixture API', () => {
    expect(fixtureAssetUrl('capture-phone-dashboard')).toBe(
      '/api/fixtures/assets/capture-phone-dashboard',
    );
  });

  it('only includes assets the fixture actually references', () => {
    const urls = fixtureAssetUrls('phone');
    expect(urls['capture-phone-dashboard']).toBe(
      '/api/fixtures/assets/capture-phone-dashboard',
    );
    expect(urls['decor-orb-2048']).toBe('/api/fixtures/assets/decor-orb-2048');
    expect(Object.keys(urls)).toHaveLength(2);
  });
});
