'use client';

import {
  type Artboard,
  type BrandTokens,
  type CaptureSlot,
  type DesignDocument,
  type Layer,
  type Paint,
  type ResponsiveLayout,
  createArtboard,
  createFeatureGraphicArtboard,
  createId,
  parseDesignDocument,
  summarizeTokenBindings,
} from '@appora/design-document';
import {
  type DesignCommand,
  type TextStylePatch,
  DocumentHistory,
  createDeviceVariant,
  resolveSemanticCapture,
} from '@appora/editor-core';
import { getDeviceFrame, getDevicePreset, presetCaptureSize } from '@appora/device-library';
import { getFixture } from '@appora/test-fixtures';
import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  alignOffsets,
  distributeOffsets,
  layerWorldBounds,
  selectionWorldBounds,
  topLevelSelectedLayers,
  type AlignMode,
} from './bounds';
import {
  captureSlotForArtboard,
  createCaptureSlotForArtboard,
  isPanorama,
  nextArtboardName,
} from './artboards';

export type StudioSaveState = 'demo' | 'unsaved' | 'saving' | 'saved' | 'error' | 'conflict';

export type StudioAsset = {
  id: string;
  originalName: string;
  width: number;
  height: number;
  contentUrl: string;
  thumbnailUrl: string;
  kind?: 'capture' | 'starter';
};

export type StudioBrandFont = {
  id: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  contentUrl: string;
  mimeType?: string;
};

export type StudioBrandKit = {
  id: string;
  name: string;
  description: string;
  builtin: boolean;
  tokens: BrandTokens;
  logoAssetId?: string | null;
  appIconAssetId?: string | null;
  logoUrl?: string | null;
  appIconUrl?: string | null;
  fonts?: StudioBrandFont[];
};

export type BrandApplyPreview = {
  kitId: string;
  kitName: string;
  layers: number;
  artboards: number;
  properties: number;
  missingTokens: string[];
};

export type StudioInitialState =
  | {
      mode: 'demo';
      fixtureId: string;
      document?: DesignDocument;
      assets?: StudioAsset[];
      brandKits?: StudioBrandKit[];
      fonts?: StudioBrandFont[];
    }
  | {
      mode: 'project';
      project: { id: string; name: string; workspaceId: string };
      release: { id: string; name: string; version: string };
      document: DesignDocument;
      revision: number;
      assets: StudioAsset[];
      brandKits?: StudioBrandKit[];
      fonts?: StudioBrandFont[];
    }
  | {
      mode: 'local';
      project: { id: string; name: string; workspaceId: string };
      release: { id: string; name: string; version: string };
      document: DesignDocument;
      revision: number;
      assets: StudioAsset[];
      brandKits?: StudioBrandKit[];
      fonts?: StudioBrandFont[];
    };

export type StudioDraft = {
  document: DesignDocument;
  savedAt: number;
  baseRevision: number;
};

export type StudioState = {
  mode: 'demo' | 'project' | 'local';
  fixtureId: string;
  project: { id: string; name: string; workspaceId: string } | null;
  release: { id: string; name: string; version: string } | null;
  document: DesignDocument;
  revision: number;
  assets: StudioAsset[];
  brandKits: StudioBrandKit[];
  fonts: StudioBrandFont[];
  artboardIndex: number;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  zoom: number | 'fit';
  viewMode: 'editor' | 'presentation';
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  saveState: StudioSaveState;
  saveError: string | null;
  conflictRevision: number | null;
  lastSavedAt: number | null;
  draftAvailable: boolean;
  draftSavedAt: number | null;
  clipboardCount: number;
  /** Active device variant used by the preview/override inspector. */
  activeVariantId: string | null;
  setFixture: (fixtureId: string) => void;
  setAssets: (assets: StudioAsset[]) => void;
  setArtboard: (index: number) => void;
  selectLayer: (layerId: string | null, additive?: boolean) => void;
  selectLayers: (layerIds: string[]) => void;
  setZoom: (zoom: number | 'fit') => void;
  setViewMode: (viewMode: 'editor' | 'presentation') => void;
  addArtboard: () => void;
  addFeatureGraphicArtboard: () => void;
  duplicateArtboard: (index?: number) => void;
  duplicateSet: () => void;
  deleteArtboard: (index?: number) => void;
  reorderArtboard: (index: number, direction: 'left' | 'right') => void;
  renameArtboard: (artboardId: string, name: string) => void;
  setPanorama: (enabled: boolean) => void;
  addSharedLayer: (layer: Layer, panorama?: boolean) => void;
  moveLayerToShared: (layerId: string, panorama: boolean) => void;
  moveLayerToArtboard: (layerId: string) => void;
  mapArtboardCapture: (artboardId: string, assetId: string) => void;
  mapAllArtboardCaptures: (assetIds: string[]) => void;
  mapSemanticCapture: (
    artboardId: string,
    requirement: {
      platform: CaptureSlot['platform'];
      family?: CaptureSlot['family'];
      locale?: string;
      semanticKey?: string;
      required?: boolean;
    },
    assetId: string,
  ) => void;
  updateCaptureSlot: (
    slotId: string,
    patch: Partial<
      Pick<
        CaptureSlot,
        'name' | 'platform' | 'family' | 'semanticKey' | 'required' | 'locale' | 'deviceId'
      >
    >,
  ) => void;
  addCaptureSlot: (
    artboardId: string,
    requirement: {
      platform: CaptureSlot['platform'];
      family?: CaptureSlot['family'];
      locale?: string;
      semanticKey?: string;
      required?: boolean;
    },
  ) => string;
  removeCaptureSlot: (slotId: string) => void;
  assignCaptureSlot: (slotId: string, assetId: string) => void;
  applyResponsivePreset: (presetId: string, orientation?: 'portrait' | 'landscape') => void;
  assignDeviceFrame: (layerId: string, frameId: string, presetId?: string) => void;
  setLayerLayout: (layerId: string, patch: ResponsiveLayout) => void;
  addDeviceVariant: (presetId: string, orientation?: 'portrait' | 'landscape') => string | null;
  removeDeviceVariant: (variantId: string) => void;
  setActiveVariant: (variantId: string | null) => void;
  setVariantOverride: (variantId: string, layerId: string, patch: Record<string, unknown>) => void;
  resetVariantOverride: (variantId: string, layerId: string, properties?: string[]) => void;
  applyBulkOpacity: (opacity: number) => void;
  applyBulkFill: (fill: Paint) => void;
  applyBulkTextColor: (color: string) => void;
  brandPreview: (kitId: string) => BrandApplyPreview | null;
  applyBrandKit: (kitId: string) => BrandApplyPreview | null;
  execute: (command: DesignCommand) => void;
  runCommands: (label: string, commands: DesignCommand[]) => void;
  beginDrag: (label?: string) => void;
  endDrag: () => void;
  undo: () => void;
  redo: () => void;
  saveNow: () => Promise<void>;
  reloadLatest: () => Promise<void>;
  markSaved: (at: number) => void;
  replaceDocument: (document: DesignDocument) => void;
  addLayer: (layer: Layer, name?: string) => void;
  deleteLayer: (layerId: string) => void;
  deleteSelected: () => void;
  duplicateLayer: (layerId: string) => string | null;
  duplicateSelected: () => void;
  reorderLayer: (layerId: string, direction: 'up' | 'down') => void;
  renameLayer: (layerId: string, name: string) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  alignSelected: (mode: AlignMode) => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;
  checkDraft: () => void;
  restoreDraft: () => void;
  discardDraft: () => void;
};

export type StudioStore = StoreApi<StudioState>;

function fixtureAssets(fixtureId: string): StudioAsset[] {
  return getFixture(fixtureId).assetIds.map((id) => ({
    id,
    originalName: id,
    width: 0,
    height: 0,
    contentUrl: `/api/fixtures/assets/${encodeURIComponent(id)}`,
    thumbnailUrl: `/api/fixtures/assets/${encodeURIComponent(id)}`,
    kind: 'capture',
  }));
}

function initialDocument(initial: StudioInitialState): DesignDocument {
  if (initial.mode === 'demo') {
    return structuredClone(initial.document ?? getFixture(initial.fixtureId).document);
  }
  return structuredClone(initial.document);
}

function snapshot(history: DocumentHistory) {
  return {
    document: history.document,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    undoLabel: history.undoLabel,
    redoLabel: history.redoLabel,
  };
}

function layerIdsInDocument(document: DesignDocument): Set<string> {
  const ids = new Set<string>();
  const walk = (layers: readonly Layer[]) => {
    for (const layer of layers) {
      ids.add(layer.id);
      if (layer.type === 'group') walk(layer.children);
    }
  };
  walk(document.sharedLayers);
  for (const artboard of document.artboards) walk(artboard.layers);
  return ids;
}

function cloneWithFreshIds(layer: Layer, rootId?: string): Layer {
  const copy: Layer = {
    ...structuredClone(layer),
    id: rootId ?? createId('layer'),
  };
  if (copy.type === 'group' && layer.type === 'group') {
    copy.children = layer.children.map((child) => cloneWithFreshIds(child));
  }
  return copy;
}

export function createStudioStore(initial: StudioInitialState): StudioStore {
  let history = new DocumentHistory(initialDocument(initial), { limit: 120 });
  let autosaveTimer: ReturnType<typeof setTimeout> | undefined;
  let draftTimer: ReturnType<typeof setTimeout> | undefined;
  let transacting = false;
  let inFlight = false;
  let queued = false;
  let editVersion = 0;
  let transactionStart: DesignDocument | null = null;
  let clipboard: Layer[] = [];
  const isProject = initial.mode === 'project';
  const isLocal = initial.mode === 'local';
  const canPersist = isProject || isLocal;

  return createStore<StudioState>((set, get) => {
    function draftKey(): string {
      const state = get();
      if (state.mode === 'project' && state.release)
        return `appora:studio:draft:release:${state.release.id}`;
      if (state.mode === 'local' && state.project)
        return `appora:studio:draft:local:${state.project.id}`;
      return `appora:studio:draft:fixture:${state.fixtureId}`;
    }

    function readDraft(): StudioDraft | null {
      if (typeof window === 'undefined') return null;
      try {
        const raw = window.localStorage.getItem(draftKey());
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<StudioDraft>;
        if (!parsed.document || typeof parsed.savedAt !== 'number') return null;
        return {
          document: parseDesignDocument(parsed.document),
          savedAt: parsed.savedAt,
          baseRevision: typeof parsed.baseRevision === 'number' ? parsed.baseRevision : 0,
        };
      } catch {
        return null;
      }
    }

    function writeDraft() {
      if (typeof window === 'undefined') return;
      try {
        const draft: StudioDraft = {
          document: get().document,
          savedAt: Date.now(),
          baseRevision: get().revision,
        };
        window.localStorage.setItem(draftKey(), JSON.stringify(draft));
      } catch {
        // Storage can be full or disabled. Autosave to the server still works.
      }
    }

    function clearDraft() {
      if (draftTimer) clearTimeout(draftTimer);
      draftTimer = undefined;
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.removeItem(draftKey());
      } catch {
        // Ignore unavailable storage.
      }
    }

    function scheduleDraft() {
      if (draftTimer) clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        draftTimer = undefined;
        writeDraft();
      }, 250);
    }

    function scheduleSave(delay = 1200) {
      if (!canPersist) return;
      if (autosaveTimer) clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(() => {
        void get().saveNow();
      }, delay);
    }

    function cleanSelection(document: DesignDocument, selectedLayerIds: string[]): string[] {
      const ids = layerIdsInDocument(document);
      return selectedLayerIds.filter((id) => ids.has(id));
    }

    function markEdited() {
      editVersion += 1;
      const next = snapshot(history);
      const selectedLayerIds = cleanSelection(next.document, get().selectedLayerIds);
      set({
        ...next,
        artboardIndex: Math.min(get().artboardIndex, next.document.artboards.length - 1),
        selectedLayerIds,
        selectedLayerId: selectedLayerIds.at(-1) ?? null,
        saveState: 'unsaved',
        saveError: null,
        conflictRevision: null,
      });
      scheduleDraft();
      scheduleSave();
    }

    function runCommands(label: string, commands: DesignCommand[]) {
      if (commands.length === 0) return;
      const before = history.document;
      history.beginTransaction(label);
      try {
        for (const command of commands) history.execute(command);
        history.commitTransaction();
      } catch (error) {
        history.rollbackTransaction();
        throw error;
      }
      if (history.document !== before) markEdited();
      else set(snapshot(history));
    }

    async function performSave() {
      const state = get();
      if (state.mode === 'local') {
        if (inFlight) {
          queued = true;
          return;
        }
        inFlight = true;
        const versionAtStart = editVersion;
        set({ saveState: 'saving', saveError: null });
        try {
          const { saveLocalDocument } = await import('@/lib/local/db');
          if (!state.project) throw new Error('Local project metadata is missing.');
          const saved = await saveLocalDocument({
            projectId: state.project.id,
            document: get().document,
          });
          const stillDirty = editVersion !== versionAtStart;
          set({
            saveState: stillDirty ? 'unsaved' : 'saved',
            saveError: null,
            lastSavedAt: new Date(saved.updatedAt).getTime(),
            draftAvailable: false,
          });
          if (!stillDirty) clearDraft();
          if (stillDirty) scheduleSave(300);
        } catch (error) {
          set({
            saveState: 'error',
            saveError:
              error instanceof Error
                ? error.message
                : 'Could not save to local browser storage. It may be full.',
          });
        } finally {
          inFlight = false;
          if (queued) {
            queued = false;
            if (get().saveState === 'unsaved') void get().saveNow();
          }
        }
        return;
      }
      if (state.mode !== 'project' || !state.release) return;
      if (inFlight) {
        queued = true;
        return;
      }
      inFlight = true;
      const versionAtStart = editVersion;
      const baseRevision = state.revision;
      set({ saveState: 'saving', saveError: null });
      try {
        const response = await fetch(`/api/v1/releases/${state.release.id}/document`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            baseRevision,
            document: get().document,
          }),
        });
        if (response.status === 409) {
          const body = await response.json().catch(() => null);
          set({
            saveState: 'conflict',
            saveError:
              body?.error?.message ??
              'This project was saved from another session. Reload the latest revision.',
            conflictRevision:
              typeof body?.error?.details?.latestRevision === 'number'
                ? body.error.details.latestRevision
                : null,
          });
          return;
        }
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error?.message ?? `Save failed (${response.status}).`);
        }
        const body = (await response.json()) as { revision: number };
        const stillDirty = editVersion !== versionAtStart;
        set({
          revision: body.revision,
          saveState: stillDirty ? 'unsaved' : 'saved',
          saveError: null,
          conflictRevision: null,
          lastSavedAt: Date.now(),
          draftAvailable: false,
        });
        if (!stillDirty) clearDraft();
        if (stillDirty) scheduleSave(150);
      } catch (error) {
        set({
          saveState: 'error',
          saveError: error instanceof Error ? error.message : 'Could not save the project.',
        });
      } finally {
        inFlight = false;
        if (queued) {
          queued = false;
          if (get().saveState === 'unsaved') void get().saveNow();
        }
      }
    }

    function currentArtboard(): Artboard | undefined {
      const state = get();
      return state.document.artboards[state.artboardIndex] ?? state.document.artboards[0];
    }

    function setSelection(layerIds: string[]) {
      set({ selectedLayerIds: layerIds, selectedLayerId: layerIds.at(-1) ?? null });
    }

    return {
      mode: initial.mode,
      fixtureId: initial.mode === 'demo' ? initial.fixtureId : '',
      project: initial.mode === 'demo' ? null : initial.project,
      release: initial.mode === 'demo' ? null : initial.release,
      document: history.document,
      revision: initial.mode === 'demo' ? 0 : initial.revision,
      assets:
        initial.mode === 'demo'
          ? (initial.assets ?? fixtureAssets(initial.fixtureId))
          : initial.assets,
      brandKits: initial.brandKits ?? [],
      fonts: initial.fonts ?? [],
      artboardIndex: 0,
      selectedLayerId: null,
      selectedLayerIds: [],
      zoom: 'fit',
      viewMode: 'editor',
      canUndo: false,
      canRedo: false,
      undoLabel: undefined,
      redoLabel: undefined,
      saveState: initial.mode === 'demo' ? 'demo' : 'saved',
      saveError: null,
      conflictRevision: null,
      lastSavedAt: null,
      draftAvailable: false,
      draftSavedAt: null,
      clipboardCount: 0,
      activeVariantId: null,

      setFixture: (fixtureId) => {
        if (get().mode !== 'demo') return;
        history = new DocumentHistory(structuredClone(getFixture(fixtureId).document), {
          limit: 120,
        });
        clipboard = [];
        set({
          fixtureId,
          ...snapshot(history),
          assets: fixtureAssets(fixtureId),
          artboardIndex: 0,
          viewMode: 'editor',
          selectedLayerId: null,
          selectedLayerIds: [],
          saveState: 'demo',
          saveError: null,
          lastSavedAt: null,
          draftAvailable: false,
          draftSavedAt: null,
          clipboardCount: 0,
          activeVariantId: null,
        });
        get().checkDraft();
      },

      setAssets: (assets) => set({ assets }),

      setArtboard: (artboardIndex) => {
        const document = get().document;
        if (!document.artboards[artboardIndex]) return;
        set({ artboardIndex, selectedLayerId: null, selectedLayerIds: [] });
      },

      selectLayer: (layerId, additive = false) => {
        if (layerId === null) {
          setSelection([]);
          return;
        }
        if (!additive) {
          setSelection([layerId]);
          return;
        }
        const current = get().selectedLayerIds;
        setSelection(
          current.includes(layerId)
            ? current.filter((id) => id !== layerId)
            : [...current, layerId],
        );
      },

      selectLayers: (layerIds) => setSelection([...new Set(layerIds)]),
      setZoom: (zoom) => set({ zoom }),
      setViewMode: (viewMode) => set({ viewMode }),

      addArtboard: () => {
        const state = get();
        const current =
          state.document.artboards[state.artboardIndex] ?? state.document.artboards[0];
        const artboard = createArtboard({
          name: nextArtboardName(state.document),
          width: current?.width,
          height: current?.height,
          background: current ? structuredClone(current.background) : undefined,
        });
        const slot = createCaptureSlotForArtboard(
          artboard,
          captureSlotForArtboard(state.document, current)?.assetIds[0],
        );
        const index = Math.min(state.document.artboards.length, state.artboardIndex + 1);
        const commands: DesignCommand[] = [
          { type: 'artboard.add', artboard, index },
          { type: 'captureSlot.add', slot },
        ];
        if (isPanorama(state.document)) {
          commands.push({ type: 'document.panorama.configure', enabled: true });
        }
        runCommands('Add artboard', commands);
        set({
          artboardIndex: index,
          selectedLayerId: null,
          selectedLayerIds: [],
        });
      },

      addFeatureGraphicArtboard: () => {
        const state = get();
        const existing = state.document.artboards.find(
          (artboard) => artboard.kind === 'feature-graphic',
        );
        if (existing) {
          const index = state.document.artboards.indexOf(existing);
          set({ artboardIndex: index, selectedLayerId: null, selectedLayerIds: [] });
          return;
        }
        const artboard = createFeatureGraphicArtboard(state.document.artboards[0]?.background);
        const index = state.document.artboards.length;
        runCommands('Add feature graphic', [{ type: 'artboard.add', artboard, index }]);
        set({ artboardIndex: index, selectedLayerId: null, selectedLayerIds: [] });
      },

      duplicateArtboard: (indexToDuplicate) => {
        const state = get();
        const index = indexToDuplicate ?? state.artboardIndex;
        const source = state.document.artboards[index];
        if (!source) return;
        const newArtboardId = createId('ab');
        const commands: DesignCommand[] = [
          {
            type: 'artboard.duplicate',
            artboardId: source.id,
            newArtboardId,
            name: `${source.name} copy`,
          },
        ];
        if (isPanorama(state.document)) {
          commands.push({ type: 'document.panorama.configure', enabled: true });
        }
        runCommands('Duplicate artboard', commands);
        set({
          artboardIndex: index + 1,
          selectedLayerId: null,
          selectedLayerIds: [],
        });
      },

      duplicateSet: () => {
        const state = get();
        const originals = state.document.artboards;
        const commands: DesignCommand[] = [];
        for (const original of originals) {
          const copy: Artboard = {
            ...structuredClone(original),
            id: createId('ab'),
            name: `${original.name} copy`.slice(0, 200),
            layers: original.layers.map((layer) => cloneWithFreshIds(layer)),
            guides: original.guides.map((guide) => ({ ...guide, id: createId('guide') })),
          };
          commands.push({ type: 'artboard.add', artboard: copy });
          const slot = captureSlotForArtboard(state.document, original);
          if (slot) {
            commands.push({
              type: 'captureSlot.add',
              slot: {
                ...structuredClone(slot),
                id: createId('slot'),
                artboardId: copy.id,
                name: `${slot.name} copy`.slice(0, 120),
              },
            });
          }
        }
        if (isPanorama(state.document)) {
          commands.push({ type: 'document.panorama.configure', enabled: true });
        }
        runCommands('Duplicate set', commands);
        set({
          artboardIndex: originals.length,
          selectedLayerId: null,
          selectedLayerIds: [],
        });
      },

      deleteArtboard: (indexToDelete) => {
        const state = get();
        const index = indexToDelete ?? state.artboardIndex;
        const artboard = state.document.artboards[index];
        if (!artboard || state.document.artboards.length <= 1) return;
        const commands: DesignCommand[] = [{ type: 'artboard.delete', artboardId: artboard.id }];
        if (isPanorama(state.document)) {
          commands.push({ type: 'document.panorama.configure', enabled: true });
        }
        runCommands('Delete artboard', commands);
        set({
          artboardIndex: Math.max(0, Math.min(index, state.document.artboards.length - 2)),
          selectedLayerId: null,
          selectedLayerIds: [],
        });
      },

      reorderArtboard: (index, direction) => {
        const state = get();
        const artboard = state.document.artboards[index];
        if (!artboard) return;
        const target = direction === 'left' ? index - 1 : index + 1;
        if (target < 0 || target >= state.document.artboards.length) return;
        const commands: DesignCommand[] = [
          { type: 'artboard.reorder', artboardId: artboard.id, direction },
        ];
        if (isPanorama(state.document)) {
          commands.push({ type: 'document.panorama.configure', enabled: true });
        }
        runCommands('Reorder artboard', commands);
        set({ artboardIndex: target });
      },

      renameArtboard: (artboardId, name) => {
        history.execute({ type: 'artboard.rename', artboardId, name });
        markEdited();
      },

      setPanorama: (enabled) => {
        runCommands('Configure panorama', [{ type: 'document.panorama.configure', enabled }]);
      },

      addSharedLayer: (layer, panorama = false) => {
        const root = cloneWithFreshIds({ ...layer, panorama });
        runCommands('Add shared layer', [{ type: 'layer.add', layer: root }]);
        setSelection([root.id]);
      },

      moveLayerToShared: (layerId, panorama) => {
        const state = get();
        const artboard = state.document.artboards[state.artboardIndex];
        history.execute({
          type: 'layer.shared.set',
          layerId,
          shared: true,
          panorama,
          artboardId: artboard?.id,
        });
        markEdited();
      },

      moveLayerToArtboard: (layerId) => {
        const state = get();
        const artboard = state.document.artboards[state.artboardIndex];
        if (!artboard) return;
        history.execute({
          type: 'layer.shared.set',
          layerId,
          shared: false,
          artboardId: artboard.id,
        });
        markEdited();
      },

      mapArtboardCapture: (artboardId, assetId) => {
        history.execute({ type: 'artboard.capture.set', artboardId, assetId });
        markEdited();
      },

      mapAllArtboardCaptures: (assetIds) => {
        if (assetIds.length === 0) return;
        const state = get();
        runCommands(
          'Map artboard captures',
          state.document.artboards.map((artboard, index) => ({
            type: 'artboard.capture.set' as const,
            artboardId: artboard.id,
            assetId: assetIds[index % assetIds.length]!,
          })),
        );
      },

      mapSemanticCapture: (artboardId, requirement, assetId) => {
        const state = get();
        const artboard = state.document.artboards.find((item) => item.id === artboardId);
        if (!artboard) return;
        const resolution = resolveSemanticCapture(state.document, artboard, requirement);
        const commands: DesignCommand[] = [];
        let slotId = resolution.slot?.id;
        if (!slotId) {
          const slot: CaptureSlot = {
            id: createId('slot'),
            artboardId,
            name: `${artboard.name} ${requirement.platform}`.slice(0, 120),
            assetIds: [],
            platform: requirement.platform,
            family: requirement.family ?? 'any',
            required: requirement.required ?? false,
          };
          if (requirement.locale) slot.locale = requirement.locale;
          if (requirement.semanticKey) slot.semanticKey = requirement.semanticKey;
          commands.push({ type: 'captureSlot.add', slot });
          slotId = slot.id;
        } else {
          commands.push({
            type: 'captureSlot.update',
            slotId,
            patch: {
              platform: requirement.platform,
              ...(requirement.family ? { family: requirement.family } : {}),
              ...(requirement.locale ? { locale: requirement.locale } : {}),
              ...(requirement.required !== undefined ? { required: requirement.required } : {}),
            },
          });
        }
        commands.push({ type: 'captureSlot.asset.set', slotId, assetId });
        runCommands('Map semantic capture', commands);
      },

      updateCaptureSlot: (slotId, patch) => {
        runCommands('Update capture slot', [{ type: 'captureSlot.update', slotId, patch }]);
      },

      addCaptureSlot: (artboardId, requirement) => {
        const state = get();
        const artboard = state.document.artboards.find((item) => item.id === artboardId);
        const slot: CaptureSlot = {
          id: createId('slot'),
          artboardId,
          name: `${artboard?.name ?? 'Screenshot'} ${requirement.platform}`.slice(0, 120),
          assetIds: [],
          platform: requirement.platform,
          family: requirement.family ?? 'any',
          required: requirement.required ?? false,
        };
        if (requirement.locale) slot.locale = requirement.locale;
        if (requirement.semanticKey) slot.semanticKey = requirement.semanticKey;
        runCommands('Add capture slot', [{ type: 'captureSlot.add', slot }]);
        return slot.id;
      },

      removeCaptureSlot: (slotId) => {
        runCommands('Remove capture slot', [{ type: 'captureSlot.remove', slotId }]);
      },

      assignCaptureSlot: (slotId, assetId) => {
        runCommands('Assign capture', [{ type: 'captureSlot.asset.set', slotId, assetId }]);
      },

      applyResponsivePreset: (presetId, orientation) => {
        const preset = getDevicePreset(presetId);
        if (!preset) return;
        const state = get();
        const artboard = state.document.artboards[state.artboardIndex];
        if (!artboard) return;
        const targetOrientation = orientation ?? preset.defaultOrientation;
        const size = presetCaptureSize(preset, targetOrientation);
        const commands: DesignCommand[] = [
          {
            type: 'artboard.responsive.apply',
            artboardId: artboard.id,
            targetWidth: size.width,
            targetHeight: size.height,
          },
          { type: 'artboard.devicePreset.set', artboardId: artboard.id, presetId },
        ];
        const walk = (layers: readonly Layer[]) => {
          for (const layer of layers) {
            if (layer.type === 'device') {
              commands.push({
                type: 'device.frame.set',
                layerId: layer.id,
                deviceId: preset.frameId,
                deviceVersion: 1,
                presetId,
              });
              commands.push({
                type: 'device.style.set',
                layerId: layer.id,
                patch: { orientation: targetOrientation },
              });
            }
            if (layer.type === 'group') walk(layer.children);
          }
        };
        walk(artboard.layers);
        runCommands('Adapt to device preset', commands);
      },

      assignDeviceFrame: (layerId, frameId, presetId) => {
        const frame = getDeviceFrame(frameId);
        if (!frame) return;
        runCommands('Change device frame', [
          {
            type: 'device.frame.set',
            layerId,
            deviceId: frame.id,
            deviceVersion: frame.version,
            presetId,
          },
        ]);
      },

      setLayerLayout: (layerId, patch) => {
        runCommands('Change layout constraints', [{ type: 'layer.layout.set', layerId, patch }]);
      },

      addDeviceVariant: (presetId, orientation = 'portrait') => {
        const preset = getDevicePreset(presetId);
        if (!preset) return null;
        const existing = get().document.variants.find(
          (variant) =>
            variant.presetId === presetId && (variant.orientation ?? 'portrait') === orientation,
        );
        if (existing) {
          set({ activeVariantId: existing.id });
          return existing.id;
        }
        const size = presetCaptureSize(preset, orientation);
        const variant = createDeviceVariant({
          name: `${preset.name}${orientation === 'landscape' ? ' · landscape' : ''}`,
          presetId,
          orientation,
          targetWidth: size.width,
          targetHeight: size.height,
        });
        runCommands('Add device variant', [{ type: 'variant.add', variant }]);
        set({ activeVariantId: variant.id });
        return variant.id;
      },

      removeDeviceVariant: (variantId) => {
        runCommands('Remove device variant', [{ type: 'variant.remove', variantId }]);
        if (get().activeVariantId === variantId) set({ activeVariantId: null });
      },

      setActiveVariant: (activeVariantId) => set({ activeVariantId }),

      setVariantOverride: (variantId, layerId, patch) => {
        runCommands('Override variant property', [
          { type: 'variant.patch.set', variantId, layerId, patch },
        ]);
      },

      resetVariantOverride: (variantId, layerId, properties) => {
        runCommands('Reset variant override', [
          { type: 'variant.patch.reset', variantId, layerId, properties },
        ]);
      },

      applyBulkOpacity: (opacity) => {
        const state = get();
        runCommands(
          'Change opacity',
          state.selectedLayerIds.map((layerId) => ({
            type: 'layer.opacity.set' as const,
            layerId,
            opacity,
          })),
        );
      },

      applyBulkFill: (fill) => {
        const state = get();
        const commands: DesignCommand[] = [];
        for (const layerId of state.selectedLayerIds) {
          const find = (layers: readonly Layer[]): Layer | undefined => {
            for (const layer of layers) {
              if (layer.id === layerId) return layer;
              if (layer.type === 'group') {
                const child = find(layer.children);
                if (child) return child;
              }
            }
            return undefined;
          };
          const layer =
            find(state.document.sharedLayers) ??
            state.document.artboards.flatMap((artboard) => {
              const match = find(artboard.layers);
              return match ? [match] : [];
            })[0];
          if (layer?.type === 'shape') {
            commands.push({ type: 'shape.fill.set', layerId, fill });
          }
        }
        runCommands('Change fill', commands);
      },

      applyBulkTextColor: (color) => {
        const state = get();
        runCommands(
          'Change text color',
          state.selectedLayerIds.map((layerId) => ({
            type: 'text.style.set' as const,
            layerId,
            patch: { color },
          })),
        );
      },

      brandPreview: (kitId) => {
        const kit = get().brandKits.find((item) => item.id === kitId);
        if (!kit) return null;
        const summary = summarizeTokenBindings(get().document);
        return {
          kitId,
          kitName: kit.name,
          layers: summary.layers,
          artboards: summary.artboards,
          properties: summary.properties,
          missingTokens: [],
        };
      },

      applyBrandKit: (kitId) => {
        const kit = get().brandKits.find((item) => item.id === kitId);
        if (!kit) return null;
        const summary = summarizeTokenBindings(get().document);
        runCommands('Apply brand kit', [{ type: 'theme.apply', tokens: kit.tokens }]);
        return {
          kitId,
          kitName: kit.name,
          layers: summary.layers,
          artboards: summary.artboards,
          properties: summary.properties,
          missingTokens: [],
        };
      },

      execute: (command) => {
        history.execute(command);
        if (transacting) set(snapshot(history));
        else markEdited();
      },

      runCommands,

      beginDrag: (label = 'Move layer') => {
        transactionStart = history.document;
        transacting = true;
        history.beginTransaction(label);
      },

      endDrag: () => {
        transacting = false;
        history.commitTransaction();
        if (transactionStart && history.document !== transactionStart) {
          markEdited();
        } else {
          set(snapshot(history));
        }
        transactionStart = null;
      },

      undo: () => {
        if (history.canUndo) {
          history.undo();
          markEdited();
        }
      },

      redo: () => {
        if (history.canRedo) {
          history.redo();
          markEdited();
        }
      },

      saveNow: async () => {
        if (autosaveTimer) clearTimeout(autosaveTimer);
        await performSave();
      },

      reloadLatest: async () => {
        const state = get();
        if (state.mode === 'local') {
          if (!state.project) return;
          if (autosaveTimer) clearTimeout(autosaveTimer);
          try {
            const { readLocalProject } = await import('@/lib/local/db');
            const loaded = await readLocalProject(state.project.id);
            if (!loaded) throw new Error('This local project no longer exists.');
            history.reset(parseDesignDocument(loaded.project.document));
            editVersion += 1;
            clearDraft();
            set({
              ...snapshot(history),
              revision: loaded.project.document.revision,
              saveState: 'saved',
              saveError: null,
              conflictRevision: null,
              artboardIndex: 0,
              selectedLayerId: null,
              selectedLayerIds: [],
              lastSavedAt: Date.now(),
              draftAvailable: false,
              activeVariantId: null,
            });
          } catch (error) {
            set({
              saveState: 'error',
              saveError:
                error instanceof Error ? error.message : 'Could not reload the local project.',
            });
          }
          return;
        }
        if (state.mode !== 'project' || !state.release) return;
        if (autosaveTimer) clearTimeout(autosaveTimer);
        const response = await fetch(`/api/v1/releases/${state.release.id}/document`);
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          set({
            saveState: 'error',
            saveError: body?.error?.message ?? 'Could not load the latest revision.',
          });
          return;
        }
        const body = (await response.json()) as {
          document: DesignDocument;
          revision: number;
        };
        history.reset(parseDesignDocument(body.document));
        editVersion += 1;
        clearDraft();
        set({
          ...snapshot(history),
          revision: body.revision,
          saveState: 'saved',
          saveError: null,
          conflictRevision: null,
          artboardIndex: 0,
          selectedLayerId: null,
          selectedLayerIds: [],
          lastSavedAt: Date.now(),
          draftAvailable: false,
          activeVariantId: null,
        });
      },

      markSaved: (lastSavedAt) => set({ saveState: 'saved', saveError: null, lastSavedAt }),

      replaceDocument: (document) => {
        history.reset(parseDesignDocument(document));
        set({
          ...snapshot(history),
          artboardIndex: 0,
          selectedLayerId: null,
          selectedLayerIds: [],
          saveState: 'unsaved',
          activeVariantId: null,
        });
        writeDraft();
      },

      addLayer: (layer, name) => {
        const artboard = currentArtboard();
        if (!artboard) return;
        const root = cloneWithFreshIds({ ...layer, name: name ?? layer.name });
        history.execute({
          type: 'layer.add',
          layer: root,
          artboardId: artboard.id,
          index: artboard.layers.length,
        });
        markEdited();
        setSelection([root.id]);
      },

      deleteLayer: (layerId) => {
        history.execute({ type: 'layer.delete', layerId });
        markEdited();
      },

      deleteSelected: () => {
        const ids = get().selectedLayerIds;
        runCommands(
          'Delete layer',
          ids.map((layerId) => ({ type: 'layer.delete', layerId }) as const),
        );
        setSelection([]);
      },

      duplicateLayer: (layerId) => {
        const newLayerId = createId('layer');
        history.execute({ type: 'layer.duplicate', layerId, newLayerId });
        markEdited();
        setSelection([newLayerId]);
        return newLayerId;
      },

      duplicateSelected: () => {
        const ids = get().selectedLayerIds;
        const duplicates = ids.map((layerId) => ({
          layerId,
          newLayerId: createId('layer'),
        }));
        runCommands(
          'Duplicate layer',
          duplicates.map(({ layerId, newLayerId }) => ({
            type: 'layer.duplicate' as const,
            layerId,
            newLayerId,
          })),
        );
        if (duplicates.length > 0) setSelection(duplicates.map((entry) => entry.newLayerId));
      },

      reorderLayer: (layerId, direction) => {
        history.execute({ type: 'layer.reorder', layerId, direction });
        markEdited();
      },

      renameLayer: (layerId, name) => {
        history.execute({ type: 'layer.rename.set', layerId, name });
        markEdited();
      },

      groupSelected: () => {
        const state = get();
        const artboard = currentArtboard();
        if (!artboard) return;
        const selected = topLevelSelectedLayers(artboard, state.selectedLayerIds);
        if (selected.length < 2) return;
        const boxes = selected
          .map((layer) => layerWorldBounds(state.document, artboard, layer.id))
          .filter((box): box is NonNullable<typeof box> => box !== null);
        if (boxes.length < 2) return;
        const left = Math.min(...boxes.map((box) => box.x));
        const top = Math.min(...boxes.map((box) => box.y));
        const right = Math.max(...boxes.map((box) => box.x + box.width));
        const bottom = Math.max(...boxes.map((box) => box.y + box.height));
        const groupId = createId('layer');
        history.execute({
          type: 'layer.group',
          artboardId: artboard.id,
          groupId,
          layerIds: selected.map((layer) => layer.id),
          name: 'Group',
          box: { x: left, y: top, width: right - left, height: bottom - top },
        });
        markEdited();
        setSelection([groupId]);
      },

      ungroupSelected: () => {
        const state = get();
        const artboard = currentArtboard();
        if (!artboard) return;
        const groups = state.selectedLayerIds
          .map((id) => {
            const find = (layers: readonly Layer[]): Layer | undefined => {
              for (const layer of layers) {
                if (layer.id === id) return layer;
                if (layer.type === 'group') {
                  const child = find(layer.children);
                  if (child) return child;
                }
              }
              return undefined;
            };
            return find(artboard.layers);
          })
          .filter((layer): layer is Layer => layer?.type === 'group');
        runCommands(
          'Ungroup layers',
          groups.map((group) => ({ type: 'layer.ungroup', groupId: group.id }) as const),
        );
        setSelection([]);
      },

      copySelected: () => {
        const artboard = currentArtboard();
        if (!artboard) return;
        const ids = new Set(get().selectedLayerIds);
        const found: Layer[] = [];
        const walk = (layers: readonly Layer[]) => {
          for (const layer of layers) {
            if (ids.has(layer.id)) found.push(structuredClone(layer));
            if (layer.type === 'group') walk(layer.children);
          }
        };
        walk(artboard.layers);
        walk(get().document.sharedLayers);
        clipboard = found;
        set({ clipboardCount: clipboard.length });
      },

      pasteClipboard: () => {
        const artboard = currentArtboard();
        if (!artboard || clipboard.length === 0) return;
        const pasted = clipboard.map((layer) => {
          const copy = cloneWithFreshIds(layer);
          copy.transform.x += 24;
          copy.transform.y += 24;
          return copy;
        });
        runCommands(
          'Paste layers',
          pasted.map((layer) => ({ type: 'layer.add', layer, artboardId: artboard.id }) as const),
        );
        clipboard = pasted.map((layer) => structuredClone(layer));
        setSelection(pasted.map((layer) => layer.id));
      },

      alignSelected: (mode) => {
        const state = get();
        const artboard = currentArtboard();
        if (!artboard || state.selectedLayerIds.length === 0) return;
        const selection = selectionWorldBounds(state.document, artboard, state.selectedLayerIds);
        if (!selection) return;
        const target =
          state.selectedLayerIds.length === 1
            ? { x: 0, y: 0, width: artboard.width, height: artboard.height }
            : selection;
        const offsets = alignOffsets(
          state.document,
          artboard,
          state.selectedLayerIds,
          mode,
          target,
        );
        runCommands(
          `Align ${mode}`,
          offsets
            .filter((offset) => offset.dx !== 0 || offset.dy !== 0)
            .map((offset) => ({
              type: 'layer.translate' as const,
              layerId: offset.layerId,
              dx: offset.dx,
              dy: offset.dy,
            })),
        );
      },

      distributeSelected: (axis) => {
        const state = get();
        const artboard = currentArtboard();
        if (!artboard) return;
        const offsets = distributeOffsets(state.document, artboard, state.selectedLayerIds, axis);
        runCommands(
          `Distribute ${axis}`,
          offsets
            .filter((offset) => offset.dx !== 0 || offset.dy !== 0)
            .map((offset) => ({
              type: 'layer.translate' as const,
              layerId: offset.layerId,
              dx: offset.dx,
              dy: offset.dy,
            })),
        );
      },

      checkDraft: () => {
        const draft = readDraft();
        if (!draft) {
          set({ draftAvailable: false, draftSavedAt: null });
          return;
        }
        const current = get().document;
        const different = JSON.stringify(current) !== JSON.stringify(draft.document);
        set({ draftAvailable: different, draftSavedAt: draft.savedAt });
      },

      restoreDraft: () => {
        const draft = readDraft();
        if (!draft) {
          set({ draftAvailable: false, draftSavedAt: null });
          return;
        }
        history.reset(draft.document);
        editVersion += 1;
        set({
          ...snapshot(history),
          artboardIndex: 0,
          selectedLayerId: null,
          selectedLayerIds: [],
          saveState: 'unsaved',
          saveError: null,
          conflictRevision: null,
          draftAvailable: false,
          activeVariantId: null,
        });
        scheduleSave(200);
      },

      discardDraft: () => {
        clearDraft();
        set({ draftAvailable: false, draftSavedAt: null });
      },
    };
  });
}

export function setText(store: StudioState, layerId: string, text: string) {
  store.execute({ type: 'text.set', layerId, text });
}

export function setTextStyle(store: StudioState, layerId: string, patch: TextStylePatch) {
  store.execute({ type: 'text.style.set', layerId, patch });
}
