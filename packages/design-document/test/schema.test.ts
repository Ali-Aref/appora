import { describe, expect, it } from 'vitest';
import {
  SCHEMA_VERSION,
  DesignDocumentError,
  createEmptyDocument,
  deserializeDesignDocument,
  documentMigrations,
  makeShape,
  makeText,
  migrateDesignDocument,
  parseDesignDocument,
  serializeDesignDocument,
  type DocumentMigration,
} from '../src';
import { phoneFixture } from './fixtures';

describe('design document schema', () => {
  it('parses the representative fixture', () => {
    const document = parseDesignDocument(phoneFixture);
    expect(document.schemaVersion).toBe(SCHEMA_VERSION);
    expect(document.artboards[0]?.width).toBe(1290);
    expect(document.artboards[0]?.height).toBe(2796);
  });

  it('round-trips through serialization without losing data', () => {
    const document = parseDesignDocument(phoneFixture);
    const json = serializeDesignDocument(document);
    const parsed = deserializeDesignDocument(json);
    expect(parsed).toEqual(document);
  });

  it('rejects malformed JSON with a typed error', () => {
    try {
      deserializeDesignDocument('{not json');
      throw new Error('Expected deserialize to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(DesignDocumentError);
      expect((error as DesignDocumentError).code).toBe('INVALID_JSON');
    }
  });

  it('rejects newer schema versions instead of guessing', () => {
    expect(() => parseDesignDocument({ ...phoneFixture, schemaVersion: 99 })).toThrowError(
      /newer than this build/,
    );
  });

  it('rejects invalid layer geometry', () => {
    const invalid = structuredClone(phoneFixture);
    invalid.artboards[0]!.layers[0] = {
      ...invalid.artboards[0]!.layers[0]!,
      width: -10,
    } as never;
    expect(() => parseDesignDocument(invalid)).toThrowError(/failed validation/);
  });

  it('reports missing dependencies in a useful message', () => {
    const invalid = structuredClone(phoneFixture);
    delete (invalid.artboards[0]!.layers[0] as Record<string, unknown>).fill;
    try {
      parseDesignDocument(invalid);
      throw new Error('Expected parse to throw');
    } catch (error) {
      expect((error as DesignDocumentError).code).toBe('INVALID_DOCUMENT');
      expect((error as DesignDocumentError).message).toMatch(/layers\.0/);
    }
  });

  it('applies registered migrations one version at a time', () => {
    const migration: DocumentMigration = {
      from: 0,
      to: 1,
      description: 'test migration',
      migrate: (input) => ({ ...input, schemaVersion: 1, migrated: true }),
    };
    const migrated = migrateDesignDocument(
      { schemaVersion: 0, id: 'doc_test', revision: 0, name: 'test', artboards: [] },
      [migration],
    ) as Record<string, unknown>;
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.migrated).toBe(true);
    expect(documentMigrations).toHaveLength(0);
  });

  it('refuses a migration chain with a gap', () => {
    expect(() => migrateDesignDocument({ schemaVersion: 0, artboards: [] }, [])).toThrowError(
      /No migration is registered/,
    );
  });

  it('creates a valid empty document', () => {
    const document = createEmptyDocument();
    expect(() => parseDesignDocument(document)).not.toThrow();
    expect(document.artboards[0]?.width).toBe(1290);
  });

  it('builds layers with explicit defaults', () => {
    const shape = makeShape('layer_shape', 'Card', {
      width: 100,
      height: 50,
      fill: { type: 'solid', color: '#FFFFFF' },
    });
    const text = makeText('layer_text', 'Headline', { text: 'Hello', width: 300 });
    expect(shape.transform.rotation).toBe(0);
    expect(text.lineHeight).toBe(1.15);
  });

  it('accepts Sprint 05 responsive, device and variant fields additively', () => {
    const document = createEmptyDocument();
    document.artboards[0]!.devicePresetId = 'iphone-67';
    document.artboards[0]!.layers.push(
      makeText('text_responsive', 'Responsive headline', {
        text: 'Adapt me',
        width: 600,
        autoFit: 'shrink',
        minFontSize: 24,
        layout: {
          horizontal: 'stretch',
          vertical: 'top',
          width: 'relative',
          minWidth: 200,
          maxWidth: 1200,
        },
      }),
      {
        id: 'device_responsive',
        name: 'Phone',
        type: 'device',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        layout: { horizontal: 'center', vertical: 'bottom' },
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        deviceId: 'phone-pro-67',
        deviceVersion: 1,
        presetId: 'iphone-67',
        captureAssetId: 'capture',
        width: 800,
        orientation: 'portrait',
        fit: 'cover',
        showShadow: true,
      },
    );
    document.captureSlots.push({
      id: 'slot_semantic',
      name: 'Dashboard',
      assetIds: [],
      platform: 'android',
      family: 'tablet',
      semanticKey: 'dashboard',
      required: true,
      locale: 'de-DE',
    });
    document.variants.push({
      id: 'variant_tablet',
      name: 'Tablet',
      presetId: 'ipad-129',
      orientation: 'landscape',
      layerPatches: [{ layerId: 'text_responsive', patch: { fontSize: 72 } }],
    });

    const parsed = parseDesignDocument(document);
    expect(parsed.artboards[0]?.devicePresetId).toBe('iphone-67');
    expect(parsed.artboards[0]?.layers[0]).toMatchObject({
      autoFit: 'shrink',
      minFontSize: 24,
      layout: { horizontal: 'stretch', width: 'relative' },
    });
    expect(parsed.captureSlots[0]).toMatchObject({
      family: 'tablet',
      semanticKey: 'dashboard',
      required: true,
      locale: 'de-DE',
    });
    expect(parsed.variants[0]).toMatchObject({ presetId: 'ipad-129', orientation: 'landscape' });
  });

  it('rejects invalid responsive anchors', () => {
    const document = createEmptyDocument() as unknown as Record<string, unknown>;
    const artboards = document.artboards as { layers: unknown[] }[];
    artboards[0]!.layers.push({
      ...makeText('text_bad', 'Bad', { text: 'x', width: 100 }),
      layout: { horizontal: 'diagonal' },
    });
    expect(() => parseDesignDocument(document)).toThrowError(/failed validation/);
  });
});
