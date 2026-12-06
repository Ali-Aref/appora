export type ZipFile = {
  name: string;
  data: Uint8Array;
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  // UTC keeps archive bytes identical across machines and timezones.
  const year = Math.max(1980, date.getUTCFullYear());
  return {
    time:
      (date.getUTCHours() << 11) |
      (date.getUTCMinutes() << 5) |
      Math.floor(date.getUTCSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate(),
  };
}

/**
 * Minimal store-only ZIP writer used for deterministic export packaging.
 * PNG/JPEG payloads are already compressed, so storing them verbatim keeps
 * memory and CPU low. Entries are written in the exact order supplied.
 */
export function createZipBytes(files: readonly ZipFile[], now = new Date()): Uint8Array {
  const encoder = new TextEncoder();
  const entries = files.map((file) => {
    const name = encoder.encode(file.name);
    return { ...file, name, crc: crc32(file.data) };
  });
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  const { time, date } = dosDateTime(now);
  let offset = 0;

  for (const entry of entries) {
    const local = new Uint8Array(30 + entry.name.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 0x0800, true);
    view.setUint16(8, 0, true);
    view.setUint16(10, time, true);
    view.setUint16(12, date, true);
    view.setUint32(14, entry.crc, true);
    view.setUint32(18, entry.data.length, true);
    view.setUint32(22, entry.data.length, true);
    view.setUint16(26, entry.name.length, true);
    view.setUint16(28, 0, true);
    local.set(entry.name, 30);
    localParts.push(local, entry.data);

    const central = new Uint8Array(46 + entry.name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, time, true);
    centralView.setUint16(14, date, true);
    centralView.setUint32(16, entry.crc, true);
    centralView.setUint32(20, entry.data.length, true);
    centralView.setUint32(24, entry.data.length, true);
    centralView.setUint16(28, entry.name.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    central.set(entry.name, 46);
    centralParts.push(central);

    offset += local.length + entry.data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  endView.setUint16(20, 0, true);

  const parts = [...localParts, ...centralParts, end];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const combined = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    combined.set(part, cursor);
    cursor += part.length;
  }
  return combined;
}

export function createZip(files: readonly ZipFile[], now = new Date()): Blob {
  const bytes = createZipBytes(files, now);
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: 'application/zip' });
}

export type ReadZipOptions = {
  /** Reject archives larger than this decoded size. */
  maxTotalBytes?: number;
  /** Reject archives with more entries than this. */
  maxEntries?: number;
  /** Reject individual entries larger than this. */
  maxEntryBytes?: number;
};

export type ReadZipResult = {
  files: ZipFile[];
  totalBytes: number;
};

function readUint16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readUint32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function unsafeEntryName(name: string): boolean {
  return (
    !name ||
    name.startsWith('/') ||
    name.startsWith('\\') ||
    name.includes('\\') ||
    name.includes('..') ||
    name.includes('\0') ||
    name.split('/').some((segment) => segment.length === 0)
  );
}

/**
 * Minimal, defensive store-only ZIP reader. Appora's own archives are store
 * only, so this intentionally rejects compression methods it cannot verify
 * instead of silently trusting data. Every path and CRC is validated before an
 * entry is returned; callers can then apply a schema on top.
 */
export function readZipEntries(bytes: Uint8Array, options: ReadZipOptions = {}): ReadZipResult {
  const maxTotalBytes = options.maxTotalBytes ?? 100 * 1024 * 1024;
  const maxEntries = options.maxEntries ?? 1_000;
  const maxEntryBytes = options.maxEntryBytes ?? 40 * 1024 * 1024;

  if (bytes.byteLength < 22) throw new Error('The archive is too small to be a ZIP file.');
  if (bytes.byteLength > maxTotalBytes) {
    throw new Error('The archive is larger than the configured import limit.');
  }
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const view = new DataView(buffer);

  let endOffset = -1;
  for (let offset = bytes.byteLength - 22; offset >= 0; offset -= 1) {
    if (readUint32(view, offset) === 0x06054b50) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset === -1) throw new Error('The archive has no ZIP end-of-directory record.');

  const entryCount = readUint16(view, endOffset + 10);
  const centralSize = readUint32(view, endOffset + 12);
  const centralOffset = readUint32(view, endOffset + 16);
  if (entryCount > maxEntries) throw new Error('The archive contains too many entries.');
  if (centralOffset + centralSize > bytes.byteLength) {
    throw new Error('The archive central directory is outside the file.');
  }

  const files: ZipFile[] = [];
  const names = new Set<string>();
  let cursor = centralOffset;
  let totalBytes = 0;

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > bytes.byteLength || readUint32(view, cursor) !== 0x02014b50) {
      throw new Error('The archive central directory is malformed.');
    }
    const flags = readUint16(view, cursor + 8);
    const method = readUint16(view, cursor + 10);
    const crc = readUint32(view, cursor + 16);
    const compressedSize = readUint32(view, cursor + 20);
    const uncompressedSize = readUint32(view, cursor + 24);
    const nameLength = readUint16(view, cursor + 28);
    const extraLength = readUint16(view, cursor + 30);
    const commentLength = readUint16(view, cursor + 32);
    const localOffset = readUint32(view, cursor + 42);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd > bytes.byteLength) throw new Error('The archive entry name is truncated.');

    const name = new TextDecoder('utf-8', { fatal: true }).decode(
      bytes.subarray(nameStart, nameEnd),
    );
    if (unsafeEntryName(name)) throw new Error(`Unsafe archive entry path: ${name}`);
    if (names.has(name)) throw new Error(`Duplicate archive entry: ${name}`);
    names.add(name);

    if (method !== 0) {
      throw new Error(`Archive entry "${name}" uses unsupported compression method ${method}.`);
    }
    if (compressedSize !== uncompressedSize) {
      throw new Error(`Archive entry "${name}" has inconsistent sizes.`);
    }
    if (uncompressedSize > maxEntryBytes) {
      throw new Error(`Archive entry "${name}" exceeds the per-file import limit.`);
    }
    if (localOffset + 30 > bytes.byteLength || readUint32(view, localOffset) !== 0x04034b50) {
      throw new Error(`Archive entry "${name}" has a malformed local header.`);
    }
    const localNameLength = readUint16(view, localOffset + 26);
    const localExtraLength = readUint16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + uncompressedSize;
    if (dataEnd > bytes.byteLength) throw new Error(`Archive entry "${name}" is truncated.`);

    const data = bytes.slice(dataStart, dataEnd);
    if (crc32(data) !== crc) throw new Error(`Archive entry "${name}" failed its CRC check.`);
    totalBytes += data.byteLength;
    if (totalBytes > maxTotalBytes) throw new Error('The archive expands beyond the import limit.');

    files.push({ name, data });
    cursor = nameEnd + extraLength + commentLength;
    if (flags & 0x0001) throw new Error('Encrypted ZIP entries are not supported.');
  }

  return { files, totalBytes };
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const separator = dataUrl.indexOf(',');
  if (separator === -1) throw new Error('Invalid data URL.');
  const meta = dataUrl.slice(0, separator);
  const payload = dataUrl.slice(separator + 1);
  if (meta.includes(';base64')) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }
  return new TextEncoder().encode(decodeURIComponent(payload));
}
