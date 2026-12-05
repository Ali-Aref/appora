import { describe, expect, it } from 'vitest';
import {
  APPLE_APP_STORE_2026_12,
  GOOGLE_PLAY_2026_12,
  acceptedSizes,
  canonicalSize,
  checkTargetSize,
  getStoreSpecification,
  getStoreTarget,
  listStoreTargets,
  storeTargetsForPreset,
} from '../src';

describe('store specification registry', () => {
  it('exposes versioned specifications with source links and verification dates', () => {
    for (const specification of [APPLE_APP_STORE_2026_12, GOOGLE_PLAY_2026_12]) {
      expect(specification.version).toMatch(/^\d{4}\.\d{2}$/);
      expect(specification.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(specification.sources.length).toBeGreaterThan(0);
      expect(specification.sources.every((source) => source.url.startsWith('https://'))).toBe(true);
      expect(specification.targets.length).toBeGreaterThan(0);
    }
    expect(getStoreSpecification(APPLE_APP_STORE_2026_12.id)).toBe(APPLE_APP_STORE_2026_12);
    expect(getStoreSpecification('missing')).toBeUndefined();
  });

  it('keeps required Apple device groups and the Google feature graphic explicit', () => {
    const iphoneMedium = getStoreTarget('apple:iphone-dynamic-island-medium');
    const ipad = getStoreTarget('apple:ipad-13');
    expect(iphoneMedium?.required).toBe(true);
    expect(ipad?.required).toBe(true);
    expect(APPLE_APP_STORE_2026_12.featureGraphic).toBeUndefined();
    expect(GOOGLE_PLAY_2026_12.featureGraphic).toMatchObject({
      width: 1024,
      height: 500,
      transparency: 'forbidden',
    });
  });

  it('maps device presets to store targets across both stores', () => {
    expect(storeTargetsForPreset('iphone-67').map((target) => target.id)).toContain(
      'apple:iphone-dynamic-island-large',
    );
    expect(storeTargetsForPreset('android-phone').map((target) => target.id)).toEqual([
      'google:phone',
    ]);
    expect(storeTargetsForPreset('ipad-129').map((target) => target.id)).toContain('apple:ipad-13');
    expect(storeTargetsForPreset('android-tablet').map((target) => target.id)).toEqual([
      'google:tablet',
    ]);
    expect(storeTargetsForPreset('missing')).toEqual([]);
  });

  it('swaps Apple exact sizes for landscape and uses canonical export dimensions', () => {
    const target = getStoreTarget('apple:iphone-dynamic-island-large')!;
    expect(acceptedSizes(target, 'landscape')).toContainEqual({ width: 2796, height: 1290 });
    expect(canonicalSize(target, 'portrait')).toEqual({ width: 1260, height: 2736 });
    expect(checkTargetSize(target, { width: 1260, height: 2736 })).toMatchObject({
      ok: true,
      exact: true,
    });
    expect(checkTargetSize(target, { width: 630, height: 1368 })).toMatchObject({
      ok: true,
      exact: false,
    });
    expect(checkTargetSize(target, { width: 1000, height: 1000 }).ok).toBe(false);
  });

  it('enforces Google Play side and aspect limits', () => {
    const phone = getStoreTarget('google:phone')!;
    expect(checkTargetSize(phone, { width: 1080, height: 1920 })).toMatchObject({ ok: true });
    expect(checkTargetSize(phone, { width: 300, height: 600 }).ok).toBe(false);
    expect(checkTargetSize(phone, { width: 5000, height: 5000 }).ok).toBe(false);
    expect(checkTargetSize(phone, { width: 320, height: 900 }).ok).toBe(false);
    expect(canonicalSize(phone, 'landscape')).toEqual({ width: 1920, height: 1080 });
  });

  it('has unique target ids across specifications', () => {
    const ids = listStoreTargets().map((target) => target.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
