import type { DesignDocument, Layer } from '@appora/design-document';
import { detectScript } from './text';

export type RenderFont = {
  family: string;
  weight: string;
  file: string;
  scripts: string[];
  source: string;
};

/**
 * Pinned font faces used by both rendering paths. Files are copied from
 * @fontsource packages by scripts/setup-fonts.mjs and served from /fonts.
 * Both browser and worker load these exact files so font fallback cannot make
 * an export diverge from the editor preview.
 */
export const RENDER_FONTS: readonly RenderFont[] = [
  {
    family: 'Inter',
    weight: '100 900',
    file: 'inter-latin-wght-normal.woff2',
    scripts: ['latin', 'latin-ext'],
    source: '@fontsource-variable/inter',
  },
  {
    family: 'Noto Sans Arabic',
    weight: '400',
    file: 'noto-sans-arabic-400.woff2',
    scripts: ['arabic', 'persian', 'pashto'],
    source: '@fontsource/noto-sans-arabic',
  },
  {
    family: 'Noto Sans Arabic',
    weight: '600',
    file: 'noto-sans-arabic-600.woff2',
    scripts: ['arabic', 'persian', 'pashto'],
    source: '@fontsource/noto-sans-arabic',
  },
  {
    family: 'Noto Sans Arabic',
    weight: '700',
    file: 'noto-sans-arabic-700.woff2',
    scripts: ['arabic', 'persian', 'pashto'],
    source: '@fontsource/noto-sans-arabic',
  },
];

export class FontLoadError extends Error {
  readonly families: string[];

  constructor(families: string[]) {
    super(
      `Required font families were not loaded before rendering: ${families.join(', ')}. ` +
        'Refusing to render with a silent fallback.',
    );
    this.name = 'FontLoadError';
    this.families = families;
  }
}

export function fontFaceCss(baseUrl = '/fonts'): string {
  return RENDER_FONTS.map(
    (font) => `@font-face {
  font-family: "${font.family}";
  font-style: normal;
  font-weight: ${font.weight};
  font-display: block;
  src: url("${baseUrl}/${font.file}") format("woff2");
}`,
  ).join('\n\n');
}

export function fontString(family: string, weight: number, size: number): string {
  return `normal ${weight} ${size}px "${family}"`;
}

export function collectDocumentFonts(
  document: DesignDocument,
): { family: string; weight: number }[] {
  const fonts = new Map<string, { family: string; weight: number }>();
  const add = (layer: Layer) => {
    if (layer.type === 'text') {
      fonts.set(`${layer.fontFamily}:${layer.fontWeight}`, {
        family: layer.fontFamily,
        weight: layer.fontWeight,
      });
      const script = detectScript(layer.text);
      if (script === 'arabic' || script === 'mixed') {
        // The renderer appends the pinned Arabic face to the canvas font stack.
        fonts.set('Noto Sans Arabic:400', { family: 'Noto Sans Arabic', weight: 400 });
      }
    }
    if (layer.type === 'group') layer.children.forEach(add);
  };
  document.sharedLayers.forEach(add);
  document.artboards.forEach((artboard) => artboard.layers.forEach(add));
  return [...fonts.values()].sort((a, b) =>
    a.family === b.family ? a.weight - b.weight : a.family.localeCompare(b.family),
  );
}

/**
 * Loads every font face required by the document and verifies that a loaded
 * FontFace for each family exists. `FontFaceSet.check` alone is insufficient
 * because browsers report true for unknown families.
 */
export async function ensureDocumentFonts(
  document: DesignDocument,
  fontsApi: FontFaceSet | undefined = typeof globalThis.document !== 'undefined'
    ? globalThis.document.fonts
    : undefined,
): Promise<{ family: string; weight: number }[]> {
  const required = collectDocumentFonts(document);
  if (!fontsApi) {
    throw new FontLoadError([...new Set(required.map((font) => font.family))]);
  }

  await Promise.all(
    required.map(async (font) => {
      try {
        await fontsApi.load(`${font.weight} 16px "${font.family}"`);
      } catch {
        // Reported below with the full missing-family list.
      }
    }),
  );
  await fontsApi.ready;

  const loadedFamilies = new Set<string>();
  fontsApi.forEach((face) => {
    if (face.status === 'loaded') {
      loadedFamilies.add(face.family.replace(/^["']|["']$/g, ''));
    }
  });

  const missing = [...new Set(required.map((font) => font.family))].filter(
    (family) => !loadedFamilies.has(family),
  );
  if (missing.length > 0) {
    throw new FontLoadError(missing);
  }
  return required;
}
