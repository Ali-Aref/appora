import { describe, expect, it } from 'vitest';
import {
  SCHEMA_VERSION,
  createLocalizationConfig,
  makeShape,
  makeText,
  type DesignDocument,
} from '@appora/design-document';
import {
  alignOffsets,
  buildSnapTargets,
  distributeOffsets,
  hitTest,
  layerWorldBounds,
  layersInMarquee,
  selectionWorldBounds,
  snapRect,
} from './bounds';

function document(): DesignDocument {
  const group = {
    id: 'group',
    name: 'Group',
    type: 'group' as const,
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 200, y: 300, rotation: 0, scaleX: 1, scaleY: 1 },
    width: 400,
    height: 300,
    clip: false,
    children: [
      makeText('child', 'Child', {
        text: 'Child',
        width: 300,
        transform: { x: 20, y: 30, rotation: 0, scaleX: 1, scaleY: 1 },
      }),
    ],
  };
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'doc',
    revision: 1,
    name: 'Bounds',
    artboards: [
      {
        id: 'ab',
        name: 'Artboard',
        width: 1000,
        height: 1000,
        background: { type: 'solid', color: '#000000' },
        guides: [{ id: 'guide', axis: 'x', position: 500 }],
        layers: [
          makeShape('a', 'A', {
            width: 200,
            height: 100,
            transform: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          makeShape('b', 'B', {
            width: 200,
            height: 100,
            transform: { x: 600, y: 500, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          makeShape('c', 'C', {
            width: 200,
            height: 100,
            transform: { x: 300, y: 800, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          group,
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

describe('studio bounds', () => {
  it('resolves nested world bounds and unions a selection', () => {
    const doc = document();
    expect(layerWorldBounds(doc, doc.artboards[0], 'child')).toMatchObject({
      x: 220,
      y: 330,
      width: 300,
    });
    expect(selectionWorldBounds(doc, doc.artboards[0], ['a', 'b'])).toMatchObject({
      x: 100,
      y: 100,
      width: 700,
      height: 500,
    });
  });

  it('hit-tests the topmost nested layer and ignores hidden layers', () => {
    const doc = document();
    const artboard = doc.artboards[0]!;
    expect(hitTest(doc, artboard, 120, 120)?.id).toBe('a');
    expect(hitTest(doc, artboard, 250, 350)?.id).toBe('child');
    artboard.layers[3]!.visible = false;
    expect(hitTest(doc, artboard, 250, 350)?.id).not.toBe('child');
  });

  it('selects top-level layers intersecting a marquee', () => {
    const doc = document();
    expect(
      layersInMarquee(doc, doc.artboards[0], { x: 50, y: 50, width: 400, height: 400 }),
    ).toEqual(['a', 'group']);
  });

  it('snaps a moving rectangle to artboard and layer guides', () => {
    const doc = document();
    const targets = buildSnapTargets(doc, doc.artboards[0], ['a']);
    const result = snapRect(
      { x: 100, y: 100, width: 200, height: 100 },
      { dx: 192, dy: 3 },
      targets,
      8,
    );
    expect(result.dx).toBe(200);
    expect(result.guides.some((guide) => guide.axis === 'x' && guide.position === 500)).toBe(true);
  });

  it('computes alignment and distribution offsets', () => {
    const doc = document();
    const artboard = doc.artboards[0];
    const left = alignOffsets(doc, artboard, ['a', 'b', 'c'], 'left', {
      x: 0,
      y: 0,
      width: 1000,
      height: 1000,
    });
    expect(left.map((entry) => entry.dx)).toEqual([-100, -600, -300]);

    const distributed = distributeOffsets(doc, artboard, ['a', 'b', 'c'], 'vertical');
    expect(distributed.length).toBe(3);
    // A starts at 100, c ends at 900. Equal gaps means B moves to 450.
    expect(distributed.find((entry) => entry.layerId === 'b')?.dy).toBe(-50);
  });
});

describe('panorama bounds', () => {
  it('expresses shared panorama layers in the current slice coordinate space', () => {
    const doc = document();
    doc.artboards[0]!.panorama = { sliceIndex: 1, sliceWidth: 1000 };
    doc.sharedLayers.push(
      makeShape('panorama_band', 'Panorama band', {
        width: 2000,
        height: 200,
        panorama: true,
        transform: { x: 0, y: 600, rotation: 0, scaleX: 1, scaleY: 1 },
      }),
    );
    expect(layerWorldBounds(doc, doc.artboards[0], 'panorama_band')).toMatchObject({
      x: -1000,
      y: 600,
    });
    expect(hitTest(doc, doc.artboards[0], 100, 650)?.id).toBe('panorama_band');
  });
});
