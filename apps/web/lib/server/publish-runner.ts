import 'server-only';
import { createHash } from 'node:crypto';
import { createId } from '@appora/design-document';
import {
  exportJobs,
  publishJobs,
  publishTargets,
  storeConnections,
  users,
  type PublishJobRow,
} from '@appora/database';
import {
  remoteInventorySchema,
  type AdapterPublishResult,
  type PublishPlan,
  type RemoteInventory,
} from '@appora/publish-core';
import { readZipEntries } from '@appora/export-core';
import { and, eq, inArray } from 'drizzle-orm';
import { env } from '@/lib/env';
import { db } from './db';
import { getObject } from './storage';
import { recordAuditEvent } from './services/audit';
import {
  credentialsForConnection,
  getCachedInventory,
  persistInventory,
} from './services/store-connections';
import { createStoreAdapter } from './publishing/adapters';
import { redactSecrets } from './publishing/credentials';

const inFlight = new Set<string>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();

function redact(error: unknown, secrets: readonly (string | undefined)[]): string {
  const message = error instanceof Error ? error.message : String(error);
  return redactSecrets(message, secrets);
}

function schedule(jobId: string, delayMs: number): void {
  const existing = retryTimers.get(jobId);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(
    () => {
      retryTimers.delete(jobId);
      void runPublishJob(jobId).catch((error: unknown) => {
        console.error('[appora] Publish retry failed', jobId, error);
      });
    },
    Math.max(0, delayMs),
  );
  // A pending publish must keep the Node process alive long enough to finish.
  retryTimers.set(jobId, timer);
}

/** Fire-and-forget queue hand-off; the durable status lives in the database. */
export function enqueuePublish(jobId: string): void {
  if (inFlight.has(jobId)) return;
  schedule(jobId, 25);
}

/** Re-queues jobs whose process stopped mid-flight. */
export async function resumeStalePublishJobs(now = Date.now()): Promise<number> {
  const database = await db();
  const rows = await database
    .select()
    .from(publishJobs)
    .where(eq(publishJobs.status, 'processing'));
  let resumed = 0;
  for (const row of rows) {
    const started = row.startedAt?.getTime() ?? row.updatedAt.getTime();
    if (now - started < env.APPORA_PUBLISH_PROCESSING_TIMEOUT_MS) continue;
    await database
      .update(publishJobs)
      .set({
        status: 'queued',
        error: 'Previous attempt stopped before reporting status; re-queued safely.',
        updatedAt: new Date(),
      })
      .where(and(eq(publishJobs.id, row.id), eq(publishJobs.status, 'processing')));
    enqueuePublish(row.id);
    resumed += 1;
  }
  return resumed;
}

async function archiveFiles(zipKey: string): Promise<Map<string, Uint8Array>> {
  const bytes = await getObject(zipKey);
  const result = readZipEntries(new Uint8Array(bytes), {
    maxTotalBytes: 512 * 1024 * 1024,
    maxEntries: env.APPORA_MAX_EXPORT_FILES + 10,
    maxEntryBytes: 40 * 1024 * 1024,
  });
  return new Map(result.files.map((file) => [file.name, file.data]));
}

function expectedFiles(plan: PublishPlan): Map<string, string> {
  const expected = new Map<string, string>();
  for (const operation of plan.operations) {
    if (operation.file) expected.set(operation.file.path, operation.file.sha256);
  }
  return expected;
}

async function updateTargets(
  jobId: string,
  plan: PublishPlan,
  result: AdapterPublishResult,
  rateLimited: boolean,
): Promise<{ completed: number; failed: number; total: number }> {
  const database = await db();
  const rows = await database.select().from(publishTargets).where(eq(publishTargets.jobId, jobId));
  const resultById = new Map(
    result.operations.map((operation) => [operation.operationId, operation]),
  );
  let completed = 0;
  let failed = 0;
  let total = 0;

  for (const row of rows) {
    const operations = plan.operations.filter(
      (operation) => operation.groupKey === row.groupKey && operation.action !== 'unchanged',
    );
    const groupResults = operations
      .map((operation) => resultById.get(operation.id))
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    const completedOps = groupResults.filter((entry) => entry.status === 'completed').length;
    const failedOps = groupResults.filter((entry) => entry.status === 'failed').length;
    total += operations.length;
    completed += completedOps;
    failed += failedOps;
    const status =
      failedOps > 0
        ? 'failed'
        : rateLimited
          ? 'pending'
          : operations.length === 0 || completedOps === operations.length
            ? 'completed'
            : 'pending';
    const error =
      groupResults.find((entry) => entry.status === 'failed')?.error ??
      (rateLimited ? (result.error ?? 'Rate limited by the store API.') : null);
    const remoteGroup = result.groups.find((group) => group.key === row.groupKey);
    await database
      .update(publishTargets)
      .set({
        status,
        completedOperations: completedOps,
        failedOperations: failedOps,
        error,
        remoteGroupId: remoteGroup?.remoteGroupId ?? row.remoteGroupId,
        startedAt: row.startedAt ?? new Date(),
        completedAt: status === 'completed' || status === 'failed' ? new Date() : null,
      })
      .where(eq(publishTargets.id, row.id));
  }
  return { completed, failed, total };
}

async function finishWithError(
  row: PublishJobRow,
  error: string,
  secrets: readonly (string | undefined)[],
): Promise<void> {
  const database = await db();
  const message = redactSecrets(error, secrets);
  await database
    .update(publishJobs)
    .set({
      status: 'failed',
      error: message,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(publishJobs.id, row.id));
  await database
    .update(publishTargets)
    .set({ status: 'failed', error: message, completedAt: new Date() })
    .where(
      and(
        eq(publishTargets.jobId, row.id),
        inArray(publishTargets.status, ['pending', 'uploading', 'verifying']),
      ),
    );
  await recordAuditEvent({
    actor: null,
    workspaceId: row.workspaceId,
    action: 'publish_job.failed',
    entityType: 'publish_job',
    entityId: row.id,
    summary: 'Publish job failed before completing.',
    metadata: { error: message, planHash: row.planHash },
  });
}

/**
 * Executes one immutable publish plan. The runner owns the lease, reads export
 * bytes from private storage, verifies each SHA-256, loads/decrypts credentials
 * only at execution time, and persists per-target status. It never submits an
 * app for review or changes a release.
 */
export async function runPublishJob(jobId: string): Promise<void> {
  if (inFlight.has(jobId)) return;
  inFlight.add(jobId);
  try {
    const database = await db();
    const [leased] = await database
      .update(publishJobs)
      .set({
        status: 'processing',
        startedAt: new Date(),
        updatedAt: new Date(),
        nextAttemptAt: null,
      })
      .where(and(eq(publishJobs.id, jobId), eq(publishJobs.status, 'queued')))
      .returning();
    if (!leased) return;

    if (leased.cancelRequested) {
      await database
        .update(publishJobs)
        .set({
          status: 'cancelled',
          completedAt: new Date(),
          updatedAt: new Date(),
          error: 'Cancelled before any remote change.',
        })
        .where(eq(publishJobs.id, jobId));
      return;
    }

    const plan = leased.plan;
    const [exportRow] = await database
      .select()
      .from(exportJobs)
      .where(eq(exportJobs.id, leased.exportJobId))
      .limit(1);
    if (!exportRow?.zipKey) {
      await finishWithError(leased, 'The export archive is no longer available.', []);
      return;
    }
    const [connection] = await database
      .select()
      .from(storeConnections)
      .where(eq(storeConnections.id, leased.connectionId))
      .limit(1);
    if (!connection) {
      await finishWithError(leased, 'The store connection no longer exists.', []);
      return;
    }
    if (connection.status !== 'connected') {
      await finishWithError(
        leased,
        'The store connection is no longer verified. Verify or reconnect it and review again.',
        [],
      );
      return;
    }

    let credentials;
    try {
      credentials = credentialsForConnection(connection);
    } catch (error) {
      await finishWithError(leased, redact(error, []), []);
      return;
    }
    const secrets = credentials
      ? Object.values(credentials).filter((value): value is string => typeof value === 'string')
      : [];

    try {
      const [actorRow] = await database
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, leased.createdBy))
        .limit(1);
      const cached = await getCachedInventory(
        leased.connectionId,
        plan.remoteAppId,
        plan.listingId,
      );
      const adapter = createStoreAdapter({ connection, credentials, inventory: cached });
      const archive = await archiveFiles(exportRow.zipKey);
      const expected = expectedFiles(plan);
      const loader = async (path: string): Promise<Uint8Array> => {
        const bytes = archive.get(path);
        if (!bytes) throw new Error(`The export archive is missing ${path}.`);
        const want = expected.get(path);
        if (want) {
          const actual = createHash('sha256').update(bytes).digest('hex');
          if (actual !== want) {
            throw new Error(`The export file ${path} failed its integrity check.`);
          }
        }
        return bytes;
      };

      await database
        .update(publishTargets)
        .set({
          status: 'uploading',
          startedAt: new Date(),
          error: null,
          completedOperations: 0,
          failedOperations: 0,
        })
        .where(eq(publishTargets.jobId, jobId));

      const result = await adapter.publish(plan, loader, {
        onProgress: (progress) => {
          void database
            .update(publishJobs)
            .set({
              progress:
                progress.total === 0
                  ? 100
                  : Math.min(99, Math.round((progress.completed / progress.total) * 100)),
              updatedAt: new Date(),
            })
            .where(eq(publishJobs.id, jobId))
            .catch(() => undefined);
        },
      });

      const { completed, failed, total } = await updateTargets(
        jobId,
        plan,
        result,
        Boolean(result.rateLimited),
      );
      const progress = total === 0 ? 100 : Math.round((completed / total) * 100);

      if (result.groups.length > 0) {
        const inventory: RemoteInventory = {
          storeId: plan.storeId,
          remoteAppId: plan.remoteAppId,
          remoteAppName: plan.remoteAppName,
          listingId: plan.listingId,
          listingName: plan.listingName,
          fetchedAt: new Date().toISOString(),
          groups: result.groups,
        };
        const parsed = remoteInventorySchema.safeParse(inventory);
        if (parsed.success) await persistInventory(leased.connectionId, parsed.data);
      }

      if (leased.cancelRequested) {
        await database
          .update(publishJobs)
          .set({
            status: 'cancelled',
            progress,
            error:
              completed > 0
                ? 'Cancelled after some remote changes completed. Remote rollback is not possible automatically.'
                : 'Cancelled before any remote change completed.',
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(publishJobs.id, jobId));
        return;
      }

      if (result.rateLimited) {
        const nextCount = leased.retryCount + 1;
        const canRetry = nextCount < leased.maxAttempts;
        const retryAfter = Math.max(1, result.retryAfterSeconds ?? 30);
        if (canRetry) {
          await database
            .update(publishJobs)
            .set({
              status: 'queued',
              progress,
              retryCount: nextCount,
              error: `${result.error ?? 'Store rate limit reached.'} Retrying in ${retryAfter}s.`,
              nextAttemptAt: new Date(Date.now() + retryAfter * 1000),
              completedAt: null,
              updatedAt: new Date(),
            })
            .where(eq(publishJobs.id, jobId));
          await recordAuditEvent({
            actor: actorRow ? { id: leased.createdBy, email: actorRow.email } : null,
            workspaceId: leased.workspaceId,
            action: 'publish_job.rate_limited',
            entityType: 'publish_job',
            entityId: jobId,
            summary: `Store rate limit reached; retry ${nextCount}/${leased.maxAttempts} scheduled.`,
            metadata: { retryAfterSeconds: retryAfter, planHash: plan.planHash },
          });
          schedule(jobId, retryAfter * 1000);
          return;
        }
        await database
          .update(publishJobs)
          .set({
            status: 'failed',
            progress,
            retryCount: nextCount,
            error: `${result.error ?? 'Store rate limit reached.'} Automatic retries are exhausted; fix the issue and retry manually.`,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(publishJobs.id, jobId));
        return;
      }

      if (result.error) {
        const status = completed > 0 ? 'partial' : 'failed';
        const message = redact(result.error, secrets);
        await database
          .update(publishJobs)
          .set({
            status,
            progress,
            error:
              status === 'partial'
                ? `${message} ${failed} operation(s) failed. Completed remote changes cannot be rolled back automatically; retry re-reviews the listing.`
                : message,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(publishJobs.id, jobId));
        await recordAuditEvent({
          actor: actorRow ? { id: leased.createdBy, email: actorRow.email } : null,
          workspaceId: leased.workspaceId,
          action: status === 'partial' ? 'publish_job.partial' : 'publish_job.failed',
          entityType: 'publish_job',
          entityId: jobId,
          summary:
            status === 'partial'
              ? 'Publish completed partially; per-target status is available for review.'
              : 'Publish failed before completing.',
          metadata: { error: message, completed, failed, planHash: plan.planHash },
        });
        return;
      }

      await database
        .update(publishJobs)
        .set({
          status: 'completed',
          progress: 100,
          error: null,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(publishJobs.id, jobId));
      await recordAuditEvent({
        actor: actorRow ? { id: leased.createdBy, email: actorRow.email } : null,
        workspaceId: leased.workspaceId,
        action: 'publish_job.completed',
        entityType: 'publish_job',
        entityId: jobId,
        summary: `Published ${completed} reviewed change(s) to ${plan.storeId}.`,
        metadata: {
          planHash: plan.planHash,
          counts: plan.counts,
          reversible: plan.reversible,
          targetGroups: plan.groups.length,
        },
      });
    } catch (error) {
      await finishWithError(leased, redact(error, secrets), secrets);
    }
  } finally {
    inFlight.delete(jobId);
  }
}

/** Used by tests and the demo runner. */
export async function waitForPublishJob(jobId: string, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  const database = await db();
  while (Date.now() < deadline) {
    const [row] = await database
      .select({ status: publishJobs.status })
      .from(publishJobs)
      .where(eq(publishJobs.id, jobId))
      .limit(1);
    if (!row) return;
    if (row.status !== 'queued' && row.status !== 'processing') return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export function publishJobId(prefix = 'pub'): string {
  return createId(prefix);
}
