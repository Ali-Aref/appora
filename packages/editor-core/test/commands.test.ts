import { describe, expect, it } from 'vitest';
import {
  EditorCommandError,
  applyDesignCommand,
  commandLabel,
  commandMergeKey,
} from '../src/commands';
import { DocumentHistory } from '../src/document-history';
import {
  SCHEMA_VERSION,
  createLocalizationConfig,
  makeShape,
  makeText,
  type DesignDocument,
  type LocaleDefinition,
} from '@appora/design-document';

function localeDefinition(id: string, direction: 'ltr' | 'rtl' = 'ltr'): LocaleDefinition {
  return {
    id,
    name: id,
    nativeName: id,
    direction,
    enabled: true,
    mirrorLayout: direction === 'rtl',
    storeLocales: { 'apple-app-store': id, 'google-play': id },
  };
}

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
    localization: createLocalizationConfig(),
    sharedLayers: [],
    tokens: { colors: {}, typography: {}, radius: {}, gradients: {}, styles: {} },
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

describe('multi-artboard commands', () => {
  function twoBoards(): DesignDocument {
    const value = document();
    value.artboards.push({
      id: 'ab_second',
      name: 'Second',
      width: 1290,
      height: 2796,
      background: { type: 'solid', color: '#111111' },
      guides: [],
      layers: [
        {
          id: 'device_second',
          name: 'Phone',
          type: 'device',
          visible: true,
          locked: false,
          opacity: 1,
          panorama: false,
          transform: { x: 100, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
          deviceId: 'phone-pro-67',
          deviceVersion: 1,
          captureAssetId: 'capture-old',
          width: 760,
          orientation: 'portrait',
          fit: 'cover',
          showShadow: true,
        },
      ],
    });
    value.captureSlots = [
      {
        id: 'slot_second',
        artboardId: 'ab_second',
        name: 'Second capture',
        assetIds: ['capture-old'],
        platform: 'ios',
      },
    ];
    return value;
  }

  it('adds, renames, reorders and deletes artboards with their capture slots', () => {
    const added = applyDesignCommand(twoBoards(), {
      type: 'artboard.add',
      index: 1,
      artboard: {
        id: 'ab_third',
        name: 'Third',
        width: 1290,
        height: 2796,
        background: { type: 'solid', color: '#000000' },
        layers: [],
        guides: [],
      },
    });
    expect(added.artboards.map((artboard) => artboard.id)).toEqual([
      'ab_test',
      'ab_third',
      'ab_second',
    ]);

    const renamed = applyDesignCommand(added, {
      type: 'artboard.rename',
      artboardId: 'ab_third',
      name: 'Feature',
    });
    expect(renamed.artboards[1]?.name).toBe('Feature');

    const reordered = applyDesignCommand(renamed, {
      type: 'artboard.reorder',
      artboardId: 'ab_third',
      direction: 'right',
    });
    expect(reordered.artboards.map((artboard) => artboard.id)).toEqual([
      'ab_test',
      'ab_second',
      'ab_third',
    ]);

    const deleted = applyDesignCommand(reordered, {
      type: 'artboard.delete',
      artboardId: 'ab_second',
    });
    expect(deleted.artboards.map((artboard) => artboard.id)).toEqual(['ab_test', 'ab_third']);
    expect(deleted.captureSlots.some((slot) => slot.id === 'slot_second')).toBe(false);
  });

  it('duplicates an artboard and its slot with fresh layer IDs', () => {
    const duplicated = applyDesignCommand(twoBoards(), {
      type: 'artboard.duplicate',
      artboardId: 'ab_second',
      newArtboardId: 'ab_copy',
      name: 'Second copy',
    });
    const copy = duplicated.artboards.find((artboard) => artboard.id === 'ab_copy');
    expect(copy?.name).toBe('Second copy');
    if (copy) {
      expect(copy.layers[0]?.id).not.toBe('device_second');
      expect(duplicated.captureSlots.some((slot) => slot.artboardId === 'ab_copy')).toBe(true);
    }
  });

  it('configures and clears panorama slices', () => {
    const enabled = applyDesignCommand(twoBoards(), {
      type: 'document.panorama.configure',
      enabled: true,
    });
    expect(enabled.artboards.map((artboard) => artboard.panorama)).toEqual([
      { sliceIndex: 0, sliceWidth: 1290, offset: 0 },
      { sliceIndex: 1, sliceWidth: 1290, offset: 1290 },
    ]);
    const disabled = applyDesignCommand(enabled, {
      type: 'document.panorama.configure',
      enabled: false,
    });
    expect(disabled.artboards.every((artboard) => !artboard.panorama)).toBe(true);
  });

  it('moves a layer to panorama shared coordinates and back without losing its position', () => {
    const panorama = applyDesignCommand(twoBoards(), {
      type: 'document.panorama.configure',
      enabled: true,
    });
    const shared = applyDesignCommand(panorama, {
      type: 'layer.shared.set',
      layerId: 'device_second',
      shared: true,
      panorama: true,
      artboardId: 'ab_second',
    });
    const moved = shared.sharedLayers.find((layer) => layer.id === 'device_second');
    expect(moved).toMatchObject({
      panorama: true,
      transform: expect.objectContaining({ x: 1390 }),
    });
    expect(shared.artboards[1]?.layers.some((layer) => layer.id === 'device_second')).toBe(false);

    const back = applyDesignCommand(shared, {
      type: 'layer.shared.set',
      layerId: 'device_second',
      shared: false,
      artboardId: 'ab_second',
    });
    expect(back.artboards[1]?.layers.find((layer) => layer.id === 'device_second')).toMatchObject({
      panorama: false,
      transform: expect.objectContaining({ x: 100 }),
    });
  });

  it('replaces only one artboard capture', () => {
    const replaced = applyDesignCommand(twoBoards(), {
      type: 'artboard.capture.set',
      artboardId: 'ab_second',
      assetId: 'capture-new',
    });
    expect(replaced.artboards[0]?.layers[0]?.type).toBe('text');
    expect(
      replaced.artboards[1]?.layers.find((layer) => layer.id === 'device_second'),
    ).toMatchObject({ captureAssetId: 'capture-new' });
    expect(replaced.captureSlots.find((slot) => slot.id === 'slot_second')?.assetIds).toEqual([
      'capture-new',
    ]);
  });
});

describe('shared style updates', () => {
  it('changes a shared layer without touching an artboard-specific override', () => {
    const value = document();
    value.sharedLayers.push(
      makeShape('shared_shape', 'Shared card', {
        width: 200,
        height: 100,
        fill: { type: 'solid', color: '#111111' },
      }),
    );
    value.artboards[0]!.layers.push(
      makeShape('local_shape', 'Local card', {
        width: 200,
        height: 100,
        fill: { type: 'solid', color: '#222222' },
      }),
    );
    const updated = applyDesignCommand(value, {
      type: 'shape.fill.set',
      layerId: 'shared_shape',
      fill: { type: 'solid', color: '#FF00AA' },
    });
    expect(updated.sharedLayers[0]).toMatchObject({ fill: { color: '#FF00AA' } });
    expect(updated.artboards[0]?.layers.find((layer) => layer.id === 'local_shape')).toMatchObject({
      fill: { color: '#222222' },
    });
  });
});

describe('localization commands', () => {
  function localizedDocument(): DesignDocument {
    const value = document();
    value.artboards[0]!.layers[0] = makeText('text_headline', 'Headline', {
      stringId: 'headline',
      text: 'Original source',
      width: 900,
      fontSize: 96,
    });
    return value;
  }

  it('adds locales, stores translations and marks them stale when source changes', () => {
    let value = applyDesignCommand(localizedDocument(), {
      type: 'locale.add',
      locale: localeDefinition('de-DE'),
    });
    expect(value.localization.locales.map((locale) => locale.id)).toContain('de-DE');

    value = applyDesignCommand(value, {
      type: 'translation.set',
      id: 'str_de',
      key: 'headline',
      locale: 'de-DE',
      value: 'Deutsche Überschrift',
      status: 'reviewed',
    });
    expect(value.strings[0]).toMatchObject({
      key: 'headline',
      value: 'Deutsche Überschrift',
      status: 'reviewed',
      direction: 'ltr',
      sourceText: 'Original source',
    });

    value = applyDesignCommand(value, {
      type: 'text.set',
      layerId: 'text_headline',
      text: 'New source',
    });
    expect(value.strings[0]).toMatchObject({
      status: 'stale',
      value: 'Deutsche Überschrift',
    });
  });

  it('rejects source translations and removing the source locale', () => {
    const value = localizedDocument();
    expect(() =>
      applyDesignCommand(value, {
        type: 'translation.set',
        id: 'str_source',
        key: 'headline',
        locale: 'en-US',
        value: 'Nope',
      }),
    ).toThrow(EditorCommandError);
    expect(() => applyDesignCommand(value, { type: 'locale.remove', localeId: 'en-US' })).toThrow(
      /source locale/i,
    );
  });

  it('removes a locale with its translations and variants', () => {
    let value = applyDesignCommand(localizedDocument(), {
      type: 'locale.add',
      locale: localeDefinition('fa-IR', 'rtl'),
    });
    value = applyDesignCommand(value, {
      type: 'translation.set',
      id: 'str_fa',
      key: 'headline',
      locale: 'fa-IR',
      value: 'سرخط',
      status: 'reviewed',
    });
    value = applyDesignCommand(value, {
      type: 'variant.add',
      variant: { id: 'variant_fa', name: 'Persian', locale: 'fa-IR', layerPatches: [] },
    });
    value = applyDesignCommand(value, { type: 'locale.remove', localeId: 'fa-IR' });
    expect(value.strings).toHaveLength(0);
    expect(value.variants).toHaveLength(0);
    expect(value.localization.locales.map((locale) => locale.id)).not.toContain('fa-IR');
  });

  it('binds string IDs and toggles per-layer mirroring', () => {
    let value = applyDesignCommand(document(), {
      type: 'text.style.set',
      layerId: 'text_headline',
      patch: { stringId: 'headline' },
    });
    expect(value.artboards[0]?.layers[0]).toMatchObject({ stringId: 'headline' });
    value = applyDesignCommand(value, {
      type: 'layer.mirror.set',
      layerId: 'text_headline',
      mirror: false,
    });
    expect(value.artboards[0]?.layers[0]).toMatchObject({ mirror: false });
    value = applyDesignCommand(value, {
      type: 'layer.mirror.set',
      layerId: 'text_headline',
    });
    expect(value.artboards[0]?.layers[0]).not.toHaveProperty('mirror');
  });

  it('applies v2 background paint and provenance commands', () => {
    const source = document();
    const artboardId = source.artboards[0]!.id;
    let value = applyDesignCommand(source, {
      type: 'artboard.background.paint.set',
      artboardId,
      paint: {
        type: 'mesh-gradient',
        background: '#0B1020',
        points: [{ x: 0.5, y: 0.5, color: '#6366F1', radius: 0.6 }],
      },
      provenance: { source: 'ai', provider: 'appora-local', license: 'original-generated' },
    });
    expect(value.artboards[0]?.background.type).toBe('mesh-gradient');
    expect(value.artboards[0]?.backgroundProvenance).toMatchObject({ source: 'ai' });

    value = applyDesignCommand(value, {
      type: 'artboard.background.paint.set',
      artboardId,
      paint: { type: 'solid', color: '#FFFFFF' },
    });
    expect(value.artboards[0]?.background).toEqual({ type: 'solid', color: '#FFFFFF' });
    expect(value.artboards[0]?.backgroundProvenance).toBeUndefined();
  });

  it('labels localization commands and merges translation edits', () => {
    expect(
      commandLabel({
        type: 'translation.set',
        id: 'str',
        key: 'headline',
        locale: 'de-DE',
        value: 'x',
      }),
    ).toBe('Edit translation');
    expect(
      commandMergeKey({
        type: 'translation.set',
        id: 'str',
        key: 'headline',
        locale: 'de-DE',
        value: 'x',
      }),
    ).toBe('translation:headline:de-DE');
  });
});
