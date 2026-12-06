'use client';

import type { RenderWarning } from '@appora/renderer';
import { AlertTriangle, History, Laptop, Move, RotateCcw, Type } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@appora/ui';
import { StudioBottombar } from './studio-bottombar';
import { StudioCanvas } from './studio-canvas';
import { StudioInspector } from './studio-inspector';
import { StudioPresentation } from './studio-presentation';
import { StudioLeftRail } from './studio-left-rail';
import { StudioTopbar } from './studio-topbar';
import { BrowserSupportNotice } from '@/components/browser-support-notice';
import { useStudio, useStudioStore } from './studio-provider';

export function StudioWorkspace() {
  const [warnings, setWarnings] = useState<RenderWarning[]>([]);
  const onWarnings = useCallback((next: RenderWarning[]) => setWarnings(next), []);
  const saveState = useStudio((state) => state.saveState);
  const saveError = useStudio((state) => state.saveError);
  const mode = useStudio((state) => state.mode);
  const viewMode = useStudio((state) => state.viewMode);
  const reloadLatest = useStudio((state) => state.reloadLatest);
  const saveNow = useStudio((state) => state.saveNow);
  const checkDraft = useStudio((state) => state.checkDraft);
  const draftAvailable = useStudio((state) => state.draftAvailable);
  const draftSavedAt = useStudio((state) => state.draftSavedAt);
  const restoreDraft = useStudio((state) => state.restoreDraft);
  const discardDraft = useStudio((state) => state.discardDraft);
  const fonts = useStudio((state) => state.fonts);
  const store = useStudioStore();

  useEffect(() => {
    checkDraft();
  }, [checkDraft]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      const state = store.getState();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (mod && key === 'y') {
        event.preventDefault();
        state.redo();
        return;
      }
      if (mod && key === 'd') {
        event.preventDefault();
        state.duplicateSelected();
        return;
      }
      if (mod && key === 'g') {
        event.preventDefault();
        if (event.shiftKey) state.ungroupSelected();
        else state.groupSelected();
        return;
      }
      if (mod && key === 'c') {
        event.preventDefault();
        state.copySelected();
        return;
      }
      if (mod && key === 'v') {
        event.preventDefault();
        state.pasteClipboard();
        return;
      }
      if (mod && key === 'a') {
        event.preventDefault();
        const artboard = state.document.artboards[state.artboardIndex];
        if (artboard) state.selectLayers(artboard.layers.map((layer) => layer.id));
        return;
      }
      if (key === 'delete' || key === 'backspace') {
        if (state.selectedLayerIds.length === 0) return;
        event.preventDefault();
        state.deleteSelected();
        return;
      }
      if (key === 'escape') {
        state.selectLayers([]);
        return;
      }
      if (key === '+' || key === '=') {
        event.preventDefault();
        state.setZoom(Math.min(4, (typeof state.zoom === 'number' ? state.zoom : 1) * 1.2));
        return;
      }
      if (key === '-') {
        event.preventDefault();
        state.setZoom(Math.max(0.05, (typeof state.zoom === 'number' ? state.zoom : 1) / 1.2));
        return;
      }
      if (key === '0') {
        event.preventDefault();
        state.setZoom('fit');
        return;
      }
      if (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
        if (state.selectedLayerIds.length === 0) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        state.runCommands(
          'Nudge layer',
          state.selectedLayerIds.map((layerId) => ({
            type: 'layer.translate' as const,
            layerId,
            dx,
            dy,
          })),
        );
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [store]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--editor-chrome)] text-[var(--foreground)]">
      {fonts.map((font) => (
        <style key={font.id} data-appora-font={font.id}>{`@font-face {
  font-family: "${font.family.replaceAll('"', '')}";
  font-style: ${font.style};
  font-weight: ${font.weight};
  font-display: block;
  src: url("${font.contentUrl}") format("${
    font.mimeType === 'font/woff2'
      ? 'woff2'
      : font.mimeType === 'font/woff'
        ? 'woff'
        : font.mimeType === 'font/otf'
          ? 'opentype'
          : 'truetype'
  }");
}`}</style>
      ))}
      <StudioTopbar />
      <BrowserSupportNotice />
      {draftAvailable ? (
        <div
          role="status"
          className="border-[var(--accent)]/25 flex flex-wrap items-center gap-2 border-b bg-[var(--accent-soft)] px-3 py-2 text-[11px] text-[var(--accent-soft-foreground)]"
        >
          <History aria-hidden className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1">
            Unsaved local changes were recovered
            {draftSavedAt ? ` from ${new Date(draftSavedAt).toLocaleString()}` : ''}. Restore them
            or discard the local draft.
          </span>
          <Button variant="secondary" size="sm" onClick={restoreDraft}>
            Restore draft
          </Button>
          <Button variant="ghost" size="sm" onClick={discardDraft}>
            Discard
          </Button>
        </div>
      ) : null}
      {mode !== 'demo' && (saveState === 'error' || saveState === 'conflict') && saveError ? (
        <div
          role="alert"
          className="border-[var(--danger)]/20 flex flex-wrap items-center gap-2 border-b bg-[var(--danger-soft)] px-3 py-2 text-[11px] text-[var(--danger)]"
        >
          <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1">{saveError}</span>
          {saveState === 'conflict' ? (
            <Button variant="secondary" size="sm" onClick={() => void reloadLatest()}>
              <RotateCcw aria-hidden /> Reload latest revision
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => void saveNow()}>
              Retry save
            </Button>
          )}
        </div>
      ) : null}
      {viewMode === 'presentation' ? (
        <main className="min-h-0 flex-1">
          <StudioPresentation />
        </main>
      ) : (
        <div className="flex min-h-0 flex-1">
          <div className="hidden lg:flex">
            <StudioLeftRail />
          </div>
          <main className="relative flex min-w-0 flex-1 flex-col">
            <div className="bg-[var(--surface)]/90 pointer-events-none absolute left-3 top-3 z-10 hidden items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 py-1 text-[10px] text-[var(--muted-foreground)] shadow-[var(--shadow-sm)] backdrop-blur xl:flex">
              <Move aria-hidden className="size-3" />
              Drag to move · Shift-click multi-select · wheel/Ctrl+wheel zoom · Space+drag pan ·{' '}
              <Type aria-hidden className="size-3" /> double-click text ·{' '}
              <Laptop aria-hidden className="size-3" /> ⌘Z undo
            </div>
            <StudioCanvas onWarnings={onWarnings} />
            <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 lg:hidden">
              <p className="text-[11px] leading-5 text-[var(--muted-foreground)]">
                The precise editor is designed for desktop-sized browser windows. Layer and
                inspector panels are hidden at this width; the canvas and export still work.
              </p>
            </div>
          </main>
          <div className="hidden xl:flex">
            <StudioInspector warnings={warnings} />
          </div>
        </div>
      )}
      <StudioBottombar warnings={warnings} />
      <span className="sr-only" aria-live="polite">
        {warnings.length > 0 ? `${warnings.length} render warnings` : 'Render clean'}
      </span>
    </div>
  );
}
