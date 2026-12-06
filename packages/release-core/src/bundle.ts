import {
  collectAssetIds,
  designDocumentSchema,
  type DesignDocument,
} from '@appora/design-document';
import {
  createZipBytes,
  crc32,
  readZipEntries,
  sanitizeFilename,
  type ZipFile,
} from '@appora/export-core';
import {
  PORTABLE_BUNDLE_MAX_ASSETS,
  PORTABLE_BUNDLE_MAX_BYTES,
  portableBundleManifestSchema,
  type ParsedPortableBundle,
  type PortableBundleInputAsset,
  type PortableBundleManifest,
} from './types';

function hexCrc(value: number): string {
  return value.toString(16).padStart(8, '0');
}

function safeAssetPath(index: number, originalName: string, mimeType: string): string {
  const name = sanitizeFilename(originalName.replace(/\.[^.]+$/, ''), 'capture', 40);
  const extension = mimeType === 'image/jpeg' ? 'jpg' : 'png';
  return `assets/${String(index + 1).padStart(4, '0')}-${name}.${extension}`;
}

export function buildPortableBundle(input: {
  projectName: string;
  document: DesignDocument;
  assets: readonly PortableBundleInputAsset[];
  exportedAt?: Date;
}): Uint8Array {
  if (input.assets.length > PORTABLE_BUNDLE_MAX_ASSETS) {
    throw new Error(`A portable bundle can contain at most ${PORTABLE_BUNDLE_MAX_ASSETS} assets.`);
  }
  const seen = new Set<string>();
  const files: ZipFile[] = [];
  const manifestAssets: PortableBundleManifest['assets'] = [];

  for (const [index, asset] of input.assets.entries()) {
    if (seen.has(asset.id)) throw new Error(`Duplicate asset id in bundle: ${asset.id}`);
    seen.add(asset.id);
    const path = safeAssetPath(index, asset.originalName, asset.mimeType);
    const crc = hexCrc(crc32(asset.data));
    manifestAssets.push({
      id: asset.id,
      originalName: asset.originalName.slice(0, 200),
      mimeType: asset.mimeType,
      width: asset.width,
      height: asset.height,
      byteSize: asset.data.byteLength,
      crc32: crc,
      ...(asset.sha256 ? { sha256: asset.sha256 } : {}),
      path,
    });
    files.push({ name: path, data: asset.data });
  }

  const missing = collectAssetIds(input.document).filter((id) => !seen.has(id));
  if (missing.length > 0) {
    throw new Error(
      `The project references ${missing.length} asset(s) not included in the bundle.`,
    );
  }

  const manifest: PortableBundleManifest = {
    format: 'appora-portable-bundle',
    version: 1,
    exportedAt: (input.exportedAt ?? new Date()).toISOString(),
    projectName: input.projectName,
    document: input.document,
    assets: manifestAssets,
  };

  files.unshift({
    name: 'bundle.json',
    data: new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`),
  });
  return createZipBytes(files, input.exportedAt ?? new Date());
}

/**
 * Validates a portable bundle without touching browser storage. Any malformed
 * manifest, unsafe path, checksum mismatch, duplicate id or missing referenced
 * asset rejects the whole archive.
 */
export function parsePortableBundle(bytes: Uint8Array): ParsedPortableBundle {
  const { files } = readZipEntries(bytes, {
    maxTotalBytes: PORTABLE_BUNDLE_MAX_BYTES,
    maxEntries: PORTABLE_BUNDLE_MAX_ASSETS + 1,
    maxEntryBytes: 40 * 1024 * 1024,
  });
  const byName = new Map(files.map((file) => [file.name, file]));
  const manifestFile = byName.get('bundle.json');
  if (!manifestFile) throw new Error('The bundle is missing bundle.json.');
  for (const file of files) {
    if (file.name !== 'bundle.json' && !file.name.startsWith('assets/')) {
      throw new Error(`The bundle contains an unexpected entry: ${file.name}`);
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(new TextDecoder().decode(manifestFile.data));
  } catch {
    throw new Error('bundle.json is not valid JSON.');
  }
  const manifestResult = portableBundleManifestSchema.safeParse(parsedJson);
  if (!manifestResult.success) {
    throw new Error(
      `bundle.json is invalid: ${manifestResult.error.issues[0]?.message ?? 'schema error'}`,
    );
  }
  const manifest = manifestResult.data;
  const documentResult = designDocumentSchema.safeParse(manifest.document);
  if (!documentResult.success) {
    throw new Error(
      `The bundled design document is invalid: ${documentResult.error.issues[0]?.message ?? 'schema error'}`,
    );
  }
  manifest.document = documentResult.data;

  if (manifest.assets.length > PORTABLE_BUNDLE_MAX_ASSETS) {
    throw new Error('The bundle contains too many assets.');
  }

  const assets = new Map<string, Uint8Array>();
  const names = new Set<string>();
  const referenced = new Set(collectAssetIds(manifest.document));
  for (const asset of manifest.assets) {
    if (assets.has(asset.id)) throw new Error(`Duplicate bundle asset id: ${asset.id}`);
    if (names.has(asset.path)) throw new Error(`Duplicate bundle asset path: ${asset.path}`);
    names.add(asset.path);
    if (!asset.path.startsWith('assets/')) {
      throw new Error(`Asset path escapes the bundle asset folder: ${asset.path}`);
    }
    const file = byName.get(asset.path);
    if (!file) throw new Error(`Bundle asset is missing: ${asset.path}`);
    if (file.data.byteLength !== asset.byteSize) {
      throw new Error(`Bundle asset "${asset.originalName}" has the wrong byte size.`);
    }
    if (hexCrc(crc32(file.data)) !== asset.crc32) {
      throw new Error(`Bundle asset "${asset.originalName}" failed its integrity check.`);
    }
    if (referenced.has(asset.id)) referenced.delete(asset.id);
    assets.set(asset.id, file.data);
  }

  if (referenced.size > 0) {
    throw new Error(
      `The bundle is missing ${referenced.size} capture(s) referenced by the design.`,
    );
  }

  const warnings: string[] = [];
  if (manifest.assets.length === 0 && manifest.document.artboards.length > 0) {
    warnings.push('This bundle contains no captures.');
  }

  return { manifest, assets, warnings };
}

export function portableBundleFilename(name: string): string {
  const slug = sanitizeFilename(name, 'appora-project', 60);
  return `${slug}.appora.zip`;
}
