import { describe, expect, it } from 'vitest';
import { APPLE_APP_STORE_2026_12, GOOGLE_PLAY_2026_12, validateStoreSpecification } from '../src';

describe('store specification validation', () => {
  it('accepts the shipped registries', () => {
    expect(validateStoreSpecification(APPLE_APP_STORE_2026_12).ok).toBe(true);
    expect(validateStoreSpecification(GOOGLE_PLAY_2026_12).ok).toBe(true);
  });

  it('rejects a target that belongs to another store', () => {
    const broken = structuredClone(APPLE_APP_STORE_2026_12);
    broken.targets[0]!.storeId = 'google-play';
    const result = validateStoreSpecification(broken);
    expect(result.ok).toBe(false);
    expect(result.issues.join(' ')).toMatch(/belongs to google-play/);
  });

  it('rejects duplicate target ids and impossible counts', () => {
    const broken = structuredClone(GOOGLE_PLAY_2026_12);
    broken.targets.push(structuredClone(broken.targets[0]!));
    broken.targets[0]!.count.max = broken.maxScreenshots + 1;
    const result = validateStoreSpecification(broken);
    expect(result.ok).toBe(false);
    expect(result.issues.join(' ')).toMatch(/Duplicate target id/);
    expect(result.issues.join(' ')).toMatch(/caps at/);
  });

  it('rejects a malformed range rule', () => {
    const broken = structuredClone(GOOGLE_PLAY_2026_12);
    const target = broken.targets[0]!;
    if (target.sizeRule.mode === 'range') target.sizeRule.minSide = 5000;
    const result = validateStoreSpecification(broken);
    expect(result.ok).toBe(false);
    expect(result.issues.join(' ')).toMatch(/minSide|outside/);
  });
});
