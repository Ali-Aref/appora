'use client';

import {
  type Artboard,
  type DesignDocument,
  type Layer,
  createId,
  parseDesignDocument,
} from '@appora/design-document';
import { DocumentHistory, type DesignCommand, type TextStylePatch } from '@appora/editor-core';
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

export type StudioInitialState =
  | {
      mode: 'demo';
      fixtureId: string;
      document?: DesignDocument;
      assets?: StudioAsset[];
    }
  | {
      mode: 'project';
      project: { id: string; name: string; workspaceId: string };
      release: { id: string; name: string; version: string };
      document: DesignDocument;
      revision: number;
      assets: StudioAsset[];
    };

export type StudioDraft = {
  document: DesignDocument;
  savedAt: number;
  baseRevision: number;
};

export type StudioState = {
  mode: 'demo' | 'project';
  fixtureId: string;
  project: { id: string; name: string; workspaceId: string } | null;
  release: { id: string; name: string; version: string } | null;
  document: DesignDocument;
  revision: number;
  assets: StudioAsset[];
  artboardIndex: number;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  zoom: number | 'fit';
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
  setFixture: (fixtureId: string) => void;
  setAssets: (assets: StudioAsset[]) => void;
  setArtboard: (index: number) => void;
  selectLayer: (layerId: string | null, additive?: boolean) => void;
  selectLayers: (layerIds: string[]) => void;
  setZoom: (zoom: number | 'fit') => void;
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

  return createStore<StudioState>((set, get) => {
    function draftKey(): string {
      const state = get();
      if (state.mode === 'project' && state.release)
        return `appora:studio:draft:release:${state.release.id}`;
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
      if (!isProject) return;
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
      project: initial.mode === 'project' ? initial.project : null,
      release: initial.mode === 'project' ? initial.release : null,
      document: history.document,
      revision: initial.mode === 'project' ? initial.revision : 0,
      assets:
        initial.mode === 'project'
          ? initial.assets
          : (initial.assets ?? fixtureAssets(initial.fixtureId)),
      artboardIndex: 0,
      selectedLayerId: null,
      selectedLayerIds: [],
      zoom: 'fit',
      canUndo: false,
      canRedo: false,
      undoLabel: undefined,
      redoLabel: undefined,
      saveState: initial.mode === 'project' ? 'saved' : 'demo',
      saveError: null,
      conflictRevision: null,
      lastSavedAt: null,
      draftAvailable: false,
      draftSavedAt: null,
      clipboardCount: 0,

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
          selectedLayerId: null,
          selectedLayerIds: [],
          saveState: 'demo',
          saveError: null,
          lastSavedAt: null,
          draftAvailable: false,
          draftSavedAt: null,
          clipboardCount: 0,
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
          selectedLayerId: null,
          selectedLayerIds: [],
          lastSavedAt: Date.now(),
          draftAvailable: false,
        });
      },

      markSaved: (lastSavedAt) => set({ saveState: 'saved', saveError: null, lastSavedAt }),

      replaceDocument: (document) => {
        history.reset(parseDesignDocument(document));
        set({
          ...snapshot(history),
          selectedLayerId: null,
          selectedLayerIds: [],
          saveState: 'unsaved',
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
          selectedLayerId: null,
          selectedLayerIds: [],
          saveState: 'unsaved',
          saveError: null,
          conflictRevision: null,
          draftAvailable: false,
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
