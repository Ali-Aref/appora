import { describe, expect, it } from 'vitest';
import { createEmptyDocument, type CaptureSlot } from '@appora/design-document';
import {
  captureSlotsForArtboard,
  missingCaptureWarnings,
  resolveSemanticCapture,
} from '../src/captures';

function slot(overrides: Partial<CaptureSlot> & Pick<CaptureSlot, 'id' | 'name'>): CaptureSlot {
  return {
    assetIds: [],
    platform: 'universal',
    ...overrides,
  };
}

function documentWithSlots(slots: CaptureSlot[]) {
  const document = createEmptyDocument();
  document.captureSlots.push(...slots);
  return document;
}

describe('semantic capture mapping', () => {
  it('collects direct and legacy inferred slots for an artboard', () => {
    const document = documentWithSlots([]);
    const artboardId = document.artboards[0]!.id;
    document.captureSlots.push(
      slot({ id: 'direct', name: 'Direct', artboardId }),
      slot({ id: 'legacy', name: 'Legacy', deviceId: 'phone-pro-67' }),
      slot({ id: 'other', name: 'Other', artboardId: 'ab_other' }),
    );
    document.artboards[0]!.layers.push({
      id: 'device_1',
      name: 'Phone',
      type: 'device',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
      deviceId: 'phone-pro-67',
      deviceVersion: 1,
      captureAssetId: 'capture',
      width: 300,
      orientation: 'portrait',
      fit: 'cover',
      showShadow: true,
    });
    const ids = captureSlotsForArtboard(document, document.artboards[0]!).map((item) => item.id);
    expect(ids.sort()).toEqual(['direct', 'legacy']);
  });

  it('matches platform, family and locale without cross-platform fallback', () => {
    const document = documentWithSlots([
      slot({
        id: 'ios_phone',
        name: 'iOS phone',
        platform: 'ios',
        family: 'phone',
        assetIds: ['ios-capture'],
      }),
      slot({
        id: 'android_phone',
        name: 'Android phone',
        platform: 'android',
        family: 'phone',
        assetIds: ['android-capture'],
      }),
    ]);
    const artboard = document.artboards[0]!;

    expect(
      resolveSemanticCapture(document, artboard, { platform: 'android', family: 'phone' }),
    ).toMatchObject({ status: 'matched', assetId: 'android-capture' });
    expect(
      resolveSemanticCapture(document, artboard, { platform: 'ios', family: 'phone' }),
    ).toMatchObject({ status: 'matched', assetId: 'ios-capture' });

    // No Android tablet slot exists; never silently reuse the Android phone.
    const tablet = resolveSemanticCapture(document, artboard, {
      platform: 'android',
      family: 'tablet',
    });
    expect(tablet.status).toBe('missing');
  });

  it('prefers an exact locale over the base slot', () => {
    const document = documentWithSlots([
      slot({ id: 'base', name: 'Base', platform: 'ios', assetIds: ['en'] }),
      slot({ id: 'de', name: 'German', platform: 'ios', locale: 'de-DE', assetIds: ['de'] }),
    ]);
    expect(
      resolveSemanticCapture(document, document.artboards[0]!, {
        platform: 'ios',
        locale: 'de-DE',
      }).assetId,
    ).toBe('de');
    expect(
      resolveSemanticCapture(document, document.artboards[0]!, {
        platform: 'ios',
        locale: 'fr-FR',
      }).assetId,
    ).toBe('en');
  });

  it('reports an unassigned slot instead of pretending it is matched', () => {
    const document = documentWithSlots([
      slot({ id: 'empty', name: 'Empty', platform: 'android', family: 'tablet', assetIds: [] }),
    ]);
    const resolution = resolveSemanticCapture(document, document.artboards[0]!, {
      platform: 'android',
      family: 'tablet',
    });
    expect(resolution.status).toBe('unassigned');
    expect(resolution.message).toMatch(/no capture assigned/);
  });

  it('warns for required missing or empty slots only', () => {
    const document = documentWithSlots([
      slot({
        id: 'required_missing',
        name: 'Android tablet required',
        platform: 'android',
        family: 'tablet',
        required: true,
      }),
      slot({ id: 'optional_missing', name: 'Optional', platform: 'ios', family: 'phone' }),
    ]);
    const warnings = missingCaptureWarnings(document);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.code).toBe('CAPTURE_SLOT_EMPTY');

    document.captureSlots[0]!.assetIds = ['capture'];
    expect(missingCaptureWarnings(document)).toHaveLength(0);
  });
});
