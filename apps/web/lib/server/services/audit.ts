import 'server-only';
import { createId } from '@appora/design-document';
import { auditEvents } from '@appora/database';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';

export type AuditActor = {
  id: string;
  email: string;
};

export type AuditEventInput = {
  actor: AuditActor | null;
  workspaceId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export type AuditEventSummary = {
  id: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
};

/**
 * Append-only audit trail for administration and security-sensitive access.
 * Audit writes never block the action itself from surfacing an error, but a
 * failure is logged so an environment with a broken database is visible.
 */
export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  try {
    const database = await db();
    await database.insert(auditEvents).values({
      id: createId('aud'),
      actorId: input.actor?.id ?? null,
      actorEmail: input.actor?.email ?? null,
      workspaceId: input.workspaceId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? {},
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  } catch (error) {
    console.error('[appora] Could not write audit event', input.action, error);
    throw error;
  }
}

export async function listAuditEvents(limit = 100): Promise<AuditEventSummary[]> {
  const database = await db();
  const rows = await database
    .select()
    .from(auditEvents)
    .orderBy(desc(auditEvents.createdAt))
    .limit(Math.min(Math.max(limit, 1), 500));
  return rows.map((row) => ({
    id: row.id,
    actorEmail: row.actorEmail,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    metadata: row.metadata,
    createdAt: row.createdAt,
  }));
}

export async function listAuditEventsForEntity(
  entityType: string,
  entityId: string,
  limit = 25,
): Promise<AuditEventSummary[]> {
  const database = await db();
  const rows = await database
    .select()
    .from(auditEvents)
    .where(and(eq(auditEvents.entityType, entityType), eq(auditEvents.entityId, entityId)))
    .orderBy(desc(auditEvents.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    actorEmail: row.actorEmail,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    metadata: row.metadata,
    createdAt: row.createdAt,
  }));
}
