import { NextResponse } from 'next/server';
import { SCHEMA_VERSION } from '@appora/design-document';
import { RENDERER_VERSION } from '@appora/renderer';
import { env, serviceStatus } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'appora-web',
      environment: env.NODE_ENV,
      renderer: {
        name: 'shared-canvas',
        version: RENDERER_VERSION,
      },
      schemaVersion: SCHEMA_VERSION,
      services: serviceStatus(),
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
