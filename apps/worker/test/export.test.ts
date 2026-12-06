import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createArtboard,
  createEmptyDocument,
  makeShape,
  makeText,
  solid,
} from '@appora/design-document';
import { defaultLocaleDefinition } from '@appora/localization-core';
import { APPLE_APP_STORE_2026_12, GOOGLE_PLAY_2026_12, getStoreTarget } from '@appora/store-specs';
import type { ExportSnapshot, ExportTargetSnapshot } from '@appora/export-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exportJobDir } from '../src/paths';
import { runExportJob } from '../src/export-runner';
import { closeRenderer } from '../src/render';

let dataDir: string;

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'appora-export-test-'));
  process.env.APPORA_DATA_DIR = dataDir;
});

afterAll(async () => {
  await closeRenderer();
});

function target(id: string): ExportTargetSnapshot {
  const resolved = getStoreTarget(id);
  if (!resolved) throw new Error(`Unknown target ${id}`);
  const specification =
    resolved.storeId === 'apple-app-store' ? APPLE_APP_STORE_2026_12 : GOOGLE_PLAY_2026_12;
  return {
    target: resolved,
    specificationId: specification.id,
    specificationVersion: specification.version,
    storeName: specification.name,
  };
}

function makeSnapshot(): ExportSnapshot {
  const document = createEmptyDocument('Worker export');
  document.artboards = [
    createArtboard({
      name: 'Dashboard',
      width: 1179,
      height: 2556,
      background: solid('#0B1020'),
    }),
  ];
  document.artboards[0]!.layers = [
    makeShape('layer_card', 'Card', {
      width: 900,
      height: 600,
      fill: solid('#FFFFFF'),
      transform: { x: 140, y: 900, rotation: 0, scaleX: 1, scaleY: 1 },
    }),
  ];
  const specs = [APPLE_APP_STORE_2026_12, GOOGLE_PLAY_2026_12];
  return {
    version: 1,
    jobId: 'exp_worker_test',
    workspaceId: 'ws_1',
    projectId: 'prj_1',
    projectName: 'Worker export',
    appId: 'app_1',
    appName: 'Worker app',
    appPlatform: 'universal',
    releaseId: 'rel_1',
    releaseVersion: '1.0',
    revisionId: 'rev_1',
    revision: 3,
    createdBy: 'usr_1',
    createdAt: '2026-12-05T10:00:00.000Z',
    document,
    assets: [],
    fonts: [],
    request: {
      releaseId: 'rel_1',
      targetIds: ['apple:iphone-dynamic-island-medium'],
      includeFeatureGraphic: false,
      format: 'auto',
      quality: 90,
      locale: 'en-US',
    },
    specifications: specs.map((spec) => ({
      id: spec.id,
      storeId: spec.storeId,
      name: spec.name,
      version: spec.version,
      verifiedAt: spec.verifiedAt,
    })),
    targets: [target('apple:iphone-dynamic-island-medium')],
  };
}

function entryCount(zip: Buffer): number {
  return zip.readUInt16LE(zip.length - 12);
}

describe('export runner', () => {
  it('renders exact dimensions, validates decoded output and writes a deterministic ZIP with a manifest', async () => {
    const snapshot = makeSnapshot();
    const result = await runExportJob(snapshot.jobId, { snapshot });
    expect(result.status).toBe('completed');
    expect(result.files).toHaveLength(1);
    expect(result.files[0]).toMatchObject({
      path: 'apple-app-store/en-US/iphone-dynamic-island-medium/01-dashboard.png',
      width: 1179,
      height: 2556,
      format: 'png',
    });
    expect(result.manifest?.files).toHaveLength(1);
    expect(result.manifest?.files[0]?.sha256).toBe(result.files[0]?.checksum);

    const zip = await readFile(join(exportJobDir(snapshot.jobId), 'export.zip'));
    expect(entryCount(zip)).toBe(2);
    expect(zip.includes(Buffer.from('manifest.json'))).toBe(true);
    expect(zip.includes(Buffer.from(result.files[0]!.path))).toBe(true);

    const retry = await runExportJob(snapshot.jobId, { snapshot });
    expect(retry.status).toBe('completed');
    expect(retry.zipChecksum).toBe(result.zipChecksum);
    expect(entryCount(await readFile(join(exportJobDir(snapshot.jobId), 'export.zip')))).toBe(2);
  });

  it('does not publish a partial ZIP when a cancel marker is present', async () => {
    const snapshot = makeSnapshot();
    const jobId = 'exp_worker_cancel';
    await mkdir(exportJobDir(jobId), { recursive: true });
    await writeFile(join(exportJobDir(jobId), 'cancel'), 'cancel\n');
    const result = await runExportJob(jobId, { snapshot: { ...snapshot, jobId } });
    expect(result.status).toBe('cancelled');
    expect(result.files).toHaveLength(0);
    await expect(readFile(join(exportJobDir(jobId), 'export.zip'))).rejects.toThrow();
  });

  it('renders device × locale combinations with translated RTL text and mapped folders', async () => {
    const snapshot = makeSnapshot();
    const jobId = 'exp_worker_localized';
    const document = snapshot.document;
    document.localization = {
      sourceLocale: 'en-US',
      locales: [defaultLocaleDefinition('en-US'), defaultLocaleDefinition('fa-IR')],
      glossary: [],
      fallback: 'source',
    };
    document.artboards[0]!.layers.push(
      makeText('text_headline', 'Headline', {
        stringId: 'headline',
        text: 'Your app, beautifully presented.',
        width: 900,
        height: 300,
        fontSize: 72,
        fontFamily: 'Noto Sans Arabic',
      }),
    );
    document.strings = [
      {
        id: 'str_fa',
        key: 'headline',
        value: 'برنامه شما، زیبا ارائه شده است.',
        locale: 'fa-IR',
        direction: 'rtl',
        status: 'reviewed',
      },
    ];
    const result = await runExportJob(jobId, {
      snapshot: {
        ...snapshot,
        jobId,
        document,
        request: { ...snapshot.request, locales: ['en-US', 'fa-IR'] },
      },
    });
    expect(result.status).toBe('completed');
    expect(result.files).toHaveLength(2);
    expect(result.files.map((file) => file.path)).toEqual([
      'apple-app-store/en-US/iphone-dynamic-island-medium/01-dashboard.png',
      'apple-app-store/fa-IR/iphone-dynamic-island-medium/01-dashboard.png',
    ]);
    expect(result.manifest?.files.map((file) => file.locale)).toEqual(['en-US', 'fa-IR']);
  });

  it('reuses a matching baseline output and validates its checksum', async () => {
    const baselineSnapshot = { ...makeSnapshot(), jobId: 'exp_worker_reuse_baseline' };
    const baseline = await runExportJob(baselineSnapshot.jobId, { snapshot: baselineSnapshot });
    expect(baseline.status).toBe('completed');
    const file = baseline.files[0]!;

    const nextSnapshot: ExportSnapshot = {
      ...makeSnapshot(),
      jobId: 'exp_worker_reuse_next',
      reuse: [
        {
          path: file.path,
          baselineJobId: baselineSnapshot.jobId,
          checksum: file.checksum,
          bytes: file.bytes,
          format: file.format,
          width: file.width,
          height: file.height,
        },
      ],
    };
    const reused = await runExportJob(nextSnapshot.jobId, { snapshot: nextSnapshot });
    expect(reused.status).toBe('completed');
    expect(reused.files[0]?.reused).toBe(true);
    expect(reused.files[0]?.checksum).toBe(file.checksum);
    expect(reused.manifest?.files[0]?.reused).toBe(true);

    const tampered: ExportSnapshot = {
      ...nextSnapshot,
      jobId: 'exp_worker_reuse_tampered',
      reuse: [{ ...nextSnapshot.reuse![0]!, checksum: '0'.repeat(64) }],
    };
    const rendered = await runExportJob(tampered.jobId, { snapshot: tampered });
    expect(rendered.status).toBe('completed');
    expect(rendered.files[0]?.reused).toBeUndefined();
  });
});
