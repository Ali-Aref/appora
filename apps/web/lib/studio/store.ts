'use client';

import type { DesignDocument } from '@appora/design-document';
import {
  DocumentHistory,
  type DesignCommand,
  type TextStylePatch,
} from '@appora/editor-core';
import { getFixture } from '@appora/test-fixtures';
import { createStore, type StoreApi } from 'zustand/vanilla';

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
  zoom: number | 'fit';
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  saveState: StudioSaveState;
  saveError: string | null;
  conflictRevision: number | null;
  lastSavedAt: number | null;
  setFixture: (fixtureId: string) => void;
  setAssets: (assets: StudioAsset[]) => void;
  setArtboard: (index: number) => void;
  selectLayer: (layerId: string | null) => void;
  setZoom: (zoom: number | 'fit') => void;
  execute: (command: DesignCommand) => void;
  beginDrag: () => void;
  endDrag: () => void;
  undo: () => void;
  redo: () => void;
  saveNow: () => Promise<void>;
  reloadLatest: () => Promise<void>;
  markSaved: (at: number) => void;
  replaceDocument: (document: DesignDocument) => void;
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

export function createStudioStore(initial: StudioInitialState): StudioStore {
  let history = new DocumentHistory(initialDocument(initial), { limit: 80 });
  let autosaveTimer: ReturnType<typeof setTimeout> | undefined;
  let inFlight = false;
  let queued = false;
  let editVersion = 0;
  const isProject = initial.mode === 'project';

  return createStore<StudioState>((set, get) => {
    function scheduleSave(delay = 1200) {
      if (!isProject) return;
      if (autosaveTimer) clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(() => {
        void get().saveNow();
      }, delay);
    }

    function markEdited() {
      editVersion += 1;
      const next = snapshot(history);
      set({ ...next, saveState: 'unsaved', saveError: null, conflictRevision: null });
      scheduleSave();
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
        });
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
      zoom: 'fit',
      canUndo: false,
      canRedo: false,
      undoLabel: undefined,
      redoLabel: undefined,
      saveState: initial.mode === 'project' ? 'saved' : 'demo',
      saveError: null,
      conflictRevision: null,
      lastSavedAt: null,

      setFixture: (fixtureId) => {
        if (get().mode !== 'demo') return;
        history = new DocumentHistory(structuredClone(getFixture(fixtureId).document), { limit: 80 });
        set({
          fixtureId,
          ...snapshot(history),
          assets: fixtureAssets(fixtureId),
          artboardIndex: 0,
          selectedLayerId: null,
          saveState: 'demo',
          saveError: null,
          lastSavedAt: null,
        });
      },

      setAssets: (assets) => set({ assets }),

      setArtboard: (artboardIndex) => {
        const document = get().document;
        if (!document.artboards[artboardIndex]) return;
        set({ artboardIndex, selectedLayerId: null });
      },

      selectLayer: (selectedLayerId) => set({ selectedLayerId }),
      setZoom: (zoom) => set({ zoom }),

      execute: (command) => {
        history.execute(command);
        markEdited();
      },

      beginDrag: () => {
        history.beginTransaction('Move layer');
      },

      endDrag: () => {
        history.commitTransaction();
        if (snapshot(history).canUndo) {
          markEdited();
        }
      },

      undo: () => {
        history.undo();
        markEdited();
      },

      redo: () => {
        history.redo();
        markEdited();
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
        history.reset(body.document);
        editVersion += 1;
        set({
          ...snapshot(history),
          revision: body.revision,
          saveState: 'saved',
          saveError: null,
          conflictRevision: null,
          selectedLayerId: null,
          lastSavedAt: Date.now(),
        });
      },

      markSaved: (lastSavedAt) => set({ saveState: 'saved', saveError: null, lastSavedAt }),

      replaceDocument: (document) => {
        history.reset(document);
        set({ ...snapshot(history), selectedLayerId: null });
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
