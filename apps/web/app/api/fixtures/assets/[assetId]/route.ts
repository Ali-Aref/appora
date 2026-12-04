import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { NextResponse } from 'next/server';
import { getFixtureAsset } from '@appora/test-fixtures';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function fixtureAssetDir(): string {
  const candidates = [
    resolve(process.cwd(), 'packages/test-fixtures/assets'),
    resolve(process.cwd(), '../../packages/test-fixtures/assets'),
    resolve(process.cwd(), '../../../packages/test-fixtures/assets'),
  ];
  const found = candidates.find((candidate) =>
    existsSync(join(candidate, 'capture-phone-dashboard.png')),
  );
  if (!found) {
    throw new Error(`Fixture asset directory not found. Checked: ${candidates.join(', ')}`);
  }
  return found;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await params;
  const asset = getFixtureAsset(assetId);
  if (!asset) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'Fixture asset not found.' } }, { status: 404 });
  }

  try {
    const bytes = await readFile(join(fixtureAssetDir(), asset.file));
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': asset.mimeType,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('[fixtures] failed to read asset', assetId, error);
    return NextResponse.json(
      { error: { code: 'ASSET_UNAVAILABLE', message: 'Fixture asset is not available on disk.' } },
      { status: 500 },
    );
  }
}
