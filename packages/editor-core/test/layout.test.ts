import { describe, expect, it } from 'vitest';
import {
  SCHEMA_VERSION,
  createEmptyDocument,
  makeShape,
  makeText,
  type DesignDocument,
  type GroupLayer,
} from '@appora/design-document';
import {
  estimateTextBlockHeight,
  resolveArtboardLayout,
  resolveResponsiveLayer,
  resolveVariantDocument,
} from '../src/layout';
import { createDeviceVariant, withVariantPatch, withoutVariantPatch } from '../src/variants';

function baseDocument(): DesignDocument {
  const document = createEmptyDocument('Layout test');
  document.artboards[0]!.width = 1000;
  document.artboards[0]!.height = 1000;
  return document;
}

describe('responsive layout engine', () => {
  it('keeps left/top anchors and distances for right/bottom anchors', () => {
    const left = makeShape('shape_left', 'Left', {
      width: 200,
      height: 100,
      transform: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
      layout: { horizontal: 'left', vertical: 'top' },
    });
    const right = makeShape('shape_right', 'Right', {
      width: 200,
      height: 100,
      transform: { x: 600, y: 700, rotation: 0, scaleX: 1, scaleY: 1 },
      layout: { horizontal: 'right', vertical: 'bottom' },
    });

    const resolvedLeft = resolveResponsiveLayer(
      left,
      { width: 1000, height: 1000 },
      {
        width: 500,
        height: 800,
      },
    );
    const resolvedRight = resolveResponsiveLayer(
      right,
      { width: 1000, height: 1000 },
      {
        width: 500,
        height: 800,
      },
    );

    expect(resolvedLeft.transform).toMatchObject({ x: 100, y: 100 });
    expect(resolvedLeft.width).toBe(200);
    expect(resolvedRight.transform).toMatchObject({ x: 100, y: 500 });
    expect(resolvedRight.transform.x + resolvedRight.width).toBe(300);
  });

  it('centers and stretches without distorting fixed artwork', () => {
    const centered = makeShape('shape_center', 'Center', {
      width: 200,
      height: 100,
      transform: { x: 400, y: 450, rotation: 0, scaleX: 1, scaleY: 1 },
      layout: { horizontal: 'center', vertical: 'center' },
    });
    const stretched = makeShape('shape_stretch', 'Stretch', {
      width: 600,
      height: 100,
      transform: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
      layout: { horizontal: 'stretch', vertical: 'top' },
    });

    const centeredResult = resolveResponsiveLayer(
      centered,
      { width: 1000, height: 1000 },
      { width: 600, height: 1200 },
    );
    const stretchedResult = resolveResponsiveLayer(
      stretched,
      { width: 1000, height: 1000 },
      { width: 600, height: 1200 },
    );

    expect(centeredResult.transform.x).toBe(200);
    expect(centeredResult.transform.y).toBe(550);
    expect(stretchedResult.width).toBe(200);
    expect(stretchedResult.transform.x).toBe(100);
  });

  it('supports relative sizes and clamps them to min/max bounds', () => {
    const relative = makeShape('shape_relative', 'Relative', {
      width: 500,
      height: 250,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      layout: {
        width: 'relative',
        height: 'relative',
        minWidth: 300,
        maxWidth: 450,
        maxHeight: 100,
      },
    });
    const result = resolveResponsiveLayer(
      relative,
      { width: 1000, height: 1000 },
      {
        width: 500,
        height: 400,
      },
    );
    expect(result.type).toBe('shape');
    if (result.type !== 'shape') return;
    expect(result.width).toBe(300);
    expect(result.height).toBe(100);
  });

  it('shrinks text to fit and reports text that cannot fit', () => {
    const text = makeText('text_fit', 'Fit', {
      text: 'A headline that needs several lines when the box becomes narrow',
      width: 500,
      height: 120,
      fontSize: 100,
      lineHeight: 1.1,
      autoFit: 'shrink',
      minFontSize: 20,
      layout: { horizontal: 'left' },
    });
    const warnings: Parameters<typeof resolveResponsiveLayer>[3] = [];
    const result = resolveResponsiveLayer(
      text,
      { width: 1000, height: 1000 },
      {
        width: 400,
        height: 1000,
      },
      warnings,
    );
    expect(result.type).toBe('text');
    if (result.type !== 'text') return;
    expect(result.fontSize).toBeLessThan(100);
    expect(result.fontSize).toBeGreaterThanOrEqual(20);
    expect(estimateTextBlockHeight(result, result.fontSize, result.width)).toBeLessThanOrEqual(
      result.height ?? Infinity,
    );
    expect(warnings).toHaveLength(0);
  });

  it('reports a warning when even the minimum font size does not fit', () => {
    const text = makeText('text_tight', 'Tight', {
      text: 'An extremely long paragraph that cannot possibly fit into a tiny box',
      width: 300,
      height: 10,
      fontSize: 80,
      autoFit: 'shrink',
      minFontSize: 40,
    });
    const warnings: Parameters<typeof resolveResponsiveLayer>[3] = [];
    resolveResponsiveLayer(
      text,
      { width: 1000, height: 1000 },
      { width: 300, height: 10 },
      warnings,
    );
    expect(warnings[0]?.code).toBe('TEXT_DOES_NOT_FIT');
  });

  it('resolves group children inside the group coordinate space', () => {
    const group: GroupLayer = {
      id: 'group_test',
      name: 'Group',
      type: 'group',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
      width: 400,
      height: 200,
      clip: false,
      layout: { width: 'relative', height: 'relative' },
      children: [
        makeShape('shape_child', 'Child', {
          width: 400,
          height: 200,
          transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
          layout: { width: 'relative', height: 'relative' },
        }),
      ],
    };
    const result = resolveResponsiveLayer(
      group,
      { width: 1000, height: 1000 },
      {
        width: 600,
        height: 400,
      },
    );
    expect(result.type).toBe('group');
    if (result.type !== 'group') return;
    expect(result.width).toBe(240);
    expect(result.height).toBe(80);
    expect(result.children[0]?.width).toBe(240);
    const child = result.children[0];
    expect(child?.type === 'shape' ? child.height : undefined).toBe(80);
  });

  it('adapts an artboard and keeps ids stable', () => {
    const document = baseDocument();
    document.artboards[0]!.layers.push(
      makeShape('shape_keep', 'Keep', {
        width: 100,
        height: 100,
        transform: { x: 10, y: 10, rotation: 0, scaleX: 1, scaleY: 1 },
      }),
    );
    const result = resolveArtboardLayout(document.artboards[0]!, { width: 500, height: 800 });
    expect(result.artboard.width).toBe(500);
    expect(result.artboard.height).toBe(800);
    expect(result.artboard.layers[0]?.id).toBe('shape_keep');
  });

  it('resolves variants through layout plus explicit patches', () => {
    const document = baseDocument();
    document.artboards[0]!.layers.push(
      makeText('text_master', 'Master headline', {
        text: 'Master',
        width: 800,
        height: 200,
        fontSize: 80,
        layout: { horizontal: 'stretch', vertical: 'top' },
      }),
    );
    const variant = createDeviceVariant({
      name: 'Tablet',
      presetId: 'ipad-129',
      targetWidth: 2048,
      targetHeight: 2732,
    });

    const inherited = resolveVariantDocument(document, variant, {
      target: { width: 2048, height: 2732 },
    });
    const inheritedText = inherited.document.artboards[0]!.layers[0]!;
    expect(inheritedText.type).toBe('text');
    if (inheritedText.type !== 'text') return;
    expect(inheritedText.width).toBe(1848);
    expect(inheritedText.fontSize).toBe(80);

    const overriddenVariant = withVariantPatch(variant, 'text_master', { fontSize: 120 });
    const overridden = resolveVariantDocument(document, overriddenVariant, {
      target: { width: 2048, height: 2732 },
    });
    const overriddenText = overridden.document.artboards[0]!.layers[0]!;
    expect(overriddenText.type).toBe('text');
    if (overriddenText.type !== 'text') return;
    expect(overriddenText.fontSize).toBe(120);

    // A master edit is inherited when no override exists...
    document.artboards[0]!.layers[0] = {
      ...document.artboards[0]!.layers[0]!,
      fontSize: 96,
    } as (typeof document.artboards)[0]['layers'][number];
    const inheritedAfterEdit = resolveVariantDocument(document, variant, {
      target: { width: 2048, height: 2732 },
    });
    const edited = inheritedAfterEdit.document.artboards[0]!.layers[0]!;
    expect(edited.type === 'text' ? edited.fontSize : undefined).toBe(96);

    // ...but the explicit override survives the same master edit.
    const overrideAfterEdit = resolveVariantDocument(document, overriddenVariant, {
      target: { width: 2048, height: 2732 },
    });
    const kept = overrideAfterEdit.document.artboards[0]!.layers[0]!;
    expect(kept.type === 'text' ? kept.fontSize : undefined).toBe(120);

    // Resetting restores the inherited value.
    const reset = withoutVariantPatch(overriddenVariant, 'text_master');
    const resetDocument = resolveVariantDocument(document, reset, {
      target: { width: 2048, height: 2732 },
    });
    const restored = resetDocument.document.artboards[0]!.layers[0]!;
    expect(restored.type === 'text' ? restored.fontSize : undefined).toBe(96);
  });
});
