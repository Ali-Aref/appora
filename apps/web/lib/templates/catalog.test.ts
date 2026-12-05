import { describe, expect, it } from 'vitest';
import { parseDesignDocument } from '@appora/design-document';
import {
  BUILTIN_TEMPLATES,
  collectTemplateLayerIds,
  templateCaptureAssetId,
  templatePreviewAssetUrls,
} from './catalog';
import { validateBuiltinTemplates, validateTemplateDocument } from './validate';

describe('built-in template catalog', () => {
  it('ships between 12 and 20 distinct multi-screen sets', () => {
    expect(BUILTIN_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    expect(BUILTIN_TEMPLATES.length).toBeLessThanOrEqual(20);
    for (const template of BUILTIN_TEMPLATES) {
      expect(template.version).toBeGreaterThan(0);
      expect(template.status).toBe('published');
      expect(template.license).toBe('original');
      expect(template.screens.length).toBeGreaterThanOrEqual(4);
      expect(template.document.artboards).toHaveLength(template.screens.length);
    }
    expect(new Set(BUILTIN_TEMPLATES.map((template) => template.id)).size).toBe(
      BUILTIN_TEMPLATES.length,
    );
  });

  it('passes schema, compatibility and render checks', () => {
    expect(validateBuiltinTemplates()).toEqual([]);
  });

  it('keeps unique layer IDs and resolvable preview assets', () => {
    for (const template of BUILTIN_TEMPLATES) {
      const ids = collectTemplateLayerIds(parseDesignDocument(template.document));
      expect(new Set(ids).size).toBe(ids.length);
      const urls = templatePreviewAssetUrls(template);
      template.screens.forEach((_screen, index) => {
        expect(urls[templateCaptureAssetId(template.slug, index)]).toMatch(/^data:image\/svg\+xml/);
      });
    }
  });

  it('reports a broken document instead of silently publishing it', () => {
    const broken = structuredClone(BUILTIN_TEMPLATES[0]!.document);
    broken.artboards[0]!.layers.push({
      ...broken.artboards[0]!.layers[0]!,
      id: broken.artboards[0]!.layers[0]!.id,
    });
    broken.artboards[0]!.devicePresetId = 'missing-preset';
    const issues = validateTemplateDocument('broken', broken);
    expect(issues.some((issue) => issue.code === 'DUPLICATE_LAYER_ID')).toBe(true);
    expect(issues.some((issue) => issue.code === 'UNKNOWN_PRESET')).toBe(true);
  });
});
