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
    expect(() =>
      migrateDesignDocument({ schemaVersion: 0, artboards: [] }, []),
    ).toThrowError(/No migration is registered/);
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
});
