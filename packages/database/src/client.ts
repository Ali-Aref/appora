import { PGlite } from '@electric-sql/pglite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { migrationStatements } from './runner';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

export type DatabaseOptions = {
  /** PostgreSQL connection string. When omitted, a local PGlite database is used. */
  databaseUrl?: string;
  /** Directory for the local PGlite database when no databaseUrl is supplied. */
  dataDir?: string;
};

type DatabaseHandle = {
  db: Database;
  close: () => Promise<void>;
};

const globalForDatabase = globalThis as typeof globalThis & {
  __apporaDatabase?: Promise<DatabaseHandle>;
};

function postgresHandle(databaseUrl: string): DatabaseHandle {
  const pool = new Pool({ connectionString: databaseUrl, max: 10 });
  const db = drizzlePostgres(pool, { schema }) as unknown as Database;
  return {
    db,
    close: async () => {
      await pool.end();
    },
  };
}

function pgliteHandle(dataDir: string): DatabaseHandle {
  if (dataDir !== 'memory://') {
    mkdirSync(dirname(dataDir), { recursive: true, mode: 0o700 });
  }
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema }) as unknown as Database;
  return {
    db,
    close: async () => {
      await client.close();
    },
  };
}

async function initialize(options: DatabaseOptions): Promise<DatabaseHandle> {
  const handle = options.databaseUrl
    ? postgresHandle(options.databaseUrl)
    : pgliteHandle(options.dataDir ?? '.data/pglite');
  await migrationStatements(handle.db);
  return handle;
}

/**
 * Returns the process-wide database. PGlite is a real PostgreSQL-compatible
 * database used for local development and tests; production should set
 * DATABASE_URL to a managed PostgreSQL instance.
 */
export function getDatabase(options: DatabaseOptions = {}): Promise<DatabaseHandle> {
  if (!globalForDatabase.__apporaDatabase) {
    globalForDatabase.__apporaDatabase = initialize(options).catch((error) => {
      globalForDatabase.__apporaDatabase = undefined;
      throw error;
    });
  }
  return globalForDatabase.__apporaDatabase;
}

export async function resetDatabaseForTests(): Promise<void> {
  const existing = globalForDatabase.__apporaDatabase;
  globalForDatabase.__apporaDatabase = undefined;
  if (existing) {
    const handle = await existing.catch(() => null);
    await handle?.close();
  }
}

export { schema };
export * from './schema';
export * from './migrations';
