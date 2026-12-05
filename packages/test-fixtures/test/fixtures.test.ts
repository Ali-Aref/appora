import { describe, expect, it } from 'vitest';
import { parseDesignDocument, walkLayers } from '@appora/design-document';
import {
  fixtureAssetById,
  fixtures,
  getFixture,
  goldenFixtureIds,
  type FixtureDefinition,
} from '../src';

const expectedDimensions: Record<string, [number, number][]> = {
  phone: [[1290, 2796]],
  tablet: [[2048, 2732]],
  panorama: [
    [1290, 2796],
    [1290, 2796],
  ],
  rtl: [[1290, 2796]],
  'feature-matrix': [[1600, 2000]],
  responsive: [[1290, 2796]],
  benchmark: [[4096, 4096]],
};

function layerIds(fixture: FixtureDefinition): string[] {
  const ids: string[] = [];
  for (const layer of fixture.document.sharedLayers) {
    ids.push(layer.id);
    if (layer.type === 'group') {
      walkLayers(layer.children, (child) => ids.push(child.id));
    }
  }
  for (const artboard of fixture.document.artboards) {
    walkLayers(artboard.layers, (layer) => ids.push(layer.id));
  }
  return ids;
}

describe('fixture documents', () => {
  it('all parse and match their declared output dimensions', () => {
    for (const fixture of fixtures) {
      expect(() => parseDesignDocument(fixture.document)).not.toThrow();
      const dimensions = expectedDimensions[fixture.id];
      expect(dimensions, `Missing expectation for ${fixture.id}`).toBeDefined();
      expect(fixture.document.artboards.map((board) => [board.width, board.height])).toEqual(
        dimensions,
      );
    }
  });

  it('only reference known synthetic assets', () => {
    for (const fixture of fixtures) {
      for (const assetId of fixture.assetIds) {
        expect(fixtureAssetById.has(assetId), `${fixture.id} -> ${assetId}`).toBe(true);
      }
    }
  });

  it('has stable, unique layer IDs within each document', () => {
    for (const fixture of fixtures) {
      const ids = layerIds(fixture);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('declares panorama slices and shared panoramic layers together', () => {
    const panorama = getFixture('panorama');
    expect(panorama.document.artboards.every((board) => board.panorama?.sliceWidth === 1290)).toBe(
      true,
    );
    expect(panorama.document.sharedLayers.some((layer) => layer.panorama)).toBe(true);
    expect(panorama.document.artboards.map((board) => board.panorama?.sliceIndex)).toEqual([0, 1]);
  });

  it('uses Noto Sans Arabic in the RTL fixture', () => {
    const rtl = getFixture('rtl');
    const fonts = new Set<string>();
    for (const layer of rtl.document.artboards[0]!.layers) {
      if (layer.type === 'text') fonts.add(layer.fontFamily);
    }
    expect(fonts.has('Noto Sans Arabic')).toBe(true);
    expect(fonts.has('Inter')).toBe(true);
  });

  it('keeps the golden suite deterministic and smaller than the benchmark fixture', () => {
    expect(goldenFixtureIds).toEqual(['phone', 'tablet', 'panorama', 'rtl', 'feature-matrix']);
    expect(goldenFixtureIds).not.toContain('benchmark');
  });
});
