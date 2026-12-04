import { sql } from 'drizzle-orm';
import type { Database } from './client';
import { migrations } from './migrations';

/**
 * Executes append-only migrations in order, recording versions in
 * schema_migrations. Safe to call multiple times.
 */
export async function migrationStatements(db: Database): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version integer PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const result = await db.execute<{ version: number }>(sql`SELECT version FROM schema_migrations`);
  const applied = new Set(result.rows.map((row) => Number(row.version)));

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    const statements = migration.sql
      .split(';')
      .map((statement) => statement.trim())
      .filter(Boolean);
    for (const statement of statements) {
      await db.execute(sql.raw(statement));
    }
    await db.execute(
      sql`INSERT INTO schema_migrations (version) VALUES (${migration.version}) ON CONFLICT DO NOTHING`,
    );
  }
}
