import 'server-only';
import { getDatabase } from '@appora/database';
import path from 'node:path';
import { env } from '@/lib/env';

const dataDir = path.isAbsolute(env.APPORA_DATA_DIR)
  ? env.APPORA_DATA_DIR
  : path.resolve(/* turbopackIgnore: true */ process.cwd(), env.APPORA_DATA_DIR);

let databasePromise: ReturnType<typeof getDatabase> | undefined;

export function database() {
  if (!databasePromise) {
    databasePromise = getDatabase({
      databaseUrl: env.DATABASE_URL,
      dataDir: path.join(dataDir, 'pglite'),
    });
  }
  return databasePromise;
}

export async function db() {
  const handle = await database();
  return handle.db;
}

export function appDataDir(...segments: string[]): string {
  return path.join(dataDir, ...segments);
}
