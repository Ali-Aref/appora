import { describe, expect, it } from 'vitest';
import {
  createArtboard,
  createEmptyDocument,
  makeText,
  solid,
  type DesignDocument,
} from '@appora/design-document';
import { defaultLocaleDefinition } from '@appora/localization-core';
import { APPLE_APP_STORE_2026_12, GOOGLE_PLAY_2026_12, getStoreTarget } from '@appora/store-specs';
import {
  buildExportPlan,
  buildManifest,
  createZipBytes,
  paintHasAlpha,
  sanitizeFilename,
  validateExportInput,
  type ExportSnapshot,
  type ExportTargetSnapshot,
} from '../src';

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

const applePhone = target('apple:iphone-dynamic-island-medium');
const appleIpad = target('apple:ipad-13');
const googlePhone = target('google:phone');
const googleTablet = target('google:tablet');

function documentWithScreens(
  count: number,
  size: { width: number; height: number } = { width: 1179, height: 2556 },
): DesignDocument {
  const base = createEmptyDocument('Export test');
  const artboards = Array.from({ length: count }, (_, index) =>
    createArtboard({
      name: `Screen ${index + 1}`,
      width: size.width,
      height: size.height,
      background: solid('#0B1020'),
    }),
  );
  artboards[0]!.devicePresetId = 'iphone-61';
  return {
    ...base,
    artboards,
    captureSlots: artboards.map((artboard, index) => ({
      id: `slot_${index}`,
      artboardId: artboard.id,
      name: `Capture ${index + 1}`,
      assetIds: [],
      platform: 'ios' as const,
      family: 'phone' as const,
      required: false,
    })),
  };
}

function snapshot(document: DesignDocument, targetIds: string[]): ExportSnapshot {
  const specs = [APPLE_APP_STORE_2026_12, GOOGLE_PLAY_2026_12];
  return {
    version: 1,
    jobId: 'exp_test',
    workspaceId: 'ws_1',
    projectId: 'prj_1',
    projectName: 'Test project',
    appId: 'app_1',
    appName: 'Test app',
    appPlatform: 'universal',
    releaseId: 'rel_1',
    releaseVersion: '1.0',
    revisionId: 'rev_1',
    revision: 1,
    createdBy: 'usr_1',
    createdAt: '2026-12-05T10:00:00.000Z',
    document,
    assets: [],
    fonts: [],
    request: {
      releaseId: 'rel_1',
      targetIds,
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
    targets: targetIds.map((id) => target(id)),
  };
}

describe('export planning', () => {
  it('orders artboards within each target and uses exact output dimensions', () => {
    const document = documentWithScreens(3);
    const plan = buildExportPlan(snapshot(document, [applePhone.target.id, googlePhone.target.id]));
    expect(plan).toHaveLength(6);
    expect(plan[0]?.path).toBe(
      'apple-app-store/en-US/iphone-dynamic-island-medium/01-screen-1.png',
    );
    expect(plan[0]).toMatchObject({ width: 1179, height: 2556, order: 1 });
    expect(plan[3]?.path).toBe('google-play/en-US/phone/01-screen-1.png');
    expect(plan[3]).toMatchObject({ width: 1080, height: 1920 });
    expect(new Set(plan.map((item) => item.path)).size).toBe(plan.length);
  });

  it('emits a dedicated feature graphic outside the screenshot sequence', () => {
    const document = documentWithScreens(2);
    const feature = createArtboard({
      kind: 'feature-graphic',
      name: 'Feature graphic',
      width: 1024,
      height: 500,
      background: solid('#0B1020'),
    });
    document.artboards.push(feature);
    const input = snapshot(document, [googlePhone.target.id]);
    input.request.includeFeatureGraphic = true;
    const plan = buildExportPlan(input);
    expect(plan.map((item) => item.path)).toEqual([
      'google-play/en-US/phone/01-screen-1.png',
      'google-play/en-US/phone/02-screen-2.png',
      'google-play/en-US/feature-graphic.png',
    ]);
    expect(plan.at(-1)).toMatchObject({ kind: 'feature-graphic', width: 1024, height: 500 });
  });

  it('sanitizes filenames consistently', () => {
    expect(sanitizeFilename('Über  Screen / 01')).toBe('uber-screen-01');
    expect(sanitizeFilename('   ')).toBe('screen');
    expect(sanitizeFilename('Feature graphic', 'feature')).toBe('feature-graphic');
  });
});

describe('export validation', () => {
  it('blocks unsupported dimensions, screenshot counts and transparency', () => {
    const document = documentWithScreens(1);
    document.artboards[0]!.background = solid('#00000000');
    const result = validateExportInput({
      document,
      assets: [],
      fonts: [],
      request: {
        releaseId: 'rel_1',
        targetIds: [googlePhone.target.id, appleIpad.target.id],
        includeFeatureGraphic: false,
        format: 'auto',
        quality: 90,
        locale: 'en-US',
      },
      targets: [googlePhone, appleIpad],
      specifications: snapshot(document, []).specifications,
      appPlatform: 'universal',
    });
    expect(result.ok).toBe(false);
    expect(result.issues.map((entry) => entry.code)).toEqual(
      expect.arrayContaining([
        'TARGET_SIZE_UNSUPPORTED',
        'TARGET_COUNT_TOO_LOW',
        'TRANSPARENT_BACKGROUND',
      ]),
    );
  });

  it('warns about resampling, text overflow and starter captures without blocking', () => {
    const document = documentWithScreens(2, { width: 1290, height: 2796 });
    const text = {
      id: 'layer_text',
      name: 'Overflowing headline',
      type: 'text' as const,
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 20, y: 20, rotation: 0, scaleX: 1, scaleY: 1 },
      text: 'A very long headline that cannot possibly fit into this small fixed text box without wrapping many times.',
      fontFamily: 'Inter',
      fontWeight: 600,
      fontSize: 64,
      lineHeight: 1.15,
      letterSpacing: 0,
      color: '#FFFFFF',
      align: 'start' as const,
      direction: 'auto' as const,
      width: 300,
      height: 70,
      overflow: 'visible' as const,
      padding: 0,
    };
    document.artboards[0]!.layers.push(text);
    const result = validateExportInput({
      document,
      assets: [
        {
          id: 'asset_starter',
          kind: 'starter',
          storageKey: 'ws/starter.png',
          mimeType: 'image/png',
          width: 1179,
          height: 2556,
          byteSize: 100,
          sha256: 'abc',
          originalName: 'starter.png',
        },
      ],
      fonts: [],
      request: {
        releaseId: 'rel_1',
        targetIds: [applePhone.target.id],
        includeFeatureGraphic: false,
        format: 'auto',
        quality: 90,
        locale: 'en-US',
      },
      targets: [applePhone],
      specifications: snapshot(document, []).specifications,
      appPlatform: 'ios',
    });
    expect(result.ok).toBe(true);
    expect(result.issues.map((entry) => entry.code)).toEqual(
      expect.arrayContaining(['TARGET_SIZE_RESAMPLED', 'TEXT_OVERFLOW', 'STARTER_CAPTURE']),
    );
  });

  it('ignores deselected artboards when reporting blockers', () => {
    const document = documentWithScreens(2);
    document.artboards[1]!.background = solid('#00000000');
    document.artboards[1]!.width = 1000;
    document.artboards[1]!.height = 1000;
    const result = validateExportInput({
      document,
      assets: [],
      fonts: [],
      request: {
        releaseId: 'rel_1',
        targetIds: [applePhone.target.id],
        artboardIds: [document.artboards[0]!.id],
        includeFeatureGraphic: false,
        format: 'auto',
        quality: 90,
        locale: 'en-US',
      },
      targets: [applePhone],
      specifications: snapshot(document, []).specifications,
      appPlatform: 'ios',
    });
    expect(result.ok).toBe(true);
    expect(result.fileCount).toBe(1);
  });

  it('requires a correctly sized, opaque Google Play feature graphic when requested', () => {
    const document = documentWithScreens(2);
    document.artboards.push(
      createArtboard({
        kind: 'feature-graphic',
        name: 'Wrong feature',
        width: 1200,
        height: 500,
        background: solid('#00000000'),
      }),
    );
    const result = validateExportInput({
      document,
      assets: [],
      fonts: [],
      request: {
        releaseId: 'rel_1',
        targetIds: [googlePhone.target.id, googleTablet.target.id],
        includeFeatureGraphic: true,
        format: 'jpeg',
        quality: 85,
        locale: 'en-US',
      },
      targets: [googlePhone, googleTablet],
      specifications: snapshot(document, []).specifications,
      appPlatform: 'android',
    });
    expect(result.ok).toBe(false);
    expect(result.issues.map((entry) => entry.code)).toEqual(
      expect.arrayContaining(['FEATURE_GRAPHIC_SIZE', 'FEATURE_GRAPHIC_TRANSPARENCY']),
    );
  });
});

describe('manifest and zip', () => {
  it('produces a deterministic manifest with checksums and order', () => {
    const document = documentWithScreens(2);
    const input = snapshot(document, [applePhone.target.id]);
    const plan = buildExportPlan(input);
    const files = plan.map((item, index) => ({
      path: item.path,
      order: item.order,
      bytes: 10 + index,
      checksum: `hash-${index}`,
      width: item.width,
      height: item.height,
      format: item.format,
    }));
    const manifest = buildManifest(input, plan, files, '0.1.0');
    expect(manifest.files.map((file) => file.order)).toEqual([1, 2]);
    expect(manifest.files[0]?.sha256).toBe('hash-0');
    expect(manifest.specifications[0]?.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('detects alpha in paint colours', () => {
    expect(paintHasAlpha(solid('#00000000'))).toBe(true);
    expect(paintHasAlpha(solid('#000000'))).toBe(false);
    expect(paintHasAlpha(solid('rgba(0,0,0,0.5)'))).toBe(true);
    expect(
      paintHasAlpha({
        type: 'linear-gradient',
        from: [0, 0],
        to: [1, 1],
        stops: [
          { offset: 0, color: '#000000' },
          { offset: 1, color: '#ffffff80' },
        ],
      }),
    ).toBe(true);
    expect(
      paintHasAlpha({
        type: 'mesh-gradient',
        background: '#000000',
        points: [{ x: 0.5, y: 0.5, color: '#ffffff80', radius: 0.6 }],
      }),
    ).toBe(true);
    expect(
      paintHasAlpha({
        type: 'pattern',
        kind: 'dots',
        background: '#000000',
        color: '#FFFFFF',
        size: 8,
        spacing: 32,
        thickness: 2,
        opacity: 0.4,
      }),
    ).toBe(false);
  });

  it('writes files in the supplied order', () => {
    const encoder = new TextEncoder();
    const zip = createZipBytes([
      { name: 'a.txt', data: encoder.encode('a') },
      { name: 'b.txt', data: encoder.encode('b') },
    ]);
    expect(new TextDecoder().decode(zip.slice(0, 4))).toBe('PK\u0003\u0004');
    expect(zip.length).toBeGreaterThan(30);
  });
});

describe('localized export planning and validation', () => {
  function localizedScreens(): DesignDocument {
    const document = documentWithScreens(6, { width: 1290, height: 2796 });
    document.artboards[0]!.layers.push(
      makeText('text_headline', 'Headline', {
        stringId: 'headline',
        text: 'Your app, beautifully presented.',
        width: 900,
        height: 160,
        fontSize: 72,
      }),
    );
    document.localization = {
      sourceLocale: 'en-US',
      locales: [
        defaultLocaleDefinition('en-US'),
        defaultLocaleDefinition('de-DE'),
        defaultLocaleDefinition('fa-IR'),
      ],
      glossary: [],
      fallback: 'source',
    };
    document.strings = [
      {
        id: 'str_de',
        key: 'headline',
        value: 'Deine App, wunderschön präsentiert.',
        locale: 'de-DE',
        direction: 'ltr',
        status: 'reviewed',
      },
      {
        id: 'str_fa',
        key: 'headline',
        value: 'برنامه شما، زیبا ارائه شده است.',
        locale: 'fa-IR',
        direction: 'rtl',
        status: 'reviewed',
      },
    ];
    return document;
  }

  it('renders six artboards for three devices and three locales into 54 unique paths', () => {
    const document = localizedScreens();
    const input = snapshot(document, [
      applePhone.target.id,
      googlePhone.target.id,
      googleTablet.target.id,
    ]);
    input.request.locales = ['en-US', 'de-DE', 'fa-IR'];
    const plan = buildExportPlan(input);
    expect(plan).toHaveLength(54);
    expect(new Set(plan.map((item) => item.path)).size).toBe(54);
    expect(plan[0]).toMatchObject({
      order: 1,
      locale: 'en-US',
      storeLocale: 'en-US',
      artboardIndex: 0,
      targetId: applePhone.target.id,
    });
    expect(plan[6]).toMatchObject({ locale: 'de-DE', storeLocale: 'de-DE' });
    expect(plan[12]).toMatchObject({ locale: 'fa-IR', storeLocale: 'fa-IR' });
    expect(plan.some((item) => item.path.startsWith('apple-app-store/de-DE/'))).toBe(true);
    expect(plan.some((item) => item.path.startsWith('google-play/fa-IR/'))).toBe(true);
  });

  it('uses store-specific locale mappings in the physical folder', () => {
    const document = localizedScreens();
    const mapping = document.localization.locales.find((locale) => locale.id === 'de-DE')!;
    mapping.storeLocales = { 'apple-app-store': 'de-DE', 'google-play': 'de-DE' };
    const input = snapshot(document, [applePhone.target.id]);
    input.request.locales = ['de-DE'];
    const plan = buildExportPlan(input);
    expect(plan[0]?.path).toBe(
      'apple-app-store/de-DE/iphone-dynamic-island-medium/01-screen-1.png',
    );
  });

  it('warns about missing translations and blocks missing required localized captures', () => {
    const document = localizedScreens();
    document.strings = document.strings.filter((row) => row.locale !== 'de-DE');
    document.captureSlots.push({
      id: 'slot_de_required',
      artboardId: document.artboards[0]!.id,
      name: 'German dashboard',
      assetIds: [],
      platform: 'universal',
      locale: 'de-DE',
      required: true,
    });
    const input = snapshot(document, [applePhone.target.id, googlePhone.target.id]);
    input.request.locales = ['de-DE'];
    const result = validateExportInput({
      document,
      assets: [],
      fonts: [],
      request: input.request,
      targets: input.targets,
      specifications: input.specifications,
      appPlatform: 'universal',
    });
    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['TRANSLATION_MISSING', 'CAPTURE_MISSING']),
    );
  });
});
