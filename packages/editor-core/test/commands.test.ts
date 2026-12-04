import { describe, expect, it } from 'vitest';
import {
  EditorCommandError,
  applyDesignCommand,
  commandLabel,
  commandMergeKey,
} from '../src/commands';
import { DocumentHistory } from '../src/document-history';
import { SCHEMA_VERSION, makeText, type DesignDocument } from '@appora/design-document';

function document(): DesignDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'doc_test',
    revision: 0,
    name: 'Test',
    artboards: [
      {
        id: 'ab_test',
        name: 'Screenshot',
        width: 1290,
        height: 2796,
        background: { type: 'solid', color: '#000000' },
        layers: [
          makeText('text_headline', 'Headline', {
            text: 'Original',
            width: 900,
            fontSize: 96,
            transform: { x: 100, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
        ],
      },
    ],
    sharedLayers: [],
    tokens: { colors: {}, typography: {}, radius: {} },
    captureSlots: [],
    strings: [],
    variants: [],
    metadata: { fixture: false },
  };
}

describe('applyDesignCommand', () => {
  it('is immutable and updates text', () => {
    const before = document();
    const after = applyDesignCommand(before, {
      type: 'text.set',
      layerId: 'text_headline',
      text: 'Updated',
    });
    expect(before.artboards[0]?.layers[0]).toMatchObject({ text: 'Original' });
    expect(after.artboards[0]?.layers[0]).toMatchObject({ text: 'Updated' });
    expect(after).not.toBe(before);
  });

  it('updates transforms without replacing sibling values', () => {
    const after = applyDesignCommand(document(), {
      type: 'layer.transform.set',
      layerId: 'text_headline',
      patch: { rotation: 12 },
    });
    expect(after.artboards[0]?.layers[0]?.transform).toEqual({
      x: 100,
      y: 200,
      rotation: 12,
      scaleX: 1,
      scaleY: 1,
    });
  });

  it('translates relative to the current position', () => {
    const after = applyDesignCommand(document(), {
      type: 'layer.translate',
      layerId: 'text_headline',
      dx: 25,
      dy: -10,
    });
    expect(after.artboards[0]?.layers[0]?.transform).toMatchObject({ x: 125, y: 190 });
  });

  it('throws a typed error for a missing layer', () => {
    expect(() =>
      applyDesignCommand(document(), { type: 'text.set', layerId: 'missing', text: 'x' }),
    ).toThrowError(EditorCommandError);
  });

  it('rejects text commands on a non-text layer', () => {
    const value = document();
    value.artboards[0]!.layers[0] = {
      id: 'shape_1',
      name: 'Shape',
      type: 'shape',
      shape: 'rect',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      width: 10,
      height: 10,
      fill: { type: 'solid', color: '#FFFFFF' },
      radius: 0,
    };
    expect(() => applyDesignCommand(value, { type: 'text.set', layerId: 'shape_1', text: 'x' })).toThrowError(
      /not a text layer/,
    );
  });

  it('exposes human labels and merge keys for the UI', () => {
    expect(commandLabel({ type: 'text.set', layerId: 'a', text: 'b' })).toBe('Edit text');
    expect(commandMergeKey({ type: 'text.set', layerId: 'a', text: 'b' })).toBe('text:a');
    expect(commandMergeKey({ type: 'layer.visibility.set', layerId: 'a', visible: false })).toBeUndefined();
  });
});

describe('DocumentHistory', () => {
  it('undoes and redoes document commands', () => {
    const history = new DocumentHistory(document());
    history.execute({ type: 'text.set', layerId: 'text_headline', text: 'First' });
    history.execute({ type: 'layer.translate', layerId: 'text_headline', dx: 50, dy: 0 });
    expect(history.document.artboards[0]?.layers[0]).toMatchObject({
      text: 'First',
      transform: expect.objectContaining({ x: 150 }),
    });

    history.undo();
    expect(history.document.artboards[0]?.layers[0]?.transform.x).toBe(100);
    history.undo();
    expect(history.document.artboards[0]?.layers[0]).toMatchObject({ text: 'Original' });
    history.redo();
    expect(history.document.artboards[0]?.layers[0]).toMatchObject({ text: 'First' });
  });

  it('groups a drag gesture into one undo step', () => {
    const history = new DocumentHistory(document());
    history.beginTransaction('Drag layer');
    history.execute({ type: 'layer.translate', layerId: 'text_headline', dx: 10, dy: 0 });
    history.execute({ type: 'layer.translate', layerId: 'text_headline', dx: 10, dy: 0 });
    history.commitTransaction();
    expect(history.undoLabel).toBe('Drag layer');
    history.undo();
    expect(history.document.artboards[0]?.layers[0]?.transform.x).toBe(100);
  });
});
