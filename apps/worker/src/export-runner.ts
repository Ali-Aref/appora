import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { collectAssetIds, type DesignDocument } from '@appora/design-document';
import { resolveArtboardLayout, resolveResponsiveLayer } from '@appora/editor-core';
import { resolveLocalizedDocument } from '@appora/localization-core';
import {
  buildExportPlan,
  buildManifest,
  createZipBytes,
  deterministicZipDate,
  exportSnapshotSchema,
  manifestJson,
  readZipEntries,
  type ExportFileResult,
  type ExportPlanItem,
  type ExportResultFile,
  type ExportSnapshot,
} from '@appora/export-core';
import { getStoreSpecification } from '@appora/store-specs';
import sharp from 'sharp';
import { RENDERER_VERSION } from '@appora/renderer';
import { getWorkerEnv } from './env';
import { exportJobDir, objectStorageDir } from './paths';
import { renderDocument } from './render';

const encoder = new TextEncoder();

function checksum(bytes: Buffer | Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** Writes JSON atomically so a polling Route Handler never reads a partial file. */
async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temporary, path);
}

function resultPath(jobId: string): string {
  return resolve(exportJobDir(jobId), 'result.json');
}

function snapshotPath(jobId: string): string {
  return resolve(exportJobDir(jobId), 'snapshot.json');
}

function cancelPath(jobId: string): string {
  return resolve(exportJobDir(jobId), 'cancel');
}

function zipPath(jobId: string): string {
  return resolve(exportJobDir(jobId), 'export.zip');
}

function storageKeyFor(jobId: string, file: string): string {
  return `exports/${jobId}/${file}`;
}

async function wasCancelled(jobId: string): Promise<boolean> {
  return exists(cancelPath(jobId));
}

async function readSnapshot(jobId: string): Promise<ExportSnapshot> {
  const raw = await readFile(snapshotPath(jobId), 'utf8');
  const parsed = exportSnapshotSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new Error(`Export snapshot ${jobId} is invalid: ${parsed.error.message}`);
  }
  return parsed.data;
}

async function assetDataUrls(snapshot: ExportSnapshot): Promise<Record<string, string>> {
  const referenced = collectAssetIds(snapshot.document);
  const available = new Map(snapshot.assets.map((asset) => [asset.id, asset]));
  const entries: [string, string][] = [];
  for (const assetId of [...referenced].sort()) {
    const asset = available.get(assetId);
    if (!asset) throw new Error(`Snapshot is missing referenced asset "${assetId}".`);
    const bytes = await readFile(resolve(objectStorageDir(), asset.storageKey));
    const digest = checksum(bytes);
    if (digest !== asset.sha256) {
      throw new Error(
        `Asset "${asset.originalName}" failed its checksum (expected ${asset.sha256}, got ${digest}).`,
      );
    }
    entries.push([assetId, `data:${asset.mimeType};base64,${bytes.toString('base64')}`]);
  }
  return Object.fromEntries(entries);
}

async function fontCss(snapshot: ExportSnapshot): Promise<string> {
  const faces = await Promise.all(
    snapshot.fonts.map(async (font) => {
      const bytes = await readFile(resolve(objectStorageDir(), font.storageKey));
      const format =
        font.mimeType === 'font/woff2'
          ? 'woff2'
          : font.mimeType === 'font/woff'
            ? 'woff'
            : font.mimeType === 'font/otf'
              ? 'opentype'
              : 'truetype';
      return `@font-face {
  font-family: "${font.family.replaceAll('"', '')}";
  font-style: ${font.style};
  font-weight: ${font.weight};
  font-display: block;
  src: url("data:${font.mimeType};base64,${bytes.toString('base64')}") format("${format}");
}`;
    }),
  );
  return faces.join('\n\n');
}

function documentForItem(
  snapshot: ExportSnapshot,
  item: ExportPlanItem,
): { document: DesignDocument; artboardIndex: number } {
  const localized = resolveLocalizedDocument(snapshot.document, item.locale);
  const document = localized.document;
  const artboard = document.artboards[item.artboardIndex];
  if (!artboard) throw new Error(`Artboard ${item.artboardIndex} is missing from the snapshot.`);

  if (item.kind === 'feature-graphic') {
    if (artboard.width !== item.width || artboard.height !== item.height) {
      throw new Error(
        `Feature graphic is ${artboard.width}×${artboard.height}; expected ${item.width}×${item.height}.`,
      );
    }
    return { document, artboardIndex: item.artboardIndex };
  }

  const source = { width: artboard.width, height: artboard.height };
  const target = { width: item.width, height: item.height };
  if (source.width !== target.width || source.height !== target.height) {
    const resolved = resolveArtboardLayout(artboard, target);
    document.artboards[item.artboardIndex] = resolved.artboard;
    document.sharedLayers = document.sharedLayers.map((layer) =>
      resolveResponsiveLayer(layer, source, target),
    );
  }
  return { document, artboardIndex: item.artboardIndex };
}

async function validateAndEncode(
  bytes: Buffer,
  item: ExportPlanItem,
  maxBytes: number,
): Promise<{ bytes: Buffer; width: number; height: number }> {
  let pipeline = sharp(bytes).flatten({ background: '#ffffff' }).removeAlpha();
  pipeline =
    item.format === 'jpeg'
      ? pipeline.jpeg({ quality: item.quality, chromaSubsampling: '4:4:4' })
      : pipeline.png({ compressionLevel: 9 });
  const encoded = await pipeline.toBuffer();
  const metadata = await sharp(encoded).metadata();
  if (metadata.format !== item.format) {
    throw new Error(
      `Output ${item.path} decoded as ${metadata.format ?? 'unknown'}, expected ${item.format}.`,
    );
  }
  if (metadata.width !== item.width || metadata.height !== item.height) {
    throw new Error(
      `Output ${item.path} is ${metadata.width}×${metadata.height}, expected ${item.width}×${item.height}.`,
    );
  }
  if (metadata.hasAlpha) {
    throw new Error(`Output ${item.path} still contains an alpha channel.`);
  }
  if (encoded.byteLength > maxBytes) {
    throw new Error(
      `Output ${item.path} is ${encoded.byteLength} bytes; the store limit is ${maxBytes} bytes.`,
    );
  }
  return { bytes: encoded, width: metadata.width, height: metadata.height };
}

function maxBytesFor(snapshot: ExportSnapshot, item: ExportPlanItem): number {
  if (item.kind === 'feature-graphic') {
    const specification = snapshot.specifications.find((entry) => entry.storeId === 'google-play');
    return (
      (specification && getStoreSpecification(specification.id)?.featureGraphic?.maxBytes) ??
      15 * 1024 * 1024
    );
  }
  return (
    snapshot.targets.find((entry) => entry.target.id === item.targetId)?.target.maxBytes ??
    8 * 1024 * 1024
  );
}

export type RunExportJobOptions = {
  /** Override for tests and the local CLI. */
  snapshot?: ExportSnapshot;
  onProgress?: (result: ExportResultFile) => void;
  /** Absolute deadline. Defaults to APPORA_EXPORT_JOB_TIMEOUT_MS from now. */
  deadlineAt?: number;
};

function assertWithinBudget(deadlineAt: number, completedFiles: number): void {
  const env = getWorkerEnv();
  if (Date.now() > deadlineAt) {
    throw new Error(
      `Export exceeded its ${Math.round(env.APPORA_EXPORT_JOB_TIMEOUT_MS / 1000)}s budget after ${completedFiles} files.`,
    );
  }
  const rss = process.memoryUsage.rss();
  const limit = env.APPORA_EXPORT_MEMORY_MB * 1024 * 1024 * 0.9;
  if (rss > limit) {
    throw new Error(
      `Render worker memory use ${Math.round(rss / 1024 / 1024)}MB is above the ${env.APPORA_EXPORT_MEMORY_MB}MB budget.`,
    );
  }
}

/**
 * Runs a single export job from its immutable snapshot. The function is
 * idempotent: retries overwrite the same result/zip paths and never append
 * duplicate archive entries. A cancel marker is checked between files, so a
 * cancelled job never publishes a partial ZIP as complete.
 */
export async function runExportJob(
  jobId: string,
  options: RunExportJobOptions = {},
): Promise<ExportResultFile> {
  const env = getWorkerEnv();
  await mkdir(exportJobDir(jobId), { recursive: true });
  await rm(zipPath(jobId), { force: true });

  const snapshot = options.snapshot ?? (await readSnapshot(jobId));
  const plan = buildExportPlan(snapshot);
  if (plan.length > env.APPORA_EXPORT_MAX_FILES) {
    throw new Error(
      `Export plan has ${plan.length} files; the operational budget is ${env.APPORA_EXPORT_MAX_FILES}.`,
    );
  }
  const totalPixels = plan.reduce((sum, item) => sum + item.width * item.height, 0);
  if (totalPixels > env.APPORA_EXPORT_MAX_PIXELS) {
    throw new Error('Export plan exceeds the configured total pixel budget.');
  }
  const deadlineAt = options.deadlineAt ?? Date.now() + env.APPORA_EXPORT_JOB_TIMEOUT_MS;
  const assets = await assetDataUrls(snapshot);
  const customFonts = await fontCss(snapshot);
  const totalFiles = plan.length;

  const base: ExportResultFile = {
    version: 1,
    jobId,
    status: 'processing',
    progress: 0,
    completedFiles: 0,
    totalFiles,
    startedAt: new Date().toISOString(),
    attempts: 1,
    checks: {
      ok: true,
      issues: [],
      blockers: 0,
      warnings: 0,
      notes: 0,
      fileCount: totalFiles,
    },
    files: [],
  };

  const publish = async (result: ExportResultFile) => {
    await writeJsonAtomic(resultPath(jobId), result);
    options.onProgress?.(result);
  };

  if (totalFiles === 0) {
    const failed: ExportResultFile = {
      ...base,
      status: 'failed',
      error: 'The export plan is empty.',
      completedAt: new Date().toISOString(),
    };
    await publish(failed);
    return failed;
  }

  await publish(base);
  const files: ExportFileResult[] = [];
  const encodedOutputs = new Map<string, Buffer>();
  const reuseByPath = new Map((snapshot.reuse ?? []).map((entry) => [entry.path, entry]));
  const baselineZips = new Map<string, Map<string, Uint8Array> | null>();
  const readBaselineZip = async (baselineJobId: string) => {
    if (baselineZips.has(baselineJobId)) return baselineZips.get(baselineJobId) ?? null;
    try {
      const bytes = await readFile(
        resolve(objectStorageDir(), 'exports', baselineJobId, 'export.zip'),
      );
      const entries = new Map(
        readZipEntries(new Uint8Array(bytes), { maxTotalBytes: 512 * 1024 * 1024 }).files.map(
          (entry) => [entry.name, entry.data],
        ),
      );
      baselineZips.set(baselineJobId, entries);
      return entries;
    } catch {
      baselineZips.set(baselineJobId, null);
      return null;
    }
  };

  try {
    for (const item of plan) {
      assertWithinBudget(deadlineAt, files.length);
      if (await wasCancelled(jobId)) {
        const cancelled: ExportResultFile = {
          ...base,
          status: 'cancelled',
          progress: Math.round((files.length / totalFiles) * 100),
          completedFiles: files.length,
          files,
          completedAt: new Date().toISOString(),
        };
        await publish(cancelled);
        return cancelled;
      }

      const reuse = reuseByPath.get(item.path);
      let reusedBytes: Uint8Array | null = null;
      if (reuse) {
        const entries = await readBaselineZip(reuse.baselineJobId);
        const candidate = entries?.get(item.path);
        if (
          candidate &&
          candidate.byteLength === reuse.bytes &&
          checksum(candidate) === reuse.checksum
        ) {
          reusedBytes = candidate;
        }
      }

      const { document, artboardIndex } = documentForItem(snapshot, item);
      let file: ExportFileResult;
      if (reusedBytes) {
        encodedOutputs.set(item.path, Buffer.from(reusedBytes));
        file = {
          path: item.path,
          order: item.order,
          bytes: reusedBytes.byteLength,
          checksum: reuse!.checksum,
          width: reuse!.width,
          height: reuse!.height,
          format: item.format,
          reused: true,
        };
      } else {
        const rendered = await renderDocument(document, artboardIndex, assets, {
          timeoutMs: env.APPORA_RENDER_TIMEOUT_MS,
          fontCss: customFonts,
          format: item.format,
          quality: item.quality / 100,
        });
        const encoded = await validateAndEncode(rendered.bytes, item, maxBytesFor(snapshot, item));
        encodedOutputs.set(item.path, encoded.bytes);
        file = {
          path: item.path,
          order: item.order,
          bytes: encoded.bytes.byteLength,
          checksum: checksum(encoded.bytes),
          width: encoded.width,
          height: encoded.height,
          format: item.format,
        };
      }
      files.push(file);
      const progress = Math.round((files.length / totalFiles) * 100);
      const current: ExportResultFile = {
        ...base,
        progress,
        completedFiles: files.length,
        files: [...files],
      };
      await publish(current);
    }

    if (await wasCancelled(jobId)) {
      const cancelled: ExportResultFile = {
        ...base,
        status: 'cancelled',
        progress: 100,
        completedFiles: files.length,
        files,
        completedAt: new Date().toISOString(),
      };
      await publish(cancelled);
      return cancelled;
    }

    const manifest = buildManifest(snapshot, plan, files, RENDERER_VERSION);
    // Build the archive from the encoded bytes held in memory for this run.
    // Retries overwrite the same paths and can never create duplicate entries.
    const zipEntries = files.map((file) => {
      const cached = encodedOutputs.get(file.path);
      if (!cached) throw new Error(`Missing encoded output for ${file.path}.`);
      return { name: file.path, data: new Uint8Array(cached) };
    });
    zipEntries.push({ name: 'manifest.json', data: encoder.encode(manifestJson(manifest)) });
    const zipBytes = createZipBytes(zipEntries, deterministicZipDate(snapshot));
    await writeFile(zipPath(jobId), zipBytes);

    const completed: ExportResultFile = {
      ...base,
      status: 'completed',
      progress: 100,
      completedFiles: files.length,
      files,
      manifest,
      zipKey: storageKeyFor(jobId, 'export.zip'),
      zipBytes: zipBytes.byteLength,
      zipChecksum: checksum(zipBytes),
      completedAt: new Date().toISOString(),
    };
    await publish(completed);
    return completed;
  } catch (error) {
    const failed: ExportResultFile = {
      ...base,
      status: 'failed',
      progress: Math.round((files.length / totalFiles) * 100),
      completedFiles: files.length,
      files,
      error: error instanceof Error ? error.message : String(error),
      completedAt: new Date().toISOString(),
    };
    await publish(failed);
    return failed;
  }
}
