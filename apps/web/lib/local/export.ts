'use client';

import { resolveArtboardLayout, resolveResponsiveLayer } from '@appora/editor-core';
import {
  buildExportPlan,
  buildManifest,
  createZip,
  dataUrlToBytes,
  type ExportFileResult,
  type ExportRequest,
  type ExportSnapshot,
  type ExportTargetSnapshot,
} from '@appora/export-core';
import { RENDERER_VERSION } from '@appora/renderer';
import {
  disposeRenderAssets,
  loadAssetsFromUrls,
  renderArtboardToEncodedDataUrl,
} from '@appora/renderer';
import { resolveLocalizedDocument } from '@appora/localization-core';
import type { DesignDocument } from '@appora/design-document';

export type LocalExportAsset = {
  id: string;
  originalName: string;
  width: number;
  height: number;
  contentUrl: string;
};

export type LocalExportResult = {
  blob: Blob;
  filename: string;
  fileCount: number;
  bytes: number;
};

/**
 * Renders and zips a store-ready export entirely in the browser. No capture or
 * document bytes are sent to the server in local-only mode.
 */
export async function exportLocalProject(input: {
  projectName: string;
  releaseVersion: string;
  document: DesignDocument;
  assets: readonly LocalExportAsset[];
  request: ExportRequest;
  targets: readonly ExportTargetSnapshot[];
}): Promise<LocalExportResult> {
  const plan = buildExportPlan({
    document: input.document,
    request: input.request,
    targets: input.targets,
  });
  if (plan.length === 0) throw new Error('The export plan is empty.');

  const urls: Record<string, string> = {};
  for (const asset of input.assets) urls[asset.id] = asset.contentUrl;
  const loaded = await loadAssetsFromUrls(urls);
  const files: ExportFileResult[] = [];
  const zipFiles: { name: string; data: Uint8Array }[] = [];
  try {
    for (const item of plan) {
      const localized = resolveLocalizedDocument(input.document, item.locale).document;
      const artboard = localized.artboards[item.artboardIndex];
      if (!artboard) throw new Error(`Artboard ${item.artboardIndex} is missing.`);
      const source = { width: artboard.width, height: artboard.height };
      const target = { width: item.width, height: item.height };
      if (source.width !== target.width || source.height !== target.height) {
        localized.artboards[item.artboardIndex] = resolveArtboardLayout(artboard, target).artboard;
        localized.sharedLayers = localized.sharedLayers.map((layer) =>
          resolveResponsiveLayer(layer, source, target),
        );
      }
      const rendered = await renderArtboardToEncodedDataUrl(localized, item.artboardIndex, {
        assets: loaded,
        scale: 1,
        missingAsset: 'warn',
        format: item.format,
        quality: item.quality / 100,
      });
      if (rendered.width !== item.width || rendered.height !== item.height) {
        throw new Error(
          `${item.path} rendered at ${rendered.width}×${rendered.height}, expected ${item.width}×${item.height}.`,
        );
      }
      const data = dataUrlToBytes(rendered.dataUrl);
      const checksum = simpleChecksum(data);
      files.push({
        path: item.path,
        order: item.order,
        bytes: data.byteLength,
        checksum,
        width: rendered.width,
        height: rendered.height,
        format: item.format,
      });
      zipFiles.push({ name: item.path, data });
    }

    const snapshot: ExportSnapshot = {
      version: 1,
      jobId: `local-${Date.now()}`,
      workspaceId: 'local',
      projectId: input.projectName,
      projectName: input.projectName,
      appId: 'local',
      appName: input.projectName,
      appPlatform: 'universal',
      releaseId: `local-${input.releaseVersion}`,
      releaseVersion: input.releaseVersion,
      releaseName: 'Local-only project',
      revisionId: 'local',
      revision: input.document.revision,
      createdBy: 'local-user',
      createdAt: new Date().toISOString(),
      document: input.document,
      assets: input.assets.map((asset) => ({
        id: asset.id,
        kind: 'capture' as const,
        storageKey: 'local',
        mimeType: 'image/png',
        width: asset.width,
        height: asset.height,
        byteSize: 0,
        sha256: 'local',
        originalName: asset.originalName,
      })),
      fonts: [],
      request: input.request,
      specifications: [
        ...new Map(
          input.targets.map((target) => [
            target.specificationId,
            {
              id: target.specificationId,
              storeId: target.target.storeId,
              name: target.storeName,
              version: target.specificationVersion,
              verifiedAt: '',
            },
          ]),
        ).values(),
      ],
      targets: [...input.targets],
    };
    const manifest = buildManifest(snapshot, plan, files, RENDERER_VERSION);
    zipFiles.push({
      name: 'manifest.json',
      data: new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`),
    });
    const blob = createZip(zipFiles);
    const filename = `${
      input.projectName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'appora-local'
    }-${input.releaseVersion}.zip`;
    return { blob, filename, fileCount: files.length, bytes: blob.size };
  } finally {
    disposeRenderAssets(loaded);
  }
}

function simpleChecksum(bytes: Uint8Array): string {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let index = 0; index < bytes.length; index += 1) {
    a ^= bytes[index]!;
    a = Math.imul(a, 0x01000193) >>> 0;
    b ^= bytes[index]! + index;
    b = Math.imul(b, 0x85ebca6b) >>> 0;
  }
  return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`;
}
