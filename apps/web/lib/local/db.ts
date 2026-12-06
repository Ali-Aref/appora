'use client';

import type { DesignDocument } from '@appora/design-document';

export type LocalProjectRecord = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  releaseVersion: string;
  notes: string;
  document: DesignDocument;
};

export type LocalAssetRecord = {
  id: string;
  projectId: string;
  originalName: string;
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  byteSize: number;
  blob: Blob;
  createdAt: string;
};

const DB_NAME = 'appora-local';
const DB_VERSION = 1;
const PROJECTS = 'projects';
const ASSETS = 'assets';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openLocalDatabase(): Promise<IDBDatabase> {
  if (!hasIndexedDb()) {
    return Promise.reject(new Error('This browser does not expose IndexedDB.'));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PROJECTS)) {
        database.createObjectStore(PROJECTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(ASSETS)) {
        const store = database.createObjectStore(ASSETS, { keyPath: 'id' });
        store.createIndex('projectId', 'projectId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'));
    request.onblocked = () => reject(new Error('Local storage is blocked by another tab.'));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Local storage write failed.'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Local storage write was aborted.'));
  });
}

export async function listLocalProjects(): Promise<LocalProjectRecord[]> {
  const database = await openLocalDatabase();
  const transaction = database.transaction(PROJECTS, 'readonly');
  const rows = await requestResult(
    transaction.objectStore(PROJECTS).getAll() as IDBRequest<LocalProjectRecord[]>,
  );
  database.close();
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readLocalProject(projectId: string): Promise<{
  project: LocalProjectRecord;
  assets: LocalAssetRecord[];
} | null> {
  const database = await openLocalDatabase();
  const transaction = database.transaction([PROJECTS, ASSETS], 'readonly');
  const project = await requestResult(
    transaction.objectStore(PROJECTS).get(projectId) as IDBRequest<LocalProjectRecord | undefined>,
  );
  if (!project) {
    database.close();
    return null;
  }
  const assets = await requestResult(
    transaction.objectStore(ASSETS).index('projectId').getAll(projectId) as IDBRequest<
      LocalAssetRecord[]
    >,
  );
  database.close();
  return { project, assets };
}

export async function writeLocalProject(
  project: LocalProjectRecord,
  assets: readonly LocalAssetRecord[] = [],
): Promise<void> {
  const database = await openLocalDatabase();
  const transaction = database.transaction([PROJECTS, ASSETS], 'readwrite');
  transaction.objectStore(PROJECTS).put(project);
  for (const asset of assets) transaction.objectStore(ASSETS).put(asset);
  await transactionDone(transaction);
  database.close();
}

export async function saveLocalDocument(input: {
  projectId: string;
  name?: string;
  releaseVersion?: string;
  notes?: string;
  document: DesignDocument;
}): Promise<LocalProjectRecord> {
  const existing = await readLocalProject(input.projectId);
  if (!existing) throw new Error('This local project no longer exists.');
  const updated: LocalProjectRecord = {
    ...existing.project,
    name: input.name ?? existing.project.name,
    releaseVersion: input.releaseVersion ?? existing.project.releaseVersion,
    notes: input.notes ?? existing.project.notes,
    document: input.document,
    updatedAt: new Date().toISOString(),
  };
  await writeLocalProject(updated);
  return updated;
}

export async function deleteLocalProject(projectId: string): Promise<void> {
  const database = await openLocalDatabase();
  const transaction = database.transaction([PROJECTS, ASSETS], 'readwrite');
  transaction.objectStore(PROJECTS).delete(projectId);
  const index = transaction.objectStore(ASSETS).index('projectId');
  const keys = await requestResult(index.getAllKeys(projectId) as IDBRequest<IDBValidKey[]>);
  for (const key of keys) transaction.objectStore(ASSETS).delete(key);
  await transactionDone(transaction);
  database.close();
}

export async function addLocalAsset(asset: LocalAssetRecord): Promise<void> {
  const database = await openLocalDatabase();
  const transaction = database.transaction(ASSETS, 'readwrite');
  transaction.objectStore(ASSETS).put(asset);
  await transactionDone(transaction);
  database.close();
}

export async function removeLocalAsset(assetId: string): Promise<void> {
  const database = await openLocalDatabase();
  const transaction = database.transaction(ASSETS, 'readwrite');
  transaction.objectStore(ASSETS).delete(assetId);
  await transactionDone(transaction);
  database.close();
}

export async function estimateLocalStorage(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
}

/** Converts a Blob to a Uint8Array without pulling capture bytes into React state. */
export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
