import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, describe, expect, it } from 'vitest';
import { migrationStatements } from '../src/runner';
import * as schema from '../src/schema';
import { aiConsents, aiUsageEvents, apps, projects, users, workspaces } from '../src/schema';

const client = new PGlite();
const db = drizzle(client, { schema });

afterAll(async () => {
  await client.close();
});

describe('database migrations and schema', () => {
  it('applies migrations idempotently', async () => {
    await migrationStatements(db as never);
    await migrationStatements(db as never);
    const result = await client.query<{ version: number }>('SELECT version FROM schema_migrations');
    expect(result.rows.map((row) => row.version)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('enforces relationships and reads rows back', async () => {
    await db.insert(users).values({
      id: 'usr_test',
      email: 'test@example.com',
      name: 'Test User',
      passwordHash: 'hash',
    });
    await db.insert(workspaces).values({ id: 'ws_test', name: 'Test', ownerId: 'usr_test' });
    await db.insert(schema.workspaceMembers).values({
      workspaceId: 'ws_test',
      userId: 'usr_test',
      role: 'owner',
    });
    await db.insert(apps).values({
      id: 'app_test',
      workspaceId: 'ws_test',
      name: 'Atlas',
      createdBy: 'usr_test',
    });
    await db.insert(projects).values({
      id: 'prj_test',
      workspaceId: 'ws_test',
      appId: 'app_test',
      name: 'Launch',
      createdBy: 'usr_test',
    });

    const rows = await db.select().from(projects).where(eq(projects.id, 'prj_test'));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('Launch');
  });

  it('rejects duplicate app names in a workspace', async () => {
    await expect(
      db.insert(apps).values({
        id: 'app_duplicate',
        workspaceId: 'ws_test',
        name: 'Atlas',
        createdBy: 'usr_test',
      }),
    ).rejects.toThrow();
  });

  it('stores consent once per workspace member and records AI usage', async () => {
    await db.insert(aiConsents).values({
      id: 'aic_test',
      workspaceId: 'ws_test',
      userId: 'usr_test',
      policyVersion: '2026-12-01',
      scopes: ['headlines', 'translation'],
    });
    await expect(
      db.insert(aiConsents).values({
        id: 'aic_duplicate',
        workspaceId: 'ws_test',
        userId: 'usr_test',
        policyVersion: '2026-12-01',
        scopes: [],
      }),
    ).rejects.toThrow();

    await db.insert(aiUsageEvents).values({
      id: 'aiu_test',
      workspaceId: 'ws_test',
      userId: 'usr_test',
      feature: 'headlines',
      provider: 'appora-local',
      model: 'deterministic-v1',
      status: 'success',
      promptTokens: 12,
      completionTokens: 8,
    });
    const usage = await db.select().from(aiUsageEvents).where(eq(aiUsageEvents.id, 'aiu_test'));
    expect(usage[0]).toMatchObject({ status: 'success', promptTokens: 12, feature: 'headlines' });
  });
});
