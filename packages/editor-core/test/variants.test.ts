import { describe, expect, it } from 'vitest';
import {
  createDeviceVariant,
  findVariant,
  isVariantPropertyOverridden,
  overriddenLayerIds,
  variantOverrideCount,
  variantPatch,
  variantTargetSize,
  withVariantPatch,
  withoutVariantPatch,
} from '../src/variants';
import { createEmptyDocument } from '@appora/design-document';

describe('device variants', () => {
  it('creates a variant with explicit target metadata', () => {
    const variant = createDeviceVariant({
      name: 'Android tablet',
      presetId: 'android-tablet',
      orientation: 'landscape',
      targetWidth: 2560,
      targetHeight: 1600,
      artboardId: 'ab_1',
      locale: 'de-DE',
    });
    expect(variant.name).toBe('Android tablet');
    expect(variant.presetId).toBe('android-tablet');
    expect(variant.orientation).toBe('landscape');
    expect(variant.targetWidth).toBe(2560);
    expect(variant.layerPatches).toEqual([]);
  });

  it('merges patches per layer and counts explicit overrides', () => {
    let variant = createDeviceVariant({ name: 'Phone' });
    variant = withVariantPatch(variant, 'layer_a', { fontSize: 40 });
    variant = withVariantPatch(variant, 'layer_a', { color: '#FFFFFF' });
    variant = withVariantPatch(variant, 'layer_b', { width: 100 });

    expect(variantPatch(variant, 'layer_a')).toEqual({ fontSize: 40, color: '#FFFFFF' });
    expect(isVariantPropertyOverridden(variant, 'layer_a', 'fontSize')).toBe(true);
    expect(isVariantPropertyOverridden(variant, 'layer_a', 'width')).toBe(false);
    expect(variantOverrideCount(variant)).toBe(3);
    expect(overriddenLayerIds(variant).sort()).toEqual(['layer_a', 'layer_b']);
  });

  it('resets one property or the whole layer patch', () => {
    let variant = createDeviceVariant({ name: 'Phone' });
    variant = withVariantPatch(variant, 'layer_a', { fontSize: 40, color: '#FFF' });
    const oneKey = withoutVariantPatch(variant, 'layer_a', ['fontSize']);
    expect(variantPatch(oneKey, 'layer_a')).toEqual({ color: '#FFF' });

    const all = withoutVariantPatch(oneKey, 'layer_a');
    expect(variantPatch(all, 'layer_a')).toBeUndefined();
    expect(all.layerPatches).toHaveLength(0);
  });

  it('resolves target size from explicit dimensions or preset orientation', () => {
    const explicit = createDeviceVariant({
      name: 'Custom',
      targetWidth: 800,
      targetHeight: 1200,
    });
    expect(
      variantTargetSize(explicit, { width: 100, height: 200 }, { width: 1, height: 1 }),
    ).toEqual({
      width: 800,
      height: 1200,
    });

    const landscape = createDeviceVariant({
      name: 'Landscape',
      orientation: 'landscape',
    });
    expect(
      variantTargetSize(landscape, { width: 1290, height: 2796 }, { width: 1, height: 1 }),
    ).toEqual({ width: 2796, height: 1290 });
  });

  it('finds variants in a document', () => {
    const document = createEmptyDocument();
    const variant = createDeviceVariant({ name: 'Find me' });
    document.variants.push(variant);
    expect(findVariant(document, variant.id)?.name).toBe('Find me');
    expect(findVariant(document, 'missing')).toBeUndefined();
  });
});
