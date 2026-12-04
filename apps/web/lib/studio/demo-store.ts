'use client';

import type { DesignDocument, Layer } from '@appora/design-document';
import {
  DocumentHistory,
  type DesignCommand,
  type TextStylePatch,
} from '@appora/editor-core';
import { getFixture } from '@appora/test-fixtures';
import { create } from 'zustand';

export type StudioSaveState = 'demo' | 'unsaved' | 'saving' | 'saved' | 'error' | 'conflict';

type DemoStudioState = {
  fixtureId: string;
  document: DesignDocument;
  artboardIndex: number;
  selectedLayerId: string | null;
  zoom: number | 'fit';
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  saveState: StudioSaveState;
  saveError: string | null;
  lastSavedAt: number | null;
  setFixture: (fixtureId: string) => void;
  setArtboard: (index: number) => void;
  selectLayer: (layerId: string | null) => void;
  setZoom: (zoom: number | 'fit') => void;
  execute: (command: DesignCommand) => void;
  beginDrag: () => void;
  endDrag: () => void;
  undo: () => void;
  redo: () => void;
  setSaveState: (state: StudioSaveState, error?: string | null) => void;
  markSaved: (at: number) => void;
  replaceDocument: (document: DesignDocument) => void;
};

function initialDocument(fixtureId: string): DesignDocument {
  return structuredClone(getFixture(fixtureId).document);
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

const initialFixture = 'phone';
const initialHistory = new DocumentHistory(initialDocument(initialFixture), { limit: 60 });

export const useDemoStudio = create<DemoStudioState>((set, get) => {
  let history = initialHistory;

  return {
    fixtureId: initialFixture,
    document: history.document,
    artboardIndex: 0,
    selectedLayerId: null,
    zoom: 'fit',
    canUndo: false,
    canRedo: false,
    undoLabel: undefined,
    redoLabel: undefined,
    saveState: 'demo',
    saveError: null,
    lastSavedAt: null,

    setFixture: (fixtureId) => {
      history = new DocumentHistory(initialDocument(fixtureId), { limit: 60 });
      set({
        fixtureId,
        ...snapshot(history),
        artboardIndex: 0,
        selectedLayerId: null,
        saveState: 'demo',
        saveError: null,
        lastSavedAt: null,
      });
    },

    setArtboard: (artboardIndex) => {
      const document = get().document;
      if (!document.artboards[artboardIndex]) return;
      set({ artboardIndex, selectedLayerId: null });
    },

    selectLayer: (selectedLayerId) => set({ selectedLayerId }),

    setZoom: (zoom) => set({ zoom }),

    execute: (command) => {
      history.execute(command);
      set({ ...snapshot(history), saveState: 'unsaved', saveError: null });
    },

    beginDrag: () => {
      history.beginTransaction('Move layer');
    },

    endDrag: () => {
      history.commitTransaction();
      const next = snapshot(history);
      if (next.canUndo) {
        set({ ...next, saveState: 'unsaved' });
      }
    },

    undo: () => {
      history.undo();
      set({ ...snapshot(history), saveState: 'unsaved', saveError: null });
    },

    redo: () => {
      history.redo();
      set({ ...snapshot(history), saveState: 'unsaved', saveError: null });
    },

    setSaveState: (saveState, saveError = null) => set({ saveState, saveError }),
    markSaved: (lastSavedAt) => set({ saveState: 'saved', saveError: null, lastSavedAt }),

    replaceDocument: (document) => {
      history.reset(document);
      set({ ...snapshot(history), saveState: 'saved', saveError: null, selectedLayerId: null });
    },
  };
});

export function useSelectedLayer(): Layer | null {
  return useDemoStudio((state) => {
    if (!state.selectedLayerId) return null;
    const document = state.document;
    let found: Layer | null = null;
    const inspect = (layers: Layer[]) => {
      for (const layer of layers) {
        if (layer.id === state.selectedLayerId) {
          found = layer;
          return;
        }
        if (layer.type === 'group') {
          inspect(layer.children);
          if (found) return;
        }
      }
    };
    inspect(document.sharedLayers);
    if (!found) {
      const artboard = document.artboards[state.artboardIndex];
      if (artboard) inspect(artboard.layers);
    }
    return found;
  });
}

export function setText(store: DemoStudioState, layerId: string, text: string) {
  store.execute({ type: 'text.set', layerId, text });
}

export function setTextStyle(store: DemoStudioState, layerId: string, patch: TextStylePatch) {
  store.execute({ type: 'text.style.set', layerId, patch });
}
