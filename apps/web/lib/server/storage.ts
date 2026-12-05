import 'server-only';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { appDataDir } from './db';

/**
 * Private local filesystem storage adapter for development and tests. The
 * interface is intentionally small so an S3-compatible implementation can
 * replace it without changing callers. No storage key is ever sent to clients.
 */
export type StoredObject = {
  key: string;
  byteSize: number;
};

function assetRoot(): string {
  return appDataDir('assets');
}

function safeKey(key: string): string {
  const normalized = key.replaceAll('\\', '/');
  if (
    !normalized ||
    normalized.startsWith('/') ||
    normalized.includes('..') ||
    normalized.split('/').some((segment) => segment.length === 0)
  ) {
    throw new Error('Invalid storage key.');
  }
  return normalized;
}

function absolutePath(key: string): string {
  const root = assetRoot();
  const resolved = path.resolve(root, safeKey(key));
  if (!resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error('Storage key escaped the asset root.');
  }
  return resolved;
}

export async function putObject(key: string, bytes: Buffer): Promise<StoredObject> {
  const target = absolutePath(key);
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  await writeFile(target, bytes, { mode: 0o600 });
  return { key: safeKey(key), byteSize: bytes.byteLength };
}

export async function getObject(key: string): Promise<Buffer> {
  return readFile(absolutePath(key));
}

export async function getObjectOrNull(key: string): Promise<Buffer | null> {
  try {
    return await getObject(key);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function objectExists(key: string): Promise<boolean> {
  return (await getObjectOrNull(key)) !== null;
}

export async function deleteObject(key: string): Promise<void> {
  try {
    await unlink(absolutePath(key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
