import 'server-only';
import {
  MAX_CAPTURE_BYTES,
  MAX_CAPTURE_PIXELS,
  MAX_CAPTURE_SIDE,
} from '@appora/contracts';
import { collectAssetIds, createId } from '@appora/design-document';
import { assets, designRevisions, projects, releases } from '@appora/database';
import { createHash } from 'node:crypto';
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '../db';
import {
  AuthorizationError,
  ConflictError,
  PayloadTooLargeError,
  ValidationError,
} from '../errors';
import { deleteObject, getObject, putObject } from '../storage';
import { requireWorkspaceMembership } from './users';

export type AssetSummary = {
  id: string;
  workspaceId: string;
  projectId: string | null;
  kind: 'capture' | 'starter';
  originalName: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  createdAt: Date;
  contentUrl: string;
  thumbnailUrl: string;
};

type AssetRowLike = {
  id: string;
  workspaceId: string;
  projectId: string | null;
  kind: 'capture' | 'starter';
  originalName: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  createdAt: Date;
};

function toSummary(row: AssetRowLike): AssetSummary {
  return {
    ...row,
    contentUrl: `/api/v1/assets/${row.id}/content`,
    thumbnailUrl: `/api/v1/assets/${row.id}/thumbnail`,
  };
}

function detectedMime(bytes: Buffer): 'image/png' | 'image/jpeg' | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  return null;
}

function extensionFor(mimeType: string): 'png' | 'jpg' {
  return mimeType === 'image/png' ? 'png' : 'jpg';
}

async function processImage(bytes: Buffer): Promise<{
  bytes: Buffer;
  thumbnail: Buffer;
  width: number;
  height: number;
  mimeType: 'image/png' | 'image/jpeg';
}> {
  const mimeType = detectedMime(bytes);
  if (!mimeType) {
    throw new ValidationError('Only real PNG and JPEG captures are accepted. SVG is not supported.');
  }

  let metadata;
  try {
    metadata = await sharp(bytes, { limitInputPixels: MAX_CAPTURE_PIXELS }).metadata();
  } catch {
    throw new ValidationError('The image could not be decoded. Try a valid PNG or JPEG.');
  }
  if (!metadata.width || !metadata.height) {
    throw new ValidationError('The image has no readable dimensions.');
  }
  if (metadata.width > MAX_CAPTURE_SIDE || metadata.height > MAX_CAPTURE_SIDE) {
    throw new ValidationError(`Images must be at most ${MAX_CAPTURE_SIDE}px on each side.`);
  }
  if (metadata.width * metadata.height > MAX_CAPTURE_PIXELS) {
    throw new ValidationError('The image contains too many pixels. Reduce its dimensions.');
  }

  try {
    const pipeline = sharp(bytes, { limitInputPixels: MAX_CAPTURE_PIXELS, failOn: 'error' }).rotate();
    const processed =
      mimeType === 'image/png'
        ? await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer({ resolveWithObject: true })
        : await pipeline.jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer({ resolveWithObject: true });
    const info = processed.info;
    if (
      !info.width ||
      !info.height ||
      info.width > MAX_CAPTURE_SIDE ||
      info.height > MAX_CAPTURE_SIDE ||
      info.width * info.height > MAX_CAPTURE_PIXELS
    ) {
      throw new ValidationError('The decoded image exceeds the supported dimensions.');
    }
    const thumbnail = await sharp(processed.data)
      .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    return {
      bytes: processed.data,
      thumbnail,
      width: info.width,
      height: info.height,
      mimeType,
    };
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    throw new ValidationError('The image could not be processed safely.');
  }
}

async function persistProcessedAsset(input: {
  userId: string;
  workspaceId: string;
  projectId: string | null;
  kind: 'capture' | 'starter';
  originalName: string;
  processed: Awaited<ReturnType<typeof processImage>>;
}): Promise<AssetSummary> {
  const database = await db();
  const assetId = createId('ast');
  const extension = extensionFor(input.processed.mimeType);
  const storageKey = `${input.workspaceId}/${assetId}.${extension}`;
  const thumbnailKey = `${input.workspaceId}/${assetId}.thumb.webp`;
  const sha256 = createHash('sha256').update(input.processed.bytes).digest('hex');

  await putObject(storageKey, input.processed.bytes);
  await putObject(thumbnailKey, input.processed.thumbnail);

  try {
    const rows = await database
      .insert(assets)
      .values({
        id: assetId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        kind: input.kind,
        originalName: input.originalName.slice(0, 200),
        mimeType: input.processed.mimeType,
        byteSize: input.processed.bytes.byteLength,
        width: input.processed.width,
        height: input.processed.height,
        sha256,
        storageKey,
        thumbnailKey,
        createdBy: input.userId,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Asset insert returned no row.');
    return toSummary(row);
  } catch (error) {
    await Promise.allSettled([deleteObject(storageKey), deleteObject(thumbnailKey)]);
    throw error;
  }
}

export async function storeUploadedCapture(input: {
  userId: string;
  workspaceId: string;
  projectId?: string | null;
  originalName: string;
  bytes: Buffer;
}): Promise<AssetSummary> {
  await requireWorkspaceMembership(input.userId, input.workspaceId, ['owner', 'admin', 'editor']);
  if (input.bytes.byteLength === 0) throw new ValidationError('The uploaded file is empty.');
  if (input.bytes.byteLength > MAX_CAPTURE_BYTES) {
    throw new PayloadTooLargeError(
      `Captures must be ${Math.round(MAX_CAPTURE_BYTES / (1024 * 1024))}MB or smaller.`,
    );
  }
  if (input.projectId) {
    const database = await db();
    const rows = await database
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, input.projectId), eq(projects.workspaceId, input.workspaceId)))
      .limit(1);
    if (!rows[0]) throw new AuthorizationError('Project not found.');
  }
  const processed = await processImage(input.bytes);
  return persistProcessedAsset({
    userId: input.userId,
    workspaceId: input.workspaceId,
    projectId: input.projectId ?? null,
    kind: 'capture',
    originalName: input.originalName || 'capture',
    processed,
  });
}

function starterCaptureSvg(width: number, height: number): Buffer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#111827"/>
      <stop offset="0.55" stop-color="#1e1b4b"/>
      <stop offset="1" stop-color="#312e81"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <circle cx="${width * 0.8}" cy="${height * 0.18}" r="${width * 0.3}" fill="#6366f1" opacity="0.18"/>
  <circle cx="${width * 0.18}" cy="${height * 0.82}" r="${width * 0.36}" fill="#22d3ee" opacity="0.1"/>
  <g fill="#ffffff" font-family="Inter, sans-serif" text-anchor="middle">
    <text x="${width / 2}" y="${height * 0.44}" font-size="${width * 0.072}" font-weight="700">Your capture goes here</text>
    <text x="${width / 2}" y="${height * 0.5}" font-size="${width * 0.032}" opacity="0.7">Replace this starter image with a real app screenshot</text>
  </g>
</svg>`;
  return Buffer.from(svg);
}

export async function createStarterCapture(input: {
  userId: string;
  workspaceId: string;
  originalName?: string;
}): Promise<AssetSummary> {
  await requireWorkspaceMembership(input.userId, input.workspaceId, ['owner', 'admin', 'editor']);
  const png = await sharp(starterCaptureSvg(1179, 2556)).png().toBuffer();
  const processed = await processImage(png);
  return persistProcessedAsset({
    userId: input.userId,
    workspaceId: input.workspaceId,
    projectId: null,
    kind: 'starter',
    originalName: input.originalName ?? 'starter-capture.png',
    processed,
  });
}

export async function listProjectAssets(
  userId: string,
  projectId: string,
): Promise<AssetSummary[]> {
  const database = await db();
  const projectRows = await database
    .select({ workspaceId: projects.workspaceId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  const project = projectRows[0];
  if (!project) throw new AuthorizationError('Project not found.');
  await requireWorkspaceMembership(userId, project.workspaceId);

  // Include assets referenced by the current design even when they are attached
  // to another project (duplicated projects share workspace-owned captures).
  const documentRows = await database
    .select({ document: designRevisions.document })
    .from(designRevisions)
    .innerJoin(releases, eq(designRevisions.releaseId, releases.id))
    .where(eq(releases.projectId, projectId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const referenced = documentRows[0]
    ? collectAssetIds(documentRows[0].document)
    : [];

  const rows = await database
    .select()
    .from(assets)
    .where(
      and(
        eq(assets.workspaceId, project.workspaceId),
        isNull(assets.deletedAt),
        referenced.length > 0
          ? or(eq(assets.projectId, projectId), inArray(assets.id, referenced))
          : eq(assets.projectId, projectId),
      ),
    )
    .orderBy(desc(assets.createdAt));
  return rows.map(toSummary);
}

export async function listWorkspaceAssets(
  userId: string,
  workspaceId: string,
): Promise<AssetSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select()
    .from(assets)
    .where(and(eq(assets.workspaceId, workspaceId), isNull(assets.deletedAt)))
    .orderBy(desc(assets.createdAt));
  return rows.map(toSummary);
}

export async function requireAssetAccess(userId: string, assetId: string) {
  const database = await db();
  const rows = await database
    .select({
      id: assets.id,
      workspaceId: assets.workspaceId,
      projectId: assets.projectId,
      mimeType: assets.mimeType,
      storageKey: assets.storageKey,
      thumbnailKey: assets.thumbnailKey,
      originalName: assets.originalName,
      deletedAt: assets.deletedAt,
    })
    .from(assets)
    .where(eq(assets.id, assetId))
    .limit(1);
  const asset = rows[0];
  if (!asset || asset.deletedAt) throw new AuthorizationError('Asset not found.');
  await requireWorkspaceMembership(userId, asset.workspaceId);
  return asset;
}

export async function readAssetBytes(
  userId: string,
  assetId: string,
  variant: 'content' | 'thumbnail',
): Promise<{ bytes: Buffer; mimeType: string; originalName: string }> {
  const asset = await requireAssetAccess(userId, assetId);
  const bytes = await getObject(variant === 'content' ? asset.storageKey : asset.thumbnailKey);
  return {
    bytes,
    mimeType: variant === 'content' ? asset.mimeType : 'image/webp',
    originalName: asset.originalName,
  };
}

export async function deleteAsset(userId: string, assetId: string): Promise<void> {
  const asset = await requireAssetAccess(userId, assetId);
  await requireWorkspaceMembership(userId, asset.workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  const revisionRows = await database.execute<{ document: unknown }>(sql`
    SELECT dr.document
    FROM design_revisions dr
    JOIN releases r ON r.id = dr.release_id
    JOIN projects p ON p.id = r.project_id
    WHERE p.workspace_id = ${asset.workspaceId}
  `);
  const referenced = revisionRows.rows.some((row) => {
    const document = row.document as Parameters<typeof collectAssetIds>[0] | null;
    return document ? collectAssetIds(document).includes(assetId) : false;
  });
  if (referenced) {
    throw new ConflictError(
      'This asset is referenced by a saved design. Replace it in the editor before deleting it.',
    );
  }
  await database
    .update(assets)
    .set({ deletedAt: new Date() })
    .where(eq(assets.id, assetId));
  await Promise.allSettled([deleteObject(asset.storageKey), deleteObject(asset.thumbnailKey)]);
}
