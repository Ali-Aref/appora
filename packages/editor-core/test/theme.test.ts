import { describe, expect, it } from 'vitest';
import {
  createEmptyDocument,
  makeShape,
  makeText,
  solid,
  type BrandTokens,
} from '@appora/design-document';
import { applyDesignCommand } from '../src/commands';

const tokens: BrandTokens = {
  colors: {
    background: '#0B1020',
    surface: '#111827',
    text: '#F8FAFC',
    muted: '#94A3B8',
    accent: '#6366F1',
    accent2: '#22D3EE',
  },
  typography: {
    display: { family: 'Inter', weight: 700, size: 96, lineHeight: 1.1 },
    body: { family: 'Inter', weight: 400, size: 36, lineHeight: 1.4 },
  },
  radius: { card: 24, pill: 999 },
  gradients: {},
  styles: {},
};

function documentWithBindings() {
  const document = createEmptyDocument('Theme');
  document.artboards[0]!.backgroundToken = 'background';
  document.artboards[0]!.layers = [
    makeShape('shape_card', 'Card', {
      width: 100,
      height: 100,
      fill: solid('#000000'),
      bindings: { fill: 'accent', radius: 'card' },
    }),
    makeText('text_headline', 'Headline', {
      text: 'Hello',
      width: 500,
      color: '#000000',
      fontSize: 40,
      fontWeight: 400,
      bindings: { color: 'text', typography: 'display' },
    }),
  ];
  return document;
}

describe('theme.apply', () => {
  it('applies tokens and keeps local overrides', () => {
    const document = documentWithBindings();
    const applied = applyDesignCommand(document, { type: 'theme.apply', tokens });
    expect(applied.tokens.colors.accent).toBe('#6366F1');
    const card = applied.artboards[0]!.layers[0]!;
    expect(card.type).toBe('shape');
    if (card.type === 'shape') {
      expect(card.fill).toEqual(solid('#6366F1'));
      expect(card.radius).toBe(24);
    }
    const headline = applied.artboards[0]!.layers[1]!;
    expect(headline.type).toBe('text');
    if (headline.type === 'text') {
      expect(headline.color).toBe('#F8FAFC');
      expect(headline.fontSize).toBe(96);
    }
    expect(applied.artboards[0]!.background).toEqual(solid('#0B1020'));
  });

  it('drops a binding when its property is edited manually', () => {
    const document = documentWithBindings();
    const edited = applyDesignCommand(document, {
      type: 'text.style.set',
      layerId: 'text_headline',
      patch: { color: '#FF0000' },
    });
    const headline = edited.artboards[0]!.layers[1]!;
    expect(headline.type).toBe('text');
    if (headline.type === 'text') {
      expect(headline.color).toBe('#FF0000');
      expect(headline.bindings).toEqual({ typography: 'display' });
    }

    const shapeEdited = applyDesignCommand(document, {
      type: 'shape.fill.set',
      layerId: 'shape_card',
      fill: solid('#00FF00'),
    });
    const card = shapeEdited.artboards[0]!.layers[0]!;
    expect(card.type).toBe('shape');
    if (card.type === 'shape') {
      expect(card.bindings).toEqual({ radius: 'card' });
    }
  });

  it('does not overwrite a locally overridden property on the next theme apply', () => {
    const document = documentWithBindings();
    const edited = applyDesignCommand(document, {
      type: 'text.style.set',
      layerId: 'text_headline',
      patch: { color: '#FF0000' },
    });
    const applied = applyDesignCommand(edited, { type: 'theme.apply', tokens });
    const headline = applied.artboards[0]!.layers[1]!;
    expect(headline.type).toBe('text');
    if (headline.type === 'text') {
      expect(headline.color).toBe('#FF0000');
      expect(headline.fontSize).toBe(96);
      expect(headline.fontWeight).toBe(700);
    }
  });
});
