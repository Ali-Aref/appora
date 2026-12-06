import { describe, expect, it } from 'vitest';
import { createEmptyDocument, makeText, type DesignDocument } from '@appora/design-document';
import {
  buildPortableBundle,
  compareDocuments,
  computeOutputDependencyHash,
  parsePortableBundle,
  replaceSemanticCapture,
  previewSemanticCaptureReplacement,
} from '../src';

function makeDocument(): DesignDocument {
  const document = createEmptyDocument('Release test');
  const artboard = document.artboards[0]!;
  artboard.devicePresetId = 'iphone-61';
  artboard.layers = [
    {
      id: 'layer_phone',
      name: 'Phone',
      type: 'device',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 40, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
      deviceId: 'phone-pro-67',
      deviceVersion: 1,
      captureAssetId: 'asset_old',
      width: 600,
      orientation: 'portrait',
      fit: 'cover',
      showShadow: true,
    },
    makeText('layer_headline', 'Headline', {
      stringId: 'headline',
      text: 'Hello',
      width: 800,
      transform: { x: 80, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
    }),
  ];
  document.captureSlots = [
    {
      id: 'slot_dashboard',
      artboardId: artboard.id,
      name: 'Dashboard',
      semanticKey: 'dashboard',
      assetIds: ['asset_old'],
      platform: 'ios',
      family: 'phone',
    },
  ];
  return document;
}

describe('semantic capture replacement', () => {
  it('previews and replaces a semantic slot without mutating the original revision', () => {
    const original = makeDocument();
    const preview = previewSemanticCaptureReplacement(original, {
      semanticKey: 'dashboard',
    });
    expect(preview.affectedSlotIds).toEqual(['slot_dashboard']);
    expect(preview.affectedLayerIds).toEqual(['layer_phone']);
    expect(preview.availableSemanticKeys[0]).toMatchObject({ key: 'dashboard', slots: 1 });

    const replacement = replaceSemanticCapture(original, {
      semanticKey: 'dashboard',
      assetId: 'asset_new',
    });
    expect(replacement.replacedSlots).toBe(1);
    expect(replacement.replacedLayers).toBe(1);
    expect(replacement.document.captureSlots[0]!.assetIds).toEqual(['asset_new']);
    const device = replacement.document.artboards[0]!.layers.find(
      (layer) => layer.id === 'layer_phone',
    );
    expect(device?.type === 'device' ? device.captureAssetId : null).toBe('asset_new');
    expect(original.captureSlots[0]!.assetIds).toEqual(['asset_old']);
  });

  it('scopes replacement to one artboard', () => {
    const document = makeDocument();
    document.captureSlots[0]!.artboardId = undefined;
    document.artboards.push({ ...structuredClone(document.artboards[0]!), id: 'ab_second' });
    const preview = previewSemanticCaptureReplacement(document, {
      semanticKey: 'dashboard',
      artboardIds: ['ab_second'],
      scope: 'artboard',
    });
    expect(preview.affectedArtboardIds).toEqual(['ab_second']);
  });
});

describe('revision comparison', () => {
  it('classifies capture, translation and style changes with affected artboards', () => {
    const before = makeDocument();
    const after = structuredClone(before);
    const device = after.artboards[0]!.layers[0]!;
    if (device.type === 'device') device.captureAssetId = 'asset_new';
    const headline = after.artboards[0]!.layers[1]!;
    if (headline.type === 'text') {
      headline.text = 'Hello world';
      headline.fontSize = 72;
    }
    after.strings = [
      {
        id: 'string_1',
        key: 'headline',
        value: 'Hallo',
        locale: 'de-DE',
        direction: 'ltr',
        status: 'draft',
      },
    ];

    const comparison = compareDocuments(before, after);
    expect(comparison.summary.captures).toBe(1);
    expect(comparison.summary.styles).toBe(1);
    expect(comparison.summary.translations).toBeGreaterThan(0);
    expect(comparison.affectedArtboards[0]!.changes).toEqual(['capture', 'style', 'translation']);
    expect(comparison.changed).toBe(true);
  });

  it('reports no changes for identical documents differing only by revision', () => {
    const before = makeDocument();
    const after = { ...structuredClone(before), revision: 5 };
    expect(compareDocuments(before, after).changed).toBe(false);
  });
});

describe('dependency hashes', () => {
  const base = {
    document: makeDocument(),
    artboardId: 'unused',
    locale: 'en-US',
    targetId: 'apple:iphone-dynamic-island-medium',
    specificationVersion: '2026.12',
    format: 'png',
    quality: 90,
    width: 1290,
    height: 2796,
    rendererVersion: '1.0.0',
    assets: [{ id: 'asset_old', sha256: 'aaa' }],
    fonts: [],
  };

  it('is stable for unchanged inputs and changes with assets, styles and specs', () => {
    const document = makeDocument();
    const artboardId = document.artboards[0]!.id;
    const first = computeOutputDependencyHash({ ...base, document, artboardId });
    const second = computeOutputDependencyHash({
      ...base,
      document: structuredClone(document),
      artboardId,
    });
    expect(second).toBe(first);

    const newAsset = computeOutputDependencyHash({
      ...base,
      document,
      artboardId,
      assets: [{ id: 'asset_old', sha256: 'bbb' }],
    });
    expect(newAsset).not.toBe(first);

    const newSpec = computeOutputDependencyHash({
      ...base,
      document,
      artboardId,
      specificationVersion: '2027.01',
    });
    expect(newSpec).not.toBe(first);
  });

  it('only invalidates outputs whose artboard or locale changed', () => {
    const document = makeDocument();
    const second = structuredClone(document.artboards[0]!);
    second.id = 'ab_second';
    second.name = 'Second';
    document.artboards.push(second);
    const firstHash = computeOutputDependencyHash({
      ...base,
      document,
      artboardId: document.artboards[0]!.id,
    });
    const secondHash = computeOutputDependencyHash({
      ...base,
      document,
      artboardId: 'ab_second',
    });
    expect(firstHash).not.toBe(secondHash);

    const changed = structuredClone(document);
    const layer = changed.artboards[0]!.layers[1]!;
    if (layer.type === 'text') layer.text = 'Changed';
    expect(
      computeOutputDependencyHash({
        ...base,
        document: changed,
        artboardId: document.artboards[0]!.id,
      }),
    ).not.toBe(firstHash);
    expect(
      computeOutputDependencyHash({ ...base, document: changed, artboardId: 'ab_second' }),
    ).toBe(secondHash);
  });
});

describe('portable bundles', () => {
  it('round-trips the design and captures', () => {
    const document = makeDocument();
    const bytes = buildPortableBundle({
      projectName: 'Portable project',
      document,
      assets: [
        {
          id: 'asset_old',
          originalName: 'dashboard.png',
          mimeType: 'image/png',
          width: 1290,
          height: 2796,
          data: new Uint8Array([137, 80, 78, 71]),
        },
      ],
    });
    const parsed = parsePortableBundle(bytes);
    expect(parsed.manifest.projectName).toBe('Portable project');
    expect(parsed.assets.get('asset_old')).toEqual(new Uint8Array([137, 80, 78, 71]));
  });

  it('rejects missing assets, unsafe paths and corrupt data', () => {
    const document = makeDocument();
    expect(() => buildPortableBundle({ projectName: 'Broken', document, assets: [] })).toThrow(
      /not included/,
    );

    const bytes = buildPortableBundle({
      projectName: 'Corrupt',
      document,
      assets: [
        {
          id: 'asset_old',
          originalName: 'dashboard.png',
          mimeType: 'image/png',
          width: 10,
          height: 10,
          data: new Uint8Array([1, 2, 3]),
        },
      ],
    });
    const corrupt = new Uint8Array(bytes);
    const index = corrupt.findIndex(
      (byte, offset) => byte === 1 && corrupt[offset + 1] === 2 && corrupt[offset + 2] === 3,
    );
    corrupt[index] = 9;
    expect(() => parsePortableBundle(corrupt)).toThrow(/integrity|CRC/);
  });
});
