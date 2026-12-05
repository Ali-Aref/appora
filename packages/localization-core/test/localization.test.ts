import { describe, expect, it } from 'vitest';
import {
  createArtboard,
  createEmptyDocument,
  createLocalizationConfig,
  makeText,
  solid,
  type DesignDocument,
  type TextLayer,
} from '@appora/design-document';
import {
  buildStringCatalog,
  defaultLocaleDefinition,
  exportTranslations,
  exportTranslationsCsv,
  importTranslations,
  resolveLocalizedDocument,
  sourceLocaleOf,
  staleTranslationKeys,
  translationHealth,
  validateLocalization,
} from '../src';

function textLayer(id: string, stringId: string, text: string, width = 600): TextLayer {
  return makeText(id, id, {
    stringId,
    text,
    width,
    height: 120,
    fontSize: 48,
    fontFamily: 'Inter',
  });
}

function localizedDocument(): DesignDocument {
  const base = createEmptyDocument('Localization test');
  const artboard = createArtboard({ name: 'Home', width: 1290, height: 2796 });
  artboard.layers.push(textLayer('layer_headline', 'headline', 'Your app, beautifully presented.'));
  artboard.layers.push({
    id: 'layer_phone',
    name: 'Phone',
    type: 'device',
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 200, y: 700, rotation: 0, scaleX: 1, scaleY: 1 },
    deviceId: 'phone-pro-67',
    deviceVersion: 1,
    captureAssetId: 'asset_source',
    width: 400,
    orientation: 'portrait',
    fit: 'cover',
    showShadow: true,
  });
  artboard.layers.push({
    id: 'layer_logo',
    name: 'Logo',
    type: 'image',
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 900, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
    assetId: 'asset_logo',
    width: 120,
    height: 120,
    fit: 'contain',
    radius: 0,
    mask: 'none',
  });
  return {
    ...base,
    artboards: [artboard],
    localization: {
      ...createLocalizationConfig(),
      sourceLocale: 'en-US',
      locales: [
        {
          ...defaultLocaleDefinition('en-US'),
          id: 'en-US',
          mirrorLayout: false,
        },
        defaultLocaleDefinition('de-DE'),
        defaultLocaleDefinition('fa-IR'),
      ],
      glossary: [
        { id: 'term_dashboard', term: 'dashboard', translations: { 'de-DE': 'Übersicht' } },
      ],
    },
    strings: [
      {
        id: 'str_headline_de',
        key: 'headline',
        value: 'Deine App, wunderschön präsentiert.',
        locale: 'de-DE',
        direction: 'ltr',
        status: 'reviewed',
        sourceText: 'Your app, beautifully presented.',
      },
      {
        id: 'str_headline_fa',
        key: 'headline',
        value: 'برنامه شما، زیبا ارائه شده است.',
        locale: 'fa-IR',
        direction: 'rtl',
        status: 'reviewed',
        sourceText: 'Your app, beautifully presented.',
      },
    ],
  };
}

describe('localization catalog', () => {
  it('builds stable string entries and reports translation health', () => {
    const document = localizedDocument();
    const catalog = buildStringCatalog(document);
    expect(catalog.entries).toHaveLength(1);
    expect(catalog.entries[0]?.key).toBe('headline');
    expect(catalog.entries[0]?.translations['fa-IR']?.status).toBe('reviewed');
    expect(sourceLocaleOf(document)).toBe('en-US');
    expect(translationHealth(document, 'de-DE')).toMatchObject({
      total: 1,
      translated: 1,
      reviewed: 1,
      missing: 0,
    });
    expect(staleTranslationKeys(document, 'de-DE')).toEqual([]);
  });

  it('treats duplicate source text as one catalog entry and flags unbound text', () => {
    const document = localizedDocument();
    document.artboards[0]!.layers.push(textLayer('layer_dup', 'headline', 'Duplicate'));
    document.artboards[0]!.layers.push(
      makeText('layer_unbound', 'Unbound', { text: 'Not translated', width: 400 }),
    );
    const catalog = buildStringCatalog(document);
    expect(catalog.entries).toHaveLength(1);
    expect(catalog.entries[0]?.layers).toHaveLength(2);
    expect(catalog.unboundLayers.map((layer) => layer.layerId)).toContain('layer_unbound');
  });
});

describe('localized document resolution', () => {
  it('applies translations and base direction while keeping source fallback explicit', () => {
    const document = localizedDocument();
    const resolved = resolveLocalizedDocument(document, 'de-DE');
    const headline = resolved.document.artboards[0]!.layers.find(
      (layer) => layer.id === 'layer_headline',
    ) as TextLayer;
    expect(headline.text).toBe('Deine App, wunderschön präsentiert.');
    expect(headline.direction).toBe('ltr');
    expect(resolved.direction).toBe('ltr');
  });

  it('mirrors text and shapes for RTL but never device captures or logos', () => {
    const document = localizedDocument();
    const resolved = resolveLocalizedDocument(document, 'fa-IR');
    const layers = resolved.document.artboards[0]!.layers;
    const headline = layers.find((layer) => layer.id === 'layer_headline')!;
    const phone = layers.find((layer) => layer.id === 'layer_phone')!;
    const logo = layers.find((layer) => layer.id === 'layer_logo')!;
    expect(resolved.direction).toBe('rtl');
    expect(resolved.mirrorLayout).toBe(true);
    expect(headline.transform.x).toBe(1290 - 0 - headline.width);
    expect(phone.transform.x).toBe(200);
    expect(logo.transform.x).toBe(900);
    expect(resolved.warnings.some((warning) => warning.code === 'RTL_LAYOUT_MIRRORED')).toBe(true);
  });

  it('applies a per-locale variant patch after mirroring and translation', () => {
    const document = localizedDocument();
    document.variants.push({
      id: 'variant_fa',
      name: 'Persian layout',
      locale: 'fa-IR',
      layerPatches: [{ layerId: 'layer_headline', patch: { align: 'center' } }],
    });
    const resolved = resolveLocalizedDocument(document, 'fa-IR');
    const headline = resolved.document.artboards[0]!.layers.find(
      (layer) => layer.id === 'layer_headline',
    ) as TextLayer;
    expect(headline.align).toBe('center');
    expect(headline.text).toContain('برنامه');
  });

  it('replaces a localized capture and warns when a required one is missing', () => {
    const document = localizedDocument();
    document.captureSlots.push({
      id: 'slot_de',
      artboardId: document.artboards[0]!.id,
      layerId: 'layer_phone',
      name: 'German capture',
      assetIds: ['asset_de'],
      platform: 'universal',
      locale: 'de-DE',
      required: true,
    });
    const de = resolveLocalizedDocument(document, 'de-DE');
    const phone = de.document.artboards[0]!.layers.find(
      (layer) => layer.id === 'layer_phone',
    ) as Extract<DesignDocument['artboards'][number]['layers'][number], { type: 'device' }>;
    expect(phone.captureAssetId).toBe('asset_de');

    document.captureSlots.push({
      id: 'slot_fa',
      artboardId: document.artboards[0]!.id,
      layerId: 'layer_phone',
      name: 'Persian capture',
      assetIds: [],
      platform: 'universal',
      locale: 'fa-IR',
      required: true,
    });
    const fa = resolveLocalizedDocument(document, 'fa-IR');
    expect(fa.warnings.some((warning) => warning.code === 'CAPTURE_LOCALE_MISSING')).toBe(true);
  });

  it('marks a source edit stale without deleting the translator value', () => {
    const document = localizedDocument();
    const headline = document.artboards[0]!.layers.find(
      (layer) => layer.id === 'layer_headline',
    ) as TextLayer;
    headline.text = 'New source headline';
    // The command layer performs this transition; mirror it here for the
    // resolution assertion.
    for (const row of document.strings) {
      if (row.locale !== 'en-US') row.status = 'stale';
    }
    const resolved = resolveLocalizedDocument(document, 'fa-IR');
    expect(resolved.warnings.some((warning) => warning.code === 'TRANSLATION_STALE')).toBe(true);
    expect(resolved.document.strings.find((row) => row.locale === 'fa-IR')?.value).toContain(
      'برنامه',
    );
  });
});

describe('translation file import and export', () => {
  it('exports CSV with safe spreadsheet escaping and imports it back', () => {
    const document = localizedDocument();
    document.strings[0]!.value = '=SUM(A1:A2), "quoted"\nSecond line';
    const csv = exportTranslationsCsv(document);
    expect(csv).toContain('"\'=SUM(A1:A2), ""quoted""');
    const imported = importTranslations(document, csv, 'csv');
    expect(imported.errors).toEqual([]);
    expect(imported.conflicts).toEqual([]);
    expect(imported.rows).toHaveLength(2);
    const de = imported.rows.find((row) => row.locale === 'de-DE');
    expect(de?.value).toBe('=SUM(A1:A2), "quoted"\nSecond line');
    expect(de?.status).toBe('reviewed');
  });

  it('rejects unknown IDs, disabled locales, source rows and conflicting duplicates', () => {
    const document = localizedDocument();
    const csv = [
      'string_id,locale,source,translation,status',
      '"unknown","de-DE","x","Unbekannt","draft"',
      '"headline","fr-FR","x","Bonjour","draft"',
      '"headline","en-US","x","Changed source","draft"',
      '"headline","de-DE","x","Eins","draft"',
      '"headline","de-DE","x","Zwei","reviewed"',
      '"headline","de-DE","x","Eins","draft"',
    ].join('\n');
    const imported = importTranslations(document, csv, 'csv');
    expect(imported.errors.map((error) => error.message).join(' ')).toMatch(/Unknown string ID/);
    expect(imported.errors.map((error) => error.message).join(' ')).toMatch(/not enabled/);
    expect(imported.errors.map((error) => error.message).join(' ')).toMatch(/read-only/);
    expect(imported.conflicts).toHaveLength(1);
    expect(imported.rows).toHaveLength(1);
    expect(imported.rows[0]?.value).toBe('Eins');
  });

  it('round-trips JSON and rejects malformed JSON', () => {
    const document = localizedDocument();
    const json = exportTranslations(document, 'json');
    const imported = importTranslations(document, json, 'json');
    expect(imported.errors).toEqual([]);
    expect(imported.rows).toHaveLength(2);
    expect(importTranslations(document, '{oops', 'json').errors[0]?.message).toMatch(/malformed/);
  });

  it('parses quoted CSV fields with commas, escaped quotes and embedded newlines', () => {
    const document = localizedDocument();
    const csv =
      'string_id,locale,source,translation,status\n' +
      '"headline","de-DE","x","First, ""quoted""\nsecond line","draft"\n';
    const imported = importTranslations(document, csv, 'csv');
    expect(imported.rows[0]?.value).toBe('First, "quoted"\nsecond line');
  });
});

describe('localization validation', () => {
  it('reports missing translations, stale rows and invalid locale requests', () => {
    const document = localizedDocument();
    document.strings = document.strings.filter((row) => row.locale !== 'de-DE');
    document.strings.find((row) => row.locale === 'fa-IR')!.status = 'stale';
    const result = validateLocalization(document, ['de-DE', 'fa-IR', 'xx-XX']);
    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['TRANSLATION_MISSING', 'TRANSLATION_STALE', 'LOCALE_UNKNOWN']),
    );
  });

  it('flags translated text that overflows a fixed box', () => {
    const document = localizedDocument();
    const headline = document.artboards[0]!.layers.find(
      (layer) => layer.id === 'layer_headline',
    ) as TextLayer;
    headline.height = 70;
    headline.autoFit = 'none';
    const result = validateLocalization(document, ['de-DE']);
    expect(result.issues.map((issue) => issue.code)).toContain('TRANSLATION_OVERFLOW');
  });

  it('blocks a required localized capture with no asset', () => {
    const document = localizedDocument();
    document.captureSlots.push({
      id: 'slot_de_missing',
      artboardId: document.artboards[0]!.id,
      name: 'Required German capture',
      assetIds: [],
      platform: 'universal',
      locale: 'de-DE',
      required: true,
    });
    const result = validateLocalization(document, ['de-DE']);
    expect(result.issues.map((issue) => issue.code)).toContain('CAPTURE_LOCALE_MISSING');
    expect(result.ok).toBe(false);
  });
});
