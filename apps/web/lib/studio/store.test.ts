import { beforeEach, describe, expect, it } from 'vitest';
import { makeShape, makeText, type DeviceLayer, type Layer } from '@appora/design-document';
import { createStudioStore } from './store';

function demoStore() {
  return createStudioStore({ mode: 'demo', fixtureId: 'phone' });
}

describe('studio store', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('adds, selects, undoes and redoes layers', () => {
    const store = demoStore();
    const initial = store.getState().document.artboards[0]!.layers.length;
    store.getState().addLayer(
      makeText('added', 'Added headline', {
        text: 'Added',
        width: 600,
        transform: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
      }),
    );
    expect(store.getState().document.artboards[0]!.layers).toHaveLength(initial + 1);
    expect(store.getState().selectedLayerIds).toHaveLength(1);

    store.getState().undo();
    expect(store.getState().document.artboards[0]!.layers).toHaveLength(initial);
    store.getState().redo();
    expect(store.getState().document.artboards[0]!.layers).toHaveLength(initial + 1);
  });

  it('groups a multi-selection and undoes it as one transaction', () => {
    const store = demoStore();
    const before = store.getState().document.artboards[0]!.layers.length;
    const layers = store.getState().document.artboards[0]!.layers.slice(0, 2);
    store.getState().selectLayers(layers.map((layer) => layer.id));
    store.getState().groupSelected();
    const grouped = store.getState().document.artboards[0]!.layers;
    const groupId = store.getState().selectedLayerIds[0];
    const group = grouped.find((layer) => layer.id === groupId);
    expect(group?.type).toBe('group');
    expect(grouped).toHaveLength(before - 1);

    store.getState().undo();
    expect(
      store.getState().document.artboards[0]!.layers.some((layer) => layer.type === 'group'),
    ).toBe(false);
  });

  it('duplicates, copies, pastes and deletes selections', () => {
    const store = demoStore();
    const before = store.getState().document.artboards[0]!.layers.length;
    const target = store.getState().document.artboards[0]!.layers[0]!;
    store.getState().selectLayer(target.id);
    store.getState().duplicateSelected();
    expect(store.getState().document.artboards[0]!.layers).toHaveLength(before + 1);
    expect(store.getState().selectedLayerIds).toHaveLength(1);

    store.getState().copySelected();
    expect(store.getState().clipboardCount).toBe(1);
    store.getState().pasteClipboard();
    expect(store.getState().clipboardCount).toBe(1);
    store.getState().deleteSelected();
    expect(store.getState().document.artboards[0]!.layers.length).toBeGreaterThan(0);
  });

  it('aligns and distributes selected layers', () => {
    const store = demoStore();
    const layers = store.getState().document.artboards[0]!.layers.slice(0, 3);
    store.getState().selectLayers(layers.map((layer) => layer.id));
    store.getState().alignSelected('left');
    const lefts = store
      .getState()
      .document.artboards[0]!.layers.slice(0, 3)
      .map((layer) => layer.transform.x);
    expect(new Set(lefts).size).toBe(1);
  });

  it('recovers an unsaved local draft', async () => {
    const first = demoStore();
    first
      .getState()
      .addLayer(makeText('draft_layer', 'Draft layer', { text: 'Draft', width: 400 }));
    expect(first.getState().saveState).toBe('unsaved');
    await new Promise((resolve) => setTimeout(resolve, 300));

    const second = demoStore();
    second.getState().checkDraft();
    expect(second.getState().draftAvailable).toBe(true);
    second.getState().restoreDraft();
    expect(
      second.getState().document.artboards[0]!.layers.some((layer) => layer.name === 'Draft layer'),
    ).toBe(true);
    second.getState().discardDraft();
    expect(second.getState().draftAvailable).toBe(false);
  });
});

describe('multi-artboard store', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('adds, duplicates, reorders and deletes a six-screen set with undo', () => {
    const store = demoStore();
    for (let index = 0; index < 5; index += 1) store.getState().addArtboard();
    expect(store.getState().document.artboards).toHaveLength(6);
    expect(store.getState().artboardIndex).toBe(5);

    store.getState().duplicateArtboard(0);
    expect(store.getState().document.artboards).toHaveLength(7);
    expect(store.getState().artboardIndex).toBe(1);

    store.getState().reorderArtboard(1, 'right');
    expect(store.getState().artboardIndex).toBe(2);

    store.getState().deleteArtboard();
    expect(store.getState().document.artboards).toHaveLength(6);
    store.getState().undo();
    expect(store.getState().document.artboards).toHaveLength(7);
  });

  it('duplicates the whole set as a contiguous block', () => {
    const store = demoStore();
    store.getState().addArtboard();
    store.getState().addArtboard();
    store.getState().duplicateSet();
    expect(store.getState().document.artboards).toHaveLength(6);
    expect(store.getState().artboardIndex).toBe(3);
    expect(store.getState().document.artboards[3]?.name).toContain('copy');
  });

  it('maps a capture to one artboard without touching its neighbours', () => {
    const store = demoStore();
    store.getState().addArtboard();
    const [first, second] = store.getState().document.artboards;
    store.getState().mapArtboardCapture(second!.id, 'capture-phone-activity');
    const updated = store.getState().document;
    expect(updated.captureSlots.find((slot) => slot.artboardId === second!.id)?.assetIds).toEqual([
      'capture-phone-activity',
    ]);
    expect(updated.artboards[0]?.id).toBe(first?.id);
    expect(updated.artboards[0]?.layers).toEqual(first?.layers);
  });

  it('configures panorama and stores shared set layers', () => {
    const store = demoStore();
    store.getState().addArtboard();
    store.getState().setPanorama(true);
    expect(store.getState().document.artboards.every((artboard) => artboard.panorama)).toBe(true);

    const artboard = store.getState().document.artboards[0]!;
    store.getState().addSharedLayer(
      makeShape('shared', 'Shared band', {
        width: artboard.width * 2,
        height: 120,
        panorama: true,
      }),
      true,
    );
    const shared = store.getState().document.sharedLayers[0];
    expect(shared).toMatchObject({ name: 'Shared band', panorama: true });
    store.getState().undo();
    expect(store.getState().document.sharedLayers).toHaveLength(0);
  });

  it('switches between editor and fit-all presentation mode', () => {
    const store = demoStore();
    store.getState().setViewMode('presentation');
    expect(store.getState().viewMode).toBe('presentation');
    store.getState().setViewMode('editor');
    expect(store.getState().viewMode).toBe('editor');
  });
});

describe('device presets, variants and semantic captures', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  function firstDevice(store: ReturnType<typeof demoStore>) {
    const walk = (layers: readonly Layer[]): DeviceLayer | undefined => {
      for (const layer of layers) {
        if (layer.type === 'device') return layer;
        if (layer.type === 'group') {
          const found = walk(layer.children);
          if (found) return found;
        }
      }
      return undefined;
    };
    return walk(store.getState().document.artboards[0]!.layers);
  }

  it('adapts the artboard to a preset, reflows constrained layers and keeps captures', () => {
    const store = demoStore();
    const device = firstDevice(store)!;
    const capture = device.captureAssetId;
    store.getState().addLayer(
      makeShape('layout_band', 'Responsive band', {
        width: 600,
        height: 100,
        layout: { horizontal: 'stretch', width: 'fixed' },
      }),
    );
    const bandId = store.getState().selectedLayerIds[0]!;

    store.getState().applyResponsivePreset('android-phone', 'portrait');
    const artboard = store.getState().document.artboards[0]!;
    expect(artboard.width).toBe(1080);
    expect(artboard.height).toBe(2400);
    expect(artboard.devicePresetId).toBe('android-phone');

    const updatedDevice = firstDevice(store)!;
    expect(updatedDevice.deviceId).toBe('android-phone-68');
    expect(updatedDevice.captureAssetId).toBe(capture);

    const band = artboard.layers.find((layer) => layer.id === bandId);
    expect(band?.type).toBe('shape');
    if (band?.type === 'shape') expect(band.width).toBe(600 - (1290 - 1080));
  });

  it('assigns a visual frame without touching the capture binding', () => {
    const store = demoStore();
    const device = firstDevice(store)!;
    const capture = device.captureAssetId;
    store.getState().assignDeviceFrame(device.id, 'phone-pro-67-clay', 'iphone-67');
    const updated = firstDevice(store)!;
    expect(updated.deviceId).toBe('phone-pro-67-clay');
    expect(updated.captureAssetId).toBe(capture);
    expect(updated.presetId).toBe('iphone-67');
  });

  it('adds variants, keeps overrides across master edits and resets to inherited', () => {
    const store = demoStore();
    const variantId = store.getState().addDeviceVariant('ipad-129');
    expect(variantId).toBeTruthy();
    expect(store.getState().activeVariantId).toBe(variantId);

    const layerId = 'text_headline';
    store.getState().setVariantOverride(variantId!, layerId, { fontSize: 72 });
    let variant = store.getState().document.variants[0]!;
    expect(variant.layerPatches[0]?.patch).toMatchObject({ fontSize: 72 });

    store.getState().execute({ type: 'text.style.set', layerId, patch: { fontSize: 60 } });
    variant = store.getState().document.variants[0]!;
    expect(variant.layerPatches[0]?.patch).toMatchObject({ fontSize: 72 });

    store.getState().resetVariantOverride(variantId!, layerId, ['fontSize']);
    expect(store.getState().document.variants[0]?.layerPatches).toHaveLength(0);

    store.getState().removeDeviceVariant(variantId!);
    expect(store.getState().document.variants).toHaveLength(0);
    expect(store.getState().activeVariantId).toBeNull();
  });

  it('maps semantic captures by platform and family and flags required slots', () => {
    const store = demoStore();
    const artboard = store.getState().document.artboards[0]!;
    store
      .getState()
      .mapSemanticCapture(
        artboard.id,
        { platform: 'android', family: 'tablet', required: true },
        'capture-tablet-dashboard',
      );
    const slot = store
      .getState()
      .document.captureSlots.find(
        (item) => item.platform === 'android' && item.family === 'tablet',
      );
    expect(slot?.assetIds).toEqual(['capture-tablet-dashboard']);
    expect(slot?.required).toBe(true);

    store.getState().assignCaptureSlot(slot!.id, 'capture-phone-activity');
    expect(
      store.getState().document.captureSlots.find((item) => item.id === slot!.id)?.assetIds,
    ).toEqual(['capture-phone-activity']);

    store.getState().removeCaptureSlot(slot!.id);
    expect(store.getState().document.captureSlots.some((item) => item.id === slot!.id)).toBe(false);
  });
});
