import { describe, expect, it } from 'vitest';
import { crc32, createZipBytes, dataUrlToBytes } from './zip';

const encoder = new TextEncoder();

describe('zip export', () => {
  it('computes the standard CRC32 vector', () => {
    expect(crc32(encoder.encode('123456789'))).toBe(0xcbf43926);
  });

  it('writes files in the supplied order with local and central headers', () => {
    const bytes = createZipBytes(
      [
        { name: '01-first.png', data: encoder.encode('first') },
        { name: '02-second.png', data: encoder.encode('second') },
      ],
      new Date('2026-12-04T12:00:00Z'),
    );
    const view = new DataView(bytes.buffer);
    const names: string[] = [];
    const decoder = new TextDecoder();
    let offset = 0;
    while (view.getUint32(offset, true) === 0x04034b50) {
      const nameLength = view.getUint16(offset + 26, true);
      const size = view.getUint32(offset + 18, true);
      names.push(decoder.decode(bytes.slice(offset + 30, offset + 30 + nameLength)));
      offset += 30 + nameLength + size;
    }
    expect(names).toEqual(['01-first.png', '02-second.png']);
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
  });

  it('decodes base64 data URLs into raw PNG bytes', () => {
    const bytes = dataUrlToBytes('data:image/png;base64,iVBORw0KGgo=');
    expect([...bytes.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });
});
