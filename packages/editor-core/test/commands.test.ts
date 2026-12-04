import { describe, expect, it } from 'vitest';
import {
  EditorCommandError,
  applyDesignCommand,
  commandLabel,
  commandMergeKey,
} from '../src/commands';
import { DocumentHistory } from '../src/document-history';
import { SCHEMA_VERSION, makeShape, makeText, type DesignDocument } from '@appora/design-document';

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
        guides: [],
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
    expect(() =>
      applyDesignCommand(value, { type: 'text.set', layerId: 'shape_1', text: 'x' }),
    ).toThrowError(/not a text layer/);
  });

  it('exposes human labels and merge keys for the UI', () => {
    expect(commandLabel({ type: 'text.set', layerId: 'a', text: 'b' })).toBe('Edit text');
    expect(commandMergeKey({ type: 'text.set', layerId: 'a', text: 'b' })).toBe('text:a');
    expect(
      commandMergeKey({ type: 'layer.visibility.set', layerId: 'a', visible: false }),
    ).toBeUndefined();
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

describe('layer structure commands', () => {
  it('adds and deletes layers without mutating the input document', () => {
    const before = document();
    const afterAdd = applyDesignCommand(before, {
      type: 'layer.add',
      artboardId: 'ab_test',
      layer: makeText('text_new', 'New text', { text: 'Added', width: 400 }),
    });
    expect(before.artboards[0]?.layers).toHaveLength(1);
    expect(afterAdd.artboards[0]?.layers).toHaveLength(2);

    const afterDelete = applyDesignCommand(afterAdd, {
      type: 'layer.delete',
      layerId: 'text_new',
    });
    expect(afterDelete.artboards[0]?.layers).toHaveLength(1);
  });

  it('duplicates nested layers with fresh child IDs', () => {
    const value = document();
    value.artboards[0]!.layers.push({
      id: 'group_1',
      name: 'Group',
      type: 'group',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 10, y: 20, rotation: 0, scaleX: 1, scaleY: 1 },
      width: 300,
      height: 200,
      clip: false,
      children: [makeText('child_text', 'Child', { text: 'Child', width: 200 })],
    });
    const after = applyDesignCommand(value, {
      type: 'layer.duplicate',
      layerId: 'group_1',
      newLayerId: 'group_copy',
    });
    const copy = after.artboards[0]?.layers.find((layer) => layer.id === 'group_copy');
    expect(copy?.type).toBe('group');
    if (copy?.type === 'group') {
      expect(copy.children).toHaveLength(1);
      expect(copy.children[0]?.id).not.toBe('child_text');
    }
  });

  it('reorders layers within the same parent only', () => {
    const value = document();
    value.artboards[0]!.layers.push(makeText('text_second', 'Second', { text: 'B', width: 100 }));
    const after = applyDesignCommand(value, {
      type: 'layer.reorder',
      layerId: 'text_headline',
      direction: 'up',
    });
    expect(after.artboards[0]?.layers.map((layer) => layer.id)).toEqual([
      'text_second',
      'text_headline',
    ]);
    const unchanged = applyDesignCommand(after, {
      type: 'layer.reorder',
      layerId: 'text_headline',
      direction: 'up',
    });
    expect(unchanged.artboards[0]?.layers.map((layer) => layer.id)).toEqual([
      'text_second',
      'text_headline',
    ]);
  });

  it('groups selected layers and ungroups them back into place', () => {
    const value = document();
    value.artboards[0]!.layers.push(
      makeText('text_second', 'Second', {
        text: 'B',
        width: 100,
        transform: { x: 300, y: 400, rotation: 0, scaleX: 1, scaleY: 1 },
      }),
    );
    const grouped = applyDesignCommand(value, {
      type: 'layer.group',
      artboardId: 'ab_test',
      groupId: 'group_new',
      layerIds: ['text_headline', 'text_second'],
      name: 'Pair',
      box: { x: 100, y: 200, width: 300, height: 300 },
    });
    const group = grouped.artboards[0]?.layers.find((layer) => layer.id === 'group_new');
    expect(group?.type).toBe('group');
    if (group?.type === 'group') {
      expect(group.children).toHaveLength(2);
      expect(group.children[0]?.transform).toMatchObject({ x: 0, y: 0 });
      expect(group.children[1]?.transform).toMatchObject({ x: 200, y: 200 });
    }

    const ungrouped = applyDesignCommand(grouped, {
      type: 'layer.ungroup',
      groupId: 'group_new',
    });
    expect(ungrouped.artboards[0]?.layers).toHaveLength(2);
    expect(ungrouped.artboards[0]?.layers[0]?.transform).toMatchObject({ x: 100, y: 200 });
  });

  it('updates size, shape style, image style and icon properties', () => {
    const value = document();
    value.artboards[0]!.layers.push(
      makeShape('shape_1', 'Shape', {
        width: 100,
        height: 100,
        fill: { type: 'solid', color: '#FFFFFF' },
      }),
    );
    value.artboards[0]!.layers.push({
      id: 'image_1',
      name: 'Image',
      type: 'image',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      assetId: 'asset',
      width: 100,
      height: 100,
      fit: 'cover',
      radius: 0,
      mask: 'none',
    });

    const resized = applyDesignCommand(value, {
      type: 'layer.size.set',
      layerId: 'shape_1',
      width: 240,
      height: 180,
    });
    expect(resized.artboards[0]?.layers.find((layer) => layer.id === 'shape_1')).toMatchObject({
      width: 240,
      height: 180,
    });
    expect(() =>
      applyDesignCommand(value, {
        type: 'layer.size.set',
        layerId: 'shape_1',
        width: 0,
      }),
    ).toThrowError(/positive/);

    const styled = applyDesignCommand(resized, {
      type: 'shape.style.set',
      layerId: 'shape_1',
      patch: {
        shape: 'icon',
        icon: 'star',
        radius: 12,
        stroke: { color: '#FDE68A', width: 2 },
        shadow: { color: 'rgba(0,0,0,0.4)', blur: 12, offsetX: 0, offsetY: 4 },
      },
    });
    expect(styled.artboards[0]?.layers.find((layer) => layer.id === 'shape_1')).toMatchObject({
      shape: 'icon',
      icon: 'star',
      radius: 12,
    });

    const imageStyled = applyDesignCommand(value, {
      type: 'image.style.set',
      layerId: 'image_1',
      patch: {
        fit: 'contain',
        mask: 'circle',
        radius: 24,
        crop: { x: 0.1, y: 0.2, width: 0.5, height: 0.4 },
      },
    });
    expect(imageStyled.artboards[0]?.layers.find((layer) => layer.id === 'image_1')).toMatchObject({
      fit: 'contain',
      mask: 'circle',
      radius: 24,
      crop: { x: 0.1, y: 0.2, width: 0.5, height: 0.4 },
    });
  });

  it('adds, moves and removes guides', () => {
    const added = applyDesignCommand(document(), {
      type: 'guide.add',
      artboardId: 'ab_test',
      guideId: 'guide_1',
      axis: 'x',
      position: 400,
    });
    expect(added.artboards[0]?.guides).toEqual([{ id: 'guide_1', axis: 'x', position: 400 }]);
    const moved = applyDesignCommand(added, {
      type: 'guide.move',
      artboardId: 'ab_test',
      guideId: 'guide_1',
      position: 640,
    });
    expect(moved.artboards[0]?.guides[0]?.position).toBe(640);
    const removed = applyDesignCommand(moved, {
      type: 'guide.remove',
      artboardId: 'ab_test',
      guideId: 'guide_1',
    });
    expect(removed.artboards[0]?.guides).toEqual([]);
  });
});
