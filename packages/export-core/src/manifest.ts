import { requestedLocales } from './plan';
import type {
  ExportFileResult,
  ExportManifest,
  ExportManifestFile,
  ExportPlanItem,
  ExportSnapshot,
} from './types';

export function buildManifest(
  snapshot: ExportSnapshot,
  plan: readonly ExportPlanItem[],
  files: readonly ExportFileResult[],
  rendererVersion: string,
): ExportManifest {
  const resultByPath = new Map(files.map((file) => [file.path, file]));
  const entries: ExportManifestFile[] = [];
  for (const item of plan) {
    const result = resultByPath.get(item.path);
    if (!result) continue;
    entries.push({
      order: item.order,
      path: item.path,
      kind: item.kind,
      storeId: item.storeId,
      platform: item.platform,
      targetId: item.targetId,
      targetLabel: item.targetLabel,
      deviceClass: item.deviceClass,
      locale: item.locale,
      storeLocale: item.storeLocale,
      artboardId: item.artboardId,
      artboardName: item.artboardName,
      width: result.width,
      height: result.height,
      format: result.format,
      bytes: result.bytes,
      sha256: result.checksum,
      ...(result.reused ? { reused: true } : {}),
    });
  }

  return {
    formatVersion: 1,
    jobId: snapshot.jobId,
    appName: snapshot.appName,
    projectName: snapshot.projectName,
    releaseVersion: snapshot.releaseVersion,
    revision: snapshot.revision,
    createdAt: snapshot.createdAt,
    rendererVersion,
    locale: snapshot.request.locale,
    locales: requestedLocales(snapshot.request),
    specifications: snapshot.specifications,
    files: entries,
    notes: [
      'Files are ordered for upload to the matching store target.',
      'Checksums are SHA-256 of the decoded output file.',
      'Storefront previews in Appora are approximations, not a guarantee of review approval.',
    ],
  };
}

export function manifestJson(manifest: ExportManifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** Stable date used for ZIP metadata so identical snapshots produce identical archives. */
export function deterministicZipDate(snapshot: ExportSnapshot): Date {
  const parsed = new Date(snapshot.createdAt);
  return Number.isNaN(parsed.getTime()) ? new Date('1980-01-01T00:00:00.000Z') : parsed;
}
