import 'server-only';
import { createHash } from 'node:crypto';
import { createId } from '@appora/design-document';
import { storeSpecVersions, type StoreSpecVersionRow } from '@appora/database';
import {
  listStoreSpecifications,
  validateStoreSpecification,
  type StoreId,
  type StoreSpecification,
} from '@appora/store-specs';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';
import { ConflictError, ValidationError } from '../errors';
import { recordAuditEvent } from './audit';

export type AdminStoreSpecVersion = {
  id: string;
  storeId: string;
  version: string;
  status: 'draft' | 'published' | 'archived';
  checksum: string;
  changelog: string;
  basedOnVersion: string | null;
  specification: StoreSpecification;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicStoreSpecification = StoreSpecification & {
  registrySource: 'built-in' | 'administrator';
  publishedAt?: Date;
};

function checksumFor(specification: StoreSpecification): string {
  return createHash('sha256').update(JSON.stringify(specification)).digest('hex');
}

function toSummary(row: StoreSpecVersionRow): AdminStoreSpecVersion {
  return {
    id: row.id,
    storeId: row.storeId,
    version: row.version,
    status: row.status,
    checksum: row.checksum,
    changelog: row.changelog,
    basedOnVersion: row.basedOnVersion,
    specification: row.specification as unknown as StoreSpecification,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listAdminStoreSpecVersions(): Promise<AdminStoreSpecVersion[]> {
  const database = await db();
  const rows = await database
    .select()
    .from(storeSpecVersions)
    .orderBy(desc(storeSpecVersions.createdAt));
  return rows.map(toSummary);
}

export async function getAdminStoreSpecVersion(id: string): Promise<AdminStoreSpecVersion> {
  const database = await db();
  const rows = await database
    .select()
    .from(storeSpecVersions)
    .where(eq(storeSpecVersions.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) throw new ValidationError('Store specification version not found.');
  return toSummary(row);
}

export async function createAdminStoreSpecDraft(input: {
  actorId: string;
  actorEmail: string;
  data: {
    storeId: string;
    version: string;
    changelog: string;
    basedOnVersion?: string;
    specification: unknown;
  };
}): Promise<AdminStoreSpecVersion> {
  const validation = validateStoreSpecification(input.data.specification);
  if (!validation.ok || !validation.specification) {
    throw new ValidationError(
      'The store specification is not valid and was not saved.',
      validation.issues,
    );
  }
  const specification = validation.specification;
  if (specification.storeId !== input.data.storeId) {
    throw new ValidationError('The specification store does not match the selected store.');
  }
  if (specification.version !== input.data.version) {
    throw new ValidationError('The specification version does not match the version field.');
  }
  const database = await db();
  const existing = await database
    .select({ id: storeSpecVersions.id })
    .from(storeSpecVersions)
    .where(
      and(
        eq(storeSpecVersions.storeId, input.data.storeId),
        eq(storeSpecVersions.version, input.data.version),
      ),
    )
    .limit(1);
  if (existing[0]) {
    throw new ConflictError('That store and version already exists. Create a new version.');
  }
  const id = createId('ssv');
  const rows = await database
    .insert(storeSpecVersions)
    .values({
      id,
      storeId: input.data.storeId,
      version: input.data.version,
      status: 'draft',
      specification: specification as unknown as Record<string, unknown>,
      checksum: checksumFor(specification),
      changelog: input.data.changelog,
      basedOnVersion: input.data.basedOnVersion ?? null,
      createdBy: input.actorId,
    })
    .returning();
  const row = rows[0]!;
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'store_spec.draft_created',
    entityType: 'store_spec_version',
    entityId: id,
    summary: `Created draft ${specification.name} ${input.data.version}.`,
    metadata: {
      storeId: input.data.storeId,
      version: input.data.version,
      checksum: row.checksum,
    },
  });
  return toSummary(row);
}

export async function updateAdminStoreSpecDraft(input: {
  actorId: string;
  actorEmail: string;
  id: string;
  specification: unknown;
  changelog?: string;
}): Promise<AdminStoreSpecVersion> {
  const current = await getAdminStoreSpecVersion(input.id);
  if (current.status !== 'draft') {
    throw new ConflictError('Published or archived versions are immutable. Create a new draft.');
  }
  const validation = validateStoreSpecification(input.specification);
  if (!validation.ok || !validation.specification) {
    throw new ValidationError(
      'The store specification is not valid and was not saved.',
      validation.issues,
    );
  }
  const specification = validation.specification;
  if (specification.storeId !== current.storeId || specification.version !== current.version) {
    throw new ValidationError('The store and version cannot change on an existing draft.');
  }
  const database = await db();
  const rows = await database
    .update(storeSpecVersions)
    .set({
      specification: specification as unknown as Record<string, unknown>,
      checksum: checksumFor(specification),
      changelog: input.changelog ?? current.changelog,
      updatedAt: new Date(),
    })
    .where(eq(storeSpecVersions.id, input.id))
    .returning();
  const row = rows[0]!;
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'store_spec.draft_updated',
    entityType: 'store_spec_version',
    entityId: input.id,
    summary: `Updated draft ${specification.name} ${specification.version}.`,
    metadata: { checksum: row.checksum },
  });
  return toSummary(row);
}

export async function publishAdminStoreSpec(input: {
  actorId: string;
  actorEmail: string;
  id: string;
}): Promise<AdminStoreSpecVersion> {
  const current = await getAdminStoreSpecVersion(input.id);
  if (current.status === 'archived') {
    throw new ConflictError('Archived versions must be rolled back instead of edited.');
  }
  const validation = validateStoreSpecification(current.specification);
  if (!validation.ok) {
    throw new ValidationError(
      'The store specification is malformed and cannot be published.',
      validation.issues,
    );
  }
  const database = await db();
  const now = new Date();
  await database
    .update(storeSpecVersions)
    .set({ status: 'archived', updatedAt: now })
    .where(
      and(
        eq(storeSpecVersions.storeId, current.storeId),
        eq(storeSpecVersions.status, 'published'),
      ),
    );
  const rows = await database
    .update(storeSpecVersions)
    .set({ status: 'published', publishedAt: now, publishedBy: input.actorId, updatedAt: now })
    .where(eq(storeSpecVersions.id, input.id))
    .returning();
  const row = rows[0]!;
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'store_spec.published',
    entityType: 'store_spec_version',
    entityId: input.id,
    summary: `Published ${current.specification.name} ${current.version}.`,
    metadata: { storeId: current.storeId, version: current.version, checksum: row.checksum },
  });
  return toSummary(row);
}

export async function rollbackAdminStoreSpec(input: {
  actorId: string;
  actorEmail: string;
  storeId: string;
  targetVersion: string;
}): Promise<AdminStoreSpecVersion> {
  const database = await db();
  const targetRows = await database
    .select()
    .from(storeSpecVersions)
    .where(
      and(
        eq(storeSpecVersions.storeId, input.storeId),
        eq(storeSpecVersions.version, input.targetVersion),
      ),
    )
    .limit(1);
  const target = targetRows[0];
  if (!target) throw new ValidationError('The target version does not exist.');
  const validation = validateStoreSpecification(target.specification);
  if (!validation.ok) {
    throw new ValidationError('The target version is malformed and cannot be restored.');
  }
  const now = new Date();
  await database
    .update(storeSpecVersions)
    .set({ status: 'archived', updatedAt: now })
    .where(
      and(eq(storeSpecVersions.storeId, input.storeId), eq(storeSpecVersions.status, 'published')),
    );
  const rows = await database
    .update(storeSpecVersions)
    .set({ status: 'published', publishedAt: now, publishedBy: input.actorId, updatedAt: now })
    .where(eq(storeSpecVersions.id, target.id))
    .returning();
  const row = rows[0]!;
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'store_spec.rolled_back',
    entityType: 'store_spec_version',
    entityId: target.id,
    summary: `Rolled ${input.storeId} back to ${target.version}.`,
    metadata: { storeId: input.storeId, version: target.version },
  });
  return toSummary(row);
}

export async function archiveAdminStoreSpec(input: {
  actorId: string;
  actorEmail: string;
  id: string;
}): Promise<AdminStoreSpecVersion> {
  const current = await getAdminStoreSpecVersion(input.id);
  if (current.status === 'published') {
    throw new ConflictError('Publish a different version before archiving the active one.');
  }
  const database = await db();
  const rows = await database
    .update(storeSpecVersions)
    .set({ status: 'archived', updatedAt: new Date() })
    .where(eq(storeSpecVersions.id, input.id))
    .returning();
  const row = rows[0]!;
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'store_spec.archived',
    entityType: 'store_spec_version',
    entityId: input.id,
    summary: `Archived ${current.specification.name} ${current.version}.`,
    metadata: { storeId: current.storeId, version: current.version },
  });
  return toSummary(row);
}

/**
 * Public reference data. A published administrator version replaces the
 * code-defined baseline for that store; otherwise the versioned built-in
 * registry remains the source of truth.
 */
export async function listPublicStoreSpecifications(): Promise<PublicStoreSpecification[]> {
  const database = await db();
  const rows = await database
    .select()
    .from(storeSpecVersions)
    .where(eq(storeSpecVersions.status, 'published'))
    .orderBy(desc(storeSpecVersions.publishedAt));
  const published = new Map<string, StoreSpecVersionRow>();
  for (const row of rows) {
    if (!published.has(row.storeId)) published.set(row.storeId, row);
  }
  return listStoreSpecifications().map((builtin) => {
    const override = published.get(builtin.storeId);
    if (!override) return { ...builtin, registrySource: 'built-in' as const };
    return {
      ...(override.specification as unknown as StoreSpecification),
      registrySource: 'administrator' as const,
      publishedAt: override.publishedAt ?? undefined,
    };
  });
}

export function builtInSpecificationFor(storeId: StoreId): StoreSpecification | undefined {
  return listStoreSpecifications().find((specification) => specification.storeId === storeId);
}
