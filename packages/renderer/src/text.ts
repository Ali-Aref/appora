export type MeasureText = (text: string) => number;

export type WrapResult = {
  lines: string[];
  /** True when content exceeded maxLines or the explicit line list. */
  truncated: boolean;
};

const RTL_CHARACTER =
  /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_SCRIPT =
  /[\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const HEBREW_SCRIPT = /[\u0590-\u05FF]/;
const CJK_SCRIPT = /[\u2E80-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/;

export type TextScript = 'latin' | 'arabic' | 'hebrew' | 'cjk' | 'mixed';

export function detectDirection(text: string): 'ltr' | 'rtl' {
  return RTL_CHARACTER.test(text) ? 'rtl' : 'ltr';
}

export function detectScript(text: string): TextScript {
  const scripts = new Set<TextScript>();
  if (ARABIC_SCRIPT.test(text)) scripts.add('arabic');
  if (HEBREW_SCRIPT.test(text)) scripts.add('hebrew');
  if (CJK_SCRIPT.test(text)) scripts.add('cjk');
  if (/[A-Za-z\u00C0-\u024F]/.test(text)) scripts.add('latin');
  if (scripts.size === 0) return 'latin';
  if (scripts.size > 1) return 'mixed';
  return [...scripts][0]!;
}

/**
 * Family list used by the canvas. Keeping the authored family first preserves
 * the intended design for Latin glyphs; the pinned Arabic face takes over every
 * Arabic-script code point instead of a system fallback.
 */
export function fontStackForText(family: string, text: string): string {
  const clean = family.replaceAll('"', '');
  const script = detectScript(text);
  if (script === 'arabic' || script === 'mixed') {
    return `"${clean}", "Noto Sans Arabic", sans-serif`;
  }
  return `"${clean}", sans-serif`;
}

/**
 * Script-aware average glyph width used by deterministic layout estimates.
 * Real rendering still uses canvas measurement; this only decides shrink-to-fit
 * feasibility and whether a translation will overflow.
 */
export function estimateCharacterWidth(text: string, fontSize: number): number {
  const script = detectScript(text);
  if (script === 'cjk') return fontSize;
  if (script === 'arabic' || script === 'hebrew') return fontSize * 0.55;
  if (script === 'mixed') return fontSize * 0.6;
  return fontSize * 0.52;
}

function segmentWords(text: string): string[] {
  return text.split(/\s+/).filter((word) => word.length > 0);
}

/**
 * Wraps text at word boundaries. Long unbroken tokens are split by grapheme so
 * URLs and German compounds do not silently overflow the artboard.
 *
 * The measuring callback lets the same algorithm run against a canvas in the
 * browser/worker and against a deterministic stub in unit tests.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: MeasureText,
  maxLines?: number,
): WrapResult {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph === '') {
      lines.push('');
      continue;
    }
    const tokens = segmentWords(paragraph);
    let current = '';

    const pushCurrent = () => {
      if (current !== '') {
        lines.push(current);
        current = '';
      }
    };

    for (const token of tokens) {
      if (token === '') continue;
      const candidate = current === '' ? token : `${current} ${token}`;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current !== '') {
        pushCurrent();
      }

      if (measure(token) <= maxWidth) {
        current = token;
        continue;
      }

      // Split a long unbroken token by grapheme clusters.
      let fragment = '';
      const graphemes =
        typeof Intl !== 'undefined' && 'Segmenter' in Intl
          ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(token)].map(
              (part) => part.segment,
            )
          : [...token];
      for (const grapheme of graphemes) {
        const next = fragment + grapheme;
        if (fragment !== '' && measure(next) > maxWidth) {
          lines.push(fragment);
          fragment = grapheme;
        } else {
          fragment = next;
        }
      }
      current = fragment;
    }
    pushCurrent();
  }

  if (maxLines !== undefined && lines.length > maxLines) {
    const visible = lines.slice(0, maxLines);
    const last = visible[maxLines - 1] ?? '';
    let withEllipsis = last;
    while (withEllipsis.length > 0 && measure(`${withEllipsis}…`) > maxWidth) {
      withEllipsis = withEllipsis.slice(0, -1);
    }
    visible[maxLines - 1] = `${withEllipsis}…`;
    return { lines: visible, truncated: true };
  }

  return { lines, truncated: false };
}

export function textBlockHeight(lineCount: number, fontSize: number, lineHeight: number): number {
  return lineCount * fontSize * lineHeight;
}
