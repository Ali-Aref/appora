import { NextResponse } from 'next/server';
import { mkdir } from 'node:fs/promises';
import { SCHEMA_VERSION } from '@appora/design-document';
import { RENDERER_VERSION } from '@appora/renderer';
import { sql } from 'drizzle-orm';
import { env, serviceStatus } from '@/lib/env';
import { appDataDir, db } from '@/lib/server/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function databaseCheck(): Promise<'ok' | 'error'> {
  try {
    const database = await db();
    await database.execute(sql`select 1`);
    return 'ok';
  } catch {
    return 'error';
  }
}

async function storageCheck(): Promise<'ok' | 'error'> {
  try {
    await mkdir(appDataDir(), { recursive: true, mode: 0o700 });
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function GET() {
  const [database, storage] = await Promise.all([databaseCheck(), storageCheck()]);
  const healthy = database === 'ok' && storage === 'ok';
  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      service: 'appora-web',
      environment: env.NODE_ENV,
      renderer: {
        name: 'shared-canvas',
        version: RENDERER_VERSION,
      },
      schemaVersion: SCHEMA_VERSION,
      services: serviceStatus(),
      checks: { database, storage },
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
