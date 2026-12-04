import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { RENDER_FONTS } from '@appora/renderer';
import { webPublicFontDir } from './paths';

let cachedCss: Promise<string> | null = null;

/**
 * Embeds the exact woff2 files used by the web app into the headless page as
 * data URLs. This removes network timing and system-font fallback from the
 * worker render.
 */
export function getWorkerFontCss(): Promise<string> {
  if (cachedCss) return cachedCss;
  cachedCss = (async () => {
    const dir = webPublicFontDir();
    const faces = await Promise.all(
      RENDER_FONTS.map(async (font) => {
        const bytes = await readFile(resolve(dir, font.file));
        return `@font-face {
  font-family: "${font.family}";
  font-style: normal;
  font-weight: ${font.weight};
  font-display: block;
  src: url("data:font/woff2;base64,${bytes.toString('base64')}") format("woff2");
}`;
      }),
    );
    assert(faces.length > 0, 'No renderer fonts were loaded.');
    return faces.join('\n\n');
  })();
  return cachedCss;
}
