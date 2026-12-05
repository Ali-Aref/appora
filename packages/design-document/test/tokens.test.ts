import { describe, expect, it } from 'vitest';
import { createEmptyDocument, makeShape, makeText, solid } from '../src/helpers';
import { applyBrandTokens, summarizeTokenBindings } from '../src/tokens';
import type { BrandTokens } from '../src/schema';

const tokens: BrandTokens = {
  colors: {
    background: '#001122',
    surface: '#112233',
    text: '#FFFFFF',
    muted: '#AABBCC',
    accent: '#FF5500',
    accent2: '#00CCFF',
  },
  typography: {
    display: { family: 'Inter', weight: 800, size: 120, lineHeight: 1 },
    body: { family: 'Inter', weight: 400, size: 36, lineHeight: 1.4 },
  },
  radius: { card: 48, pill: 999 },
  gradients: {},
  styles: {},
};

function documentWithBindings() {
  const document = createEmptyDocument('Bound');
  document.artboards[0]!.backgroundToken = 'background';
  document.artboards[0]!.layers = [
    makeShape('shape_card', 'Card', {
      width: 100,
      height: 100,
      fill: solid('#000000'),
      radius: 0,
      bindings: { fill: 'accent', radius: 'card' },
    }),
    makeText('text_headline', 'Headline', {
      text: 'Hello',
      width: 600,
      color: '#000000',
      fontSize: 20,
      fontWeight: 400,
      bindings: { color: 'text', typography: 'display' },
    }),
    makeText('text_override', 'Local override', {
      text: 'Untouched',
      width: 600,
      color: '#123456',
      fontSize: 20,
      fontWeight: 400,
    }),
  ];
  return document;
}

describe('brand token application', () => {
  it('updates only bound properties', () => {
    const document = documentWithBindings();
    const result = applyBrandTokens(document, tokens);
    const [card, headline, override] = result.document.artboards[0]!.layers;
    expect(card?.type).toBe('shape');
    if (card?.type === 'shape') {
      expect(card.fill).toEqual(solid('#FF5500'));
      expect(card.radius).toBe(48);
    }
    expect(headline?.type).toBe('text');
    if (headline?.type === 'text') {
      expect(headline.color).toBe('#FFFFFF');
      expect(headline.fontFamily).toBe('Inter');
      expect(headline.fontWeight).toBe(800);
      expect(headline.fontSize).toBe(120);
    }
    expect(override?.type).toBe('text');
    if (override?.type === 'text') {
      expect(override.color).toBe('#123456');
      expect(override.fontSize).toBe(20);
    }
    expect(result.document.artboards[0]!.background).toEqual(solid('#001122'));
    expect(result.layersChanged).toBe(2);
    expect(result.artboardsChanged).toBe(1);
    expect(result.missingTokens).toEqual([]);
  });

  it('does not mutate the input document', () => {
    const document = documentWithBindings();
    const before = JSON.stringify(document);
    applyBrandTokens(document, tokens);
    expect(JSON.stringify(document)).toBe(before);
  });

  it('reports bindings that reference missing tokens', () => {
    const document = documentWithBindings();
    const partial: BrandTokens = {
      ...tokens,
      colors: { ...tokens.colors, accent: undefined as never },
    };
    const result = applyBrandTokens(document, partial);
    expect(result.missingTokens).toContain('fill:accent');
  });

  it('summarizes bindings for a confirmation preview', () => {
    expect(summarizeTokenBindings(documentWithBindings())).toEqual({
      layers: 2,
      artboards: 1,
      properties: 4,
    });
  });
});
