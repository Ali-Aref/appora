'use client';

import type { RenderWarning } from '@appora/renderer';
import { AlertTriangle, Laptop, Move, RotateCcw, Type } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Button } from '@appora/ui';
import { StudioBottombar } from './studio-bottombar';
import { StudioCanvas } from './studio-canvas';
import { StudioInspector } from './studio-inspector';
import { StudioLeftRail } from './studio-left-rail';
import { StudioTopbar } from './studio-topbar';
import { useStudio } from './studio-provider';

export function StudioWorkspace() {
  const [warnings, setWarnings] = useState<RenderWarning[]>([]);
  const onWarnings = useCallback((next: RenderWarning[]) => setWarnings(next), []);
  const saveState = useStudio((state) => state.saveState);
  const saveError = useStudio((state) => state.saveError);
  const mode = useStudio((state) => state.mode);
  const reloadLatest = useStudio((state) => state.reloadLatest);
  const saveNow = useStudio((state) => state.saveNow);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--editor-chrome)] text-[var(--foreground)]">
      <StudioTopbar />
      {mode === 'project' && (saveState === 'error' || saveState === 'conflict') && saveError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 border-b border-[var(--danger)]/20 bg-[var(--danger-soft)] px-3 py-2 text-[11px] text-[var(--danger)]"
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
      <div className="flex min-h-0 flex-1">
        <div className="hidden lg:flex">
          <StudioLeftRail />
        </div>
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="pointer-events-none absolute left-3 top-3 z-10 hidden items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 text-[10px] text-[var(--muted-foreground)] shadow-[var(--shadow-sm)] backdrop-blur xl:flex">
            <Move aria-hidden className="size-3" />
            Drag a layer to move · <Type aria-hidden className="size-3" /> edit text in the inspector ·
            <Laptop aria-hidden className="size-3" /> desktop viewport
          </div>
          <StudioCanvas onWarnings={onWarnings} />
          <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 lg:hidden">
            <p className="text-[11px] leading-5 text-[var(--muted-foreground)]">
              The precise editor is designed for desktop-sized browser windows. Layer and inspector
              panels are hidden at this width; the canvas and export still work.
            </p>
          </div>
        </main>
        <div className="hidden xl:flex">
          <StudioInspector warnings={warnings} />
        </div>
      </div>
      <StudioBottombar warnings={warnings} />
      <span className="sr-only" aria-live="polite">
        {warnings.length > 0 ? `${warnings.length} render warnings` : 'Render clean'}
      </span>
    </div>
  );
}
