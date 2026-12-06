import 'server-only';
import type { WorkspaceRole } from '@appora/contracts';
import { createId } from '@appora/design-document';
import {
  apps,
  storeConnectionApps,
  storeConnections,
  storeListingCache,
  workspaceMembers,
  type StoreConnectionRow,
} from '@appora/database';
import {
  appleCredentialsSchema,
  googleCredentialsSchema,
  mapStoreAppSchema,
  remoteInventorySchema,
  updateStoreConnectionSchema,
  type AppleCredentials,
  type CreateStoreConnectionInput,
  type GoogleCredentials,
  type RemoteAppSummary,
  type RemoteInventory,
  type RemoteListingRef,
  type RemoteListingSummary,
  type StoreId,
} from '@appora/publish-core';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';
import { AuthorizationError, ConflictError, ValidationError } from '../errors';
import { recordAuditEvent, type AuditActor } from './audit';
import { requireWorkspaceMembership } from './users';
import {
  credentialsFingerprint,
  decryptCredentials,
  encryptCredentials,
  redactSecrets,
} from '../publishing/credentials';
import { createStoreAdapter, publishingAvailability } from '../publishing/adapters';

export type StoreConnectionAppSummary = {
  id: string;
  appId: string;
  remoteAppId: string;
  remoteAppName: string;
  platform: string;
};

export type StoreConnectionSummary = {
  id: string;
  workspaceId: string;
  storeId: StoreId;
  name: string;
  status: StoreConnectionRow['status'];
  authType: StoreConnectionRow['authType'];
  accountLabel: string;
  scopes: string[];
  keyVersion: number;
  credentialFingerprint: string | null;
  verifiedAt: Date | null;
  lastError: string | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  mode: 'mock' | 'live';
  canPublish: boolean;
  availabilityReason: string | null;
  mappedApps: StoreConnectionAppSummary[];
};

function actorFromUser(userId: string, email: string): AuditActor {
  return { id: userId, email };
}

function summary(
  row: StoreConnectionRow,
  mappedApps: StoreConnectionAppSummary[] = [],
): StoreConnectionSummary {
  const availability = publishingAvailability(row.storeId);
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    storeId: row.storeId,
    name: row.name,
    status: row.status,
    authType: row.authType,
    accountLabel: row.accountLabel,
    scopes: row.scopes,
    keyVersion: row.keyVersion,
    credentialFingerprint: row.credentialsCiphertext
      ? credentialsFingerprint(row.credentialsCiphertext)
      : null,
    verifiedAt: row.verifiedAt,
    lastError: row.lastError,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    mode: availability.mode,
    canPublish: availability.enabled && row.status !== 'revoked' && row.status !== 'disconnected',
    availabilityReason: availability.reason,
    mappedApps,
  };
}

export async function requireStoreConnectionAccess(
  userId: string,
  connectionId: string,
): Promise<{ connection: StoreConnectionRow; role: WorkspaceRole }> {
  const database = await db();
  const rows = await database
    .select({ connection: storeConnections, role: workspaceMembers.role })
    .from(storeConnections)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, storeConnections.workspaceId))
    .where(and(eq(storeConnections.id, connectionId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('Store connection not found.');
  return row;
}

export function credentialsForConnection(
  connection: StoreConnectionRow,
): AppleCredentials | GoogleCredentials | null {
  if (!connection.credentialsCiphertext) return null;
  return decryptCredentials<AppleCredentials | GoogleCredentials>({
    ciphertext: connection.credentialsCiphertext,
    iv: connection.credentialsIv,
    tag: connection.credentialsTag,
    keyVersion: connection.keyVersion,
  });
}

function validateCredentialShape(
  storeId: StoreId,
  credentials: CreateStoreConnectionInput['credentials'],
): AppleCredentials | GoogleCredentials {
  if (storeId === 'apple-app-store') {
    const parsed = appleCredentialsSchema.safeParse(credentials);
    if (!parsed.success) {
      throw new ValidationError(
        'Apple connections require an issuer ID, key ID and App Store Connect API private key.',
        parsed.error.flatten(),
      );
    }
    return parsed.data;
  }
  const parsed = googleCredentialsSchema.safeParse(credentials);
  if (!parsed.success) {
    throw new ValidationError(
      'Google connections require a service-account email and private key.',
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

export async function listStoreConnections(
  userId: string,
  workspaceId: string,
): Promise<StoreConnectionSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select()
    .from(storeConnections)
    .where(eq(storeConnections.workspaceId, workspaceId))
    .orderBy(desc(storeConnections.updatedAt));
  const mappingRows = (
    await Promise.all(
      rows.map((row) =>
        database
          .select()
          .from(storeConnectionApps)
          .where(eq(storeConnectionApps.connectionId, row.id)),
      ),
    )
  ).flat();
  const byConnection = new Map<string, StoreConnectionAppSummary[]>();
  for (const mapping of mappingRows) {
    const list = byConnection.get(mapping.connectionId) ?? [];
    list.push({
      id: mapping.id,
      appId: mapping.appId,
      remoteAppId: mapping.remoteAppId,
      remoteAppName: mapping.remoteAppName,
      platform: mapping.platform,
    });
    byConnection.set(mapping.connectionId, list);
  }
  return rows.map((row) => summary(row, byConnection.get(row.id) ?? []));
}

export async function getStoreConnection(
  userId: string,
  connectionId: string,
): Promise<StoreConnectionSummary> {
  const { connection } = await requireStoreConnectionAccess(userId, connectionId);
  const database = await db();
  const mappings = await database
    .select()
    .from(storeConnectionApps)
    .where(eq(storeConnectionApps.connectionId, connection.id));
  return summary(
    connection,
    mappings.map((mapping) => ({
      id: mapping.id,
      appId: mapping.appId,
      remoteAppId: mapping.remoteAppId,
      remoteAppName: mapping.remoteAppName,
      platform: mapping.platform,
    })),
  );
}

export async function createStoreConnection(
  user: { id: string; email: string },
  workspaceId: string,
  input: CreateStoreConnectionInput,
): Promise<StoreConnectionSummary> {
  await requireWorkspaceMembership(user.id, workspaceId, ['owner', 'admin']);
  const availability = publishingAvailability(input.storeId);
  if (!availability.enabled) {
    throw new ValidationError(availability.reason ?? 'This store integration is disabled.');
  }
  const credentials = validateCredentialShape(input.storeId, input.credentials);
  const encrypted = encryptCredentials(credentials);
  const database = await db();
  const id = createId('con');
  try {
    const rows = await database
      .insert(storeConnections)
      .values({
        id,
        workspaceId,
        storeId: input.storeId,
        name: input.name,
        status: 'disconnected',
        authType: input.storeId === 'apple-app-store' ? 'apple-api-key' : 'google-service-account',
        accountLabel: '',
        scopes: [],
        credentialsCiphertext: encrypted.ciphertext,
        credentialsIv: encrypted.iv,
        credentialsTag: encrypted.tag,
        keyVersion: encrypted.keyVersion,
        createdBy: user.id,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Store connection insert returned no row.');
    await recordAuditEvent({
      actor: actorFromUser(user.id, user.email),
      workspaceId,
      action: 'store_connection.created',
      entityType: 'store_connection',
      entityId: id,
      summary: `Created ${input.storeId} connection "${input.name}".`,
      metadata: {
        storeId: input.storeId,
        authType: row.authType,
        credentialFingerprint: credentialsFingerprint(encrypted.ciphertext),
      },
    });
    return summary(row);
  } catch (error) {
    if (String(error).includes('store_connections_workspace_store_name_unique')) {
      throw new ConflictError('A connection with this name already exists for this store.');
    }
    throw error;
  }
}

export async function updateStoreConnection(
  user: { id: string; email: string },
  connectionId: string,
  raw: unknown,
): Promise<StoreConnectionSummary> {
  const { connection } = await requireStoreConnectionAccess(user.id, connectionId);
  await requireWorkspaceMembership(user.id, connection.workspaceId, ['owner', 'admin']);
  if (connection.status === 'revoked') {
    throw new ConflictError('Revoked connections cannot be edited. Create a new connection.');
  }
  const parsed = updateStoreConnectionSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the connection details.', parsed.error.flatten());
  const updates: Partial<typeof storeConnections.$inferInsert> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.credentials !== undefined) {
    const credentials = validateCredentialShape(connection.storeId, parsed.data.credentials);
    const encrypted = encryptCredentials(credentials);
    updates.credentialsCiphertext = encrypted.ciphertext;
    updates.credentialsIv = encrypted.iv;
    updates.credentialsTag = encrypted.tag;
    updates.keyVersion = encrypted.keyVersion;
    updates.status = 'disconnected';
    updates.verifiedAt = null;
    updates.lastError = null;
  }
  const database = await db();
  const rows = await database
    .update(storeConnections)
    .set(updates)
    .where(eq(storeConnections.id, connectionId))
    .returning();
  const row = rows[0];
  if (!row) throw new AuthorizationError('Store connection not found.');
  await recordAuditEvent({
    actor: actorFromUser(user.id, user.email),
    workspaceId: connection.workspaceId,
    action: parsed.data.credentials ? 'store_connection.rotated' : 'store_connection.renamed',
    entityType: 'store_connection',
    entityId: connectionId,
    summary: parsed.data.credentials
      ? 'Rotated encrypted store credentials.'
      : 'Renamed the store connection.',
    metadata: {
      storeId: connection.storeId,
      ...(parsed.data.credentials
        ? { credentialFingerprint: credentialsFingerprint(row.credentialsCiphertext ?? '') }
        : {}),
    },
  });
  return summary(row);
}

export async function revokeStoreConnection(
  user: { id: string; email: string },
  connectionId: string,
): Promise<StoreConnectionSummary> {
  const { connection } = await requireStoreConnectionAccess(user.id, connectionId);
  await requireWorkspaceMembership(user.id, connection.workspaceId, ['owner', 'admin']);
  if (connection.status === 'revoked') return summary(connection);
  const database = await db();
  const rows = await database
    .update(storeConnections)
    .set({
      status: 'revoked',
      revokedAt: new Date(),
      credentialsCiphertext: null,
      credentialsIv: null,
      credentialsTag: null,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(storeConnections.id, connectionId))
    .returning();
  const row = rows[0];
  if (!row) throw new AuthorizationError('Store connection not found.');
  await recordAuditEvent({
    actor: actorFromUser(user.id, user.email),
    workspaceId: connection.workspaceId,
    action: 'store_connection.revoked',
    entityType: 'store_connection',
    entityId: connectionId,
    summary: 'Revoked the store connection and deleted its encrypted credentials.',
    metadata: { storeId: connection.storeId },
  });
  return summary(row);
}

export async function verifyStoreConnection(
  user: { id: string; email: string },
  connectionId: string,
): Promise<StoreConnectionSummary> {
  const { connection } = await requireStoreConnectionAccess(user.id, connectionId);
  await requireWorkspaceMembership(user.id, connection.workspaceId, ['owner', 'admin']);
  if (connection.status === 'revoked') {
    throw new ValidationError(
      'Revoked connections cannot be verified. Reconnect with new credentials.',
    );
  }
  const database = await db();
  try {
    const credentials = credentialsForConnection(connection);
    const adapter = createStoreAdapter({ connection, credentials });
    const result = await adapter.verify();
    const rows = await database
      .update(storeConnections)
      .set({
        status: 'connected',
        accountLabel: result.accountLabel,
        scopes: result.scopes,
        verifiedAt: new Date(),
        lastError: null,
        updatedAt: new Date(),
      })
      .where(eq(storeConnections.id, connectionId))
      .returning();
    const row = rows[0] ?? connection;
    await recordAuditEvent({
      actor: actorFromUser(user.id, user.email),
      workspaceId: connection.workspaceId,
      action: 'store_connection.verified',
      entityType: 'store_connection',
      entityId: connectionId,
      summary: 'Verified the store connection.',
      metadata: { storeId: connection.storeId, accountLabel: result.accountLabel },
    });
    return summary(row);
  } catch (error) {
    const credentials = safeCredentials(connection);
    const message = redactSecrets(
      error instanceof Error ? error.message : 'Could not verify the store connection.',
      credentials
        ? Object.values(credentials).filter((value): value is string => typeof value === 'string')
        : [],
    );
    await database
      .update(storeConnections)
      .set({ status: 'error', lastError: message, updatedAt: new Date() })
      .where(eq(storeConnections.id, connectionId));
    await recordAuditEvent({
      actor: actorFromUser(user.id, user.email),
      workspaceId: connection.workspaceId,
      action: 'store_connection.verify_failed',
      entityType: 'store_connection',
      entityId: connectionId,
      summary: 'Store connection verification failed.',
      metadata: { storeId: connection.storeId, error: message },
    });
    throw new ValidationError(message);
  }
}

function safeCredentials(connection: StoreConnectionRow): Record<string, unknown> | null {
  try {
    return credentialsForConnection(connection) as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

export async function listRemoteStoreApps(
  userId: string,
  connectionId: string,
): Promise<{ apps: RemoteAppSummary[]; note: string | null }> {
  const { connection } = await requireStoreConnectionAccess(userId, connectionId);
  if (connection.status === 'revoked') throw new ValidationError('This connection is revoked.');
  if (connection.status !== 'connected') {
    throw new ValidationError('Verify this connection before importing remote apps.');
  }
  const adapter = createStoreAdapter({
    connection,
    credentials: credentialsForConnection(connection),
  });
  const apps = await adapter.listApps();
  return {
    apps,
    note:
      connection.storeId === 'google-play'
        ? 'Android Publisher has no supported app-list endpoint. Enter the package name from Play Console to map the app.'
        : null,
  };
}

export async function listRemoteStoreListings(
  userId: string,
  connectionId: string,
  remoteAppId: string,
): Promise<RemoteListingSummary[]> {
  const { connection } = await requireStoreConnectionAccess(userId, connectionId);
  if (connection.status === 'revoked') throw new ValidationError('This connection is revoked.');
  if (connection.status !== 'connected') {
    throw new ValidationError('Verify this connection before importing remote listings.');
  }
  if (!remoteAppId.trim()) throw new ValidationError('Choose a remote app first.');
  const adapter = createStoreAdapter({
    connection,
    credentials: credentialsForConnection(connection),
  });
  return adapter.listListings(remoteAppId);
}

export async function mapStoreConnectionApp(
  user: { id: string; email: string },
  connectionId: string,
  raw: unknown,
): Promise<StoreConnectionAppSummary> {
  const { connection } = await requireStoreConnectionAccess(user.id, connectionId);
  await requireWorkspaceMembership(user.id, connection.workspaceId, ['owner', 'admin']);
  const parsed = mapStoreAppSchema.safeParse(raw);
  if (!parsed.success) throw new ValidationError('Check the app mapping.', parsed.error.flatten());
  const database = await db();
  const appRows = await database
    .select()
    .from(apps)
    .where(and(eq(apps.id, parsed.data.appId), eq(apps.workspaceId, connection.workspaceId)))
    .limit(1);
  const app = appRows[0];
  if (!app) throw new AuthorizationError('Local app not found in this workspace.');
  if (connection.storeId === 'apple-app-store' && app.platform === 'android') {
    throw new ValidationError('Apple connections can only map iOS or universal apps.');
  }
  if (connection.storeId === 'google-play' && app.platform === 'ios') {
    throw new ValidationError('Google Play connections can only map Android or universal apps.');
  }
  const rows = await database
    .insert(storeConnectionApps)
    .values({
      id: createId('sca'),
      connectionId,
      appId: app.id,
      remoteAppId: parsed.data.remoteAppId,
      remoteAppName: parsed.data.remoteAppName,
      platform: app.platform,
      createdBy: user.id,
    })
    .onConflictDoUpdate({
      target: [storeConnectionApps.connectionId, storeConnectionApps.appId],
      set: {
        remoteAppId: parsed.data.remoteAppId,
        remoteAppName: parsed.data.remoteAppName,
        platform: app.platform,
      },
    })
    .returning();
  const row = rows[0];
  if (!row) throw new Error('App mapping insert returned no row.');
  await recordAuditEvent({
    actor: actorFromUser(user.id, user.email),
    workspaceId: connection.workspaceId,
    action: 'store_connection.app_mapped',
    entityType: 'store_connection',
    entityId: connectionId,
    summary: `Mapped local app "${app.name}" to ${parsed.data.remoteAppName}.`,
    metadata: { appId: app.id, remoteAppId: parsed.data.remoteAppId },
  });
  return {
    id: row.id,
    appId: row.appId,
    remoteAppId: row.remoteAppId,
    remoteAppName: row.remoteAppName,
    platform: row.platform,
  };
}

export async function findConnectionApp(
  connectionId: string,
  appId: string,
): Promise<{ remoteAppId: string; remoteAppName: string } | null> {
  const database = await db();
  const rows = await database
    .select()
    .from(storeConnectionApps)
    .where(
      and(eq(storeConnectionApps.connectionId, connectionId), eq(storeConnectionApps.appId, appId)),
    )
    .limit(1);
  const row = rows[0];
  return row ? { remoteAppId: row.remoteAppId, remoteAppName: row.remoteAppName } : null;
}

export async function refreshStoreInventory(
  userId: string,
  connectionId: string,
  listing: RemoteListingRef,
): Promise<RemoteInventory> {
  const { connection } = await requireStoreConnectionAccess(userId, connectionId);
  if (connection.status === 'revoked') throw new ValidationError('This connection is revoked.');
  if (connection.status !== 'connected') {
    throw new ValidationError('Verify this connection before reviewing a listing.');
  }
  const cached = await getCachedInventory(connectionId, listing.remoteAppId, listing.listingId);
  const adapter = createStoreAdapter({
    connection,
    credentials: credentialsForConnection(connection),
    inventory: cached,
  });
  const inventory = await adapter.readInventory(listing);
  const database = await db();
  const now = new Date();
  await database
    .insert(storeListingCache)
    .values({
      id: createId('slc'),
      connectionId,
      remoteAppId: listing.remoteAppId,
      listingId: listing.listingId,
      listingName: listing.listingName,
      remoteAppName: listing.remoteAppName,
      inventory: inventory as unknown as Record<string, unknown>,
      fetchedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        storeListingCache.connectionId,
        storeListingCache.remoteAppId,
        storeListingCache.listingId,
      ],
      set: {
        listingName: listing.listingName,
        remoteAppName: listing.remoteAppName,
        inventory: inventory as unknown as Record<string, unknown>,
        fetchedAt: now,
        updatedAt: now,
      },
    });
  return inventory;
}

export async function getCachedInventory(
  connectionId: string,
  remoteAppId: string,
  listingId: string,
): Promise<RemoteInventory | null> {
  const database = await db();
  const rows = await database
    .select()
    .from(storeListingCache)
    .where(
      and(
        eq(storeListingCache.connectionId, connectionId),
        eq(storeListingCache.remoteAppId, remoteAppId),
        eq(storeListingCache.listingId, listingId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const parsed = remoteInventorySchema.safeParse(row.inventory);
  return parsed.success ? parsed.data : null;
}

export async function persistInventory(
  connectionId: string,
  inventory: RemoteInventory,
): Promise<void> {
  const database = await db();
  const now = new Date();
  await database
    .insert(storeListingCache)
    .values({
      id: createId('slc'),
      connectionId,
      remoteAppId: inventory.remoteAppId,
      listingId: inventory.listingId,
      listingName: inventory.listingName,
      remoteAppName: inventory.remoteAppName,
      inventory: inventory as unknown as Record<string, unknown>,
      fetchedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        storeListingCache.connectionId,
        storeListingCache.remoteAppId,
        storeListingCache.listingId,
      ],
      set: {
        listingName: inventory.listingName,
        remoteAppName: inventory.remoteAppName,
        inventory: inventory as unknown as Record<string, unknown>,
        fetchedAt: now,
        updatedAt: now,
      },
    });
}
