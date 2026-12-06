import 'server-only';
import { createId } from '@appora/design-document';
import {
  deviceAssetVersions,
  type DeviceAssetMetadata,
  type DeviceAssetVersionRow,
} from '@appora/database';
import { getDeviceFrame, listDeviceFrames, type DeviceFrame } from '@appora/device-library';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';
import { ConflictError, ValidationError } from '../errors';
import { recordAuditEvent } from './audit';

export type AdminDeviceAssetVersion = {
  id: string;
  frameId: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  metadata: DeviceAssetMetadata;
  basedOnVersion: number;
  changelog: string;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DeviceAssetBase = {
  frame: DeviceFrame;
  presets: string[];
};

function toSummary(row: DeviceAssetVersionRow): AdminDeviceAssetVersion {
  return {
    id: row.id,
    frameId: row.frameId,
    version: row.version,
    status: row.status,
    metadata: row.metadata,
    basedOnVersion: row.basedOnVersion,
    changelog: row.changelog,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** One row per base frame (realistic presentation), matching a device preset. */
export function listDeviceAssetBases(): DeviceAssetBase[] {
  const baseFrames = listDeviceFrames({ style: 'realistic' });
  return baseFrames.map((frame) => ({
    frame,
    presets: [],
  }));
}

export async function listAdminDeviceVersions(): Promise<AdminDeviceAssetVersion[]> {
  const database = await db();
  const rows = await database
    .select()
    .from(deviceAssetVersions)
    .orderBy(desc(deviceAssetVersions.createdAt));
  return rows.map(toSummary);
}

export async function createDeviceVersionDraft(input: {
  actorId: string;
  actorEmail: string;
  frameId: string;
  metadata: DeviceAssetMetadata;
  changelog: string;
}): Promise<AdminDeviceAssetVersion> {
  const frame = getDeviceFrame(input.frameId);
  if (!frame) throw new ValidationError('Choose a known device frame.');
  if (!input.metadata.name.trim()) throw new ValidationError('Give the device version a name.');
  if (!input.metadata.licensing.license.trim()) {
    throw new ValidationError('Record the licensing status for this device asset.');
  }
  const database = await db();
  const existing = await database
    .select({ version: deviceAssetVersions.version })
    .from(deviceAssetVersions)
    .where(eq(deviceAssetVersions.frameId, input.frameId))
    .orderBy(desc(deviceAssetVersions.version))
    .limit(1);
  const version = Math.max(existing[0]?.version ?? frame.version, frame.version) + 1;
  const rows = await database
    .insert(deviceAssetVersions)
    .values({
      id: createId('dav'),
      frameId: input.frameId,
      version,
      status: 'draft',
      metadata: { ...input.metadata, name: input.metadata.name.trim() },
      basedOnVersion: frame.version,
      changelog: input.changelog,
      createdBy: input.actorId,
    })
    .returning();
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'device_asset.draft_created',
    entityType: 'device_asset_version',
    entityId: rows[0]!.id,
    summary: `Created ${frame.name} v${version} metadata draft.`,
    metadata: { frameId: input.frameId, version },
  });
  return toSummary(rows[0]!);
}

export async function publishDeviceVersion(input: {
  actorId: string;
  actorEmail: string;
  id: string;
}): Promise<AdminDeviceAssetVersion> {
  const database = await db();
  const currentRows = await database
    .select()
    .from(deviceAssetVersions)
    .where(eq(deviceAssetVersions.id, input.id))
    .limit(1);
  const current = currentRows[0];
  if (!current) throw new ValidationError('Device version not found.');
  if (current.status === 'archived') {
    throw new ConflictError('Archived device versions cannot be republished.');
  }
  const now = new Date();
  await database
    .update(deviceAssetVersions)
    .set({ status: 'archived', updatedAt: now })
    .where(
      and(
        eq(deviceAssetVersions.frameId, current.frameId),
        eq(deviceAssetVersions.status, 'published'),
      ),
    );
  const rows = await database
    .update(deviceAssetVersions)
    .set({ status: 'published', publishedAt: now, publishedBy: input.actorId, updatedAt: now })
    .where(eq(deviceAssetVersions.id, input.id))
    .returning();
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'device_asset.published',
    entityType: 'device_asset_version',
    entityId: input.id,
    summary: `Published ${current.metadata.name} v${current.version}.`,
    metadata: { frameId: current.frameId, version: current.version },
  });
  return toSummary(rows[0]!);
}

export async function archiveDeviceVersion(input: {
  actorId: string;
  actorEmail: string;
  id: string;
}): Promise<AdminDeviceAssetVersion> {
  const database = await db();
  const currentRows = await database
    .select()
    .from(deviceAssetVersions)
    .where(eq(deviceAssetVersions.id, input.id))
    .limit(1);
  const current = currentRows[0];
  if (!current) throw new ValidationError('Device version not found.');
  if (current.status === 'published') {
    throw new ConflictError('Publish a newer device version before archiving the active one.');
  }
  const rows = await database
    .update(deviceAssetVersions)
    .set({ status: 'archived', updatedAt: new Date() })
    .where(eq(deviceAssetVersions.id, input.id))
    .returning();
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'device_asset.archived',
    entityType: 'device_asset_version',
    entityId: input.id,
    summary: `Archived ${current.metadata.name} v${current.version}.`,
    metadata: { frameId: current.frameId, version: current.version },
  });
  return toSummary(rows[0]!);
}

export async function getPublishedDeviceMetadata(): Promise<Map<string, AdminDeviceAssetVersion>> {
  const database = await db();
  const rows = await database
    .select()
    .from(deviceAssetVersions)
    .where(eq(deviceAssetVersions.status, 'published'))
    .orderBy(desc(deviceAssetVersions.publishedAt));
  const map = new Map<string, AdminDeviceAssetVersion>();
  for (const row of rows) {
    if (!map.has(row.frameId)) map.set(row.frameId, toSummary(row));
  }
  return map;
}
