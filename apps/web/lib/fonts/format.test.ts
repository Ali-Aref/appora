import { describe, expect, it } from 'vitest';
import { detectFontFormat } from './format';

function bytes(tag: string): Uint8Array {
  return new Uint8Array([...tag].map((character) => character.charCodeAt(0)));
}

describe('font upload validation', () => {
  it('detects WOFF2, WOFF, OTF and TTF signatures', () => {
    expect(detectFontFormat(bytes('wOF2'))).toEqual({ mimeType: 'font/woff2', extension: 'woff2' });
    expect(detectFontFormat(bytes('wOFF'))).toEqual({ mimeType: 'font/woff', extension: 'woff' });
    expect(detectFontFormat(bytes('OTTO'))).toEqual({ mimeType: 'font/otf', extension: 'otf' });
    expect(detectFontFormat(bytes('true'))).toEqual({ mimeType: 'font/ttf', extension: 'ttf' });
    expect(detectFontFormat(new Uint8Array([0, 1, 0, 0]))).toEqual({
      mimeType: 'font/ttf',
      extension: 'ttf',
    });
  });

  it('rejects disguised or truncated uploads', () => {
    expect(detectFontFormat(bytes('wOF'))).toBeNull();
    expect(detectFontFormat(bytes('PNG!'))).toBeNull();
    expect(detectFontFormat(bytes('<svg'))).toBeNull();
  });
});
