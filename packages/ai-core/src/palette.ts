import type { DesignSuggestion, PaletteColor } from './schemas';

export type Rgb = { r: number; g: number; b: number };

export function parseHex(hex: string): Rgb {
  const value = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(value))
    throw new Error(`Expected a six-digit hex colour, got "${hex}".`);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

export function toHex({ r, g, b }: Rgb): string {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

export function relativeLuminance(color: string | Rgb): number {
  const rgb = typeof color === 'string' ? parseHex(color) : color;
  const convert = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * convert(rgb.r) + 0.7152 * convert(rgb.g) + 0.0722 * convert(rgb.b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export function mix(a: string, b: string, amount: number): string {
  const left = parseHex(a);
  const right = parseHex(b);
  const t = Math.max(0, Math.min(1, amount));
  return toHex({
    r: left.r + (right.r - left.r) * t,
    g: left.g + (right.g - left.g) * t,
    b: left.b + (right.b - left.b) * t,
  });
}

export function saturation(color: string): number {
  const { r, g, b } = parseHex(color);
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const lightness = (max + min) / 2;
  return lightness > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

export function readableTextColor(background: string): string {
  return contrastRatio('#FFFFFF', background) >= contrastRatio('#0B1020', background)
    ? '#FFFFFF'
    : '#0B1020';
}

export type DerivedPalette = {
  background: string;
  surface: string;
  accent: string;
  accent2: string;
  text: string;
};

export function derivePalette(colors: readonly PaletteColor[]): DerivedPalette {
  const weighted = [...colors].sort((a, b) => b.weight - a.weight);
  const ranked = weighted.map((entry) => entry.hex);
  const base = ranked[0] ?? '#0B1020';
  const dark = relativeLuminance(base) < 0.28;
  const background = dark ? mix(base, '#050816', 0.35) : mix(base, '#FFFFFF', 0.55);
  const surface = dark ? mix(background, '#FFFFFF', 0.1) : mix(background, '#FFFFFF', 0.7);
  const vibrant = [...ranked].sort((a, b) => saturation(b) - saturation(a));
  const accent = vibrant[0] ?? '#6366F1';
  const accent2 =
    vibrant.find((color) => contrastRatio(color, accent) > 1.4 && color !== accent) ??
    mix(accent, dark ? '#22D3EE' : '#F97316', 0.45);
  return {
    background,
    surface,
    accent,
    accent2,
    text: readableTextColor(background),
  };
}

export function templateCategoriesFor(palette: DerivedPalette): string[] {
  const luminance = relativeLuminance(palette.background);
  const accentSaturation = saturation(palette.accent);
  const categories = new Set<string>();
  if (luminance < 0.2) categories.add('finance');
  if (accentSaturation > 0.55) {
    categories.add('creator');
    categories.add('social');
  } else {
    categories.add('productivity');
  }
  if (luminance > 0.45) categories.add('lifestyle');
  if (accentSaturation > 0.35 && luminance > 0.25) categories.add('travel');
  categories.add('utilities');
  return [...categories].slice(0, 6);
}

export type PaletteReviewInput = {
  palette: DerivedPalette;
  category?: string;
  artboard?: { width: number; height: number };
  layers?: readonly {
    id: string;
    name: string;
    type: string;
    visible: boolean;
    transform: { x: number; y: number };
    width?: number;
    height?: number;
    color?: string;
    text?: string;
  }[];
};

/** Deterministic local design review. It never claims pixel-perfect OCR. */
export function reviewDesign(input: PaletteReviewInput): DesignSuggestion[] {
  const suggestions: DesignSuggestion[] = [];
  const pairs: [string, string, string][] = [
    ['Body text', input.palette.text, input.palette.background],
    ['Surface text', input.palette.text, input.palette.surface],
    ['Accent on background', input.palette.accent, input.palette.background],
  ];
  for (const [label, foreground, background] of pairs) {
    const ratio = contrastRatio(foreground, background);
    if (ratio < 4.5) {
      suggestions.push({
        code: 'low-contrast',
        severity: ratio < 3 ? 'warning' : 'info',
        message: `${label} contrast is ${ratio.toFixed(2)}:1. Aim for 4.5:1 for normal text; use the nearest palette step or a colour overlay.`,
      });
    }
  }

  const artboard = input.artboard;
  if (artboard) {
    for (const layer of input.layers ?? []) {
      if (!layer.visible || layer.width === undefined || layer.height === undefined) continue;
      const x = layer.transform.x;
      const y = layer.transform.y;
      if (
        x < -1 ||
        y < -1 ||
        x + layer.width > artboard.width + 1 ||
        y + layer.height > artboard.height + 1
      ) {
        suggestions.push({
          code: 'out-of-bounds',
          severity: 'info',
          message: `"${layer.name}" extends beyond the ${artboard.width}×${artboard.height} artboard. Store cropping is deterministic but the composition may feel unbalanced.`,
          layerId: layer.id,
        });
      }
      if (layer.type === 'text' && layer.text) {
        const estimatedChars = Math.max(1, Math.round(layer.width / 9));
        if (layer.text.length > estimatedChars * 3) {
          suggestions.push({
            code: 'text-overflow-risk',
            severity: 'info',
            message: `"${layer.name}" may wrap beyond its box at the current font size. Enable shrink-to-fit or shorten the copy.`,
            layerId: layer.id,
          });
        }
      }
    }
  }
  const visibleLayers = (input.layers ?? []).filter((layer) => layer.visible);
  const horizontallyClose = visibleLayers.some((left) =>
    visibleLayers.some(
      (right) =>
        left.id !== right.id &&
        left.transform.y === right.transform.y &&
        Math.abs(left.transform.x - right.transform.x) > 0 &&
        Math.abs(left.transform.x - right.transform.x) <= 4,
    ),
  );
  if (horizontallyClose && !suggestions.some((entry) => entry.code === 'tight-spacing')) {
    suggestions.push({
      code: 'tight-spacing',
      severity: 'info',
      message:
        'Two layers are almost aligned on the same row. Align or distribute them deliberately so the layout reads as intentional.',
    });
  }
  const textLayers = (input.layers ?? []).filter((layer) => layer.visible && layer.type === 'text');
  if (textLayers.length > 4) {
    suggestions.push({
      code: 'tight-spacing',
      severity: 'info',
      message: `${textLayers.length} visible text layers compete for attention. Keep one headline and one supporting line per screenshot.`,
    });
  }
  if (suggestions.length === 0) {
    suggestions.push({
      code: 'palette-mismatch',
      severity: 'info',
      message:
        'No deterministic contrast or bounds problems were found. Visual review is still required.',
    });
  }
  return suggestions.slice(0, 20);
}
