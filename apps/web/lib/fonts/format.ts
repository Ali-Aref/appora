export type DetectedFontFormat = {
  mimeType: 'font/woff2' | 'font/woff' | 'font/ttf' | 'font/otf';
  extension: 'woff2' | 'woff' | 'ttf' | 'otf';
};

/**
 * Validates the four font containers we serve. The extension is derived from
 * the real magic bytes, never trusted from the upload filename.
 */
export function detectFontFormat(bytes: Uint8Array): DetectedFontFormat | null {
  if (bytes.length < 4) return null;
  const tag = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  if (tag === 'wOF2') return { mimeType: 'font/woff2', extension: 'woff2' };
  if (tag === 'wOFF') return { mimeType: 'font/woff', extension: 'woff' };
  if (tag === 'OTTO') return { mimeType: 'font/otf', extension: 'otf' };
  if (tag === 'true' || (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0)) {
    return { mimeType: 'font/ttf', extension: 'ttf' };
  }
  return null;
}
