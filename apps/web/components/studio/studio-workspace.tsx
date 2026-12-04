'use client';

import type { RenderWarning } from '@appora/renderer';
import { Laptop, Move, Type } from 'lucide-react';
import { useCallback, useState } from 'react';
import { StudioBottombar } from './studio-bottombar';
import { StudioCanvas } from './studio-canvas';
import { StudioInspector } from './studio-inspector';
import { StudioLeftRail } from './studio-left-rail';
import { StudioTopbar } from './studio-topbar';

export function StudioWorkspace() {
  const [warnings, setWarnings] = useState<RenderWarning[]>([]);
  const onWarnings = useCallback((next: RenderWarning[]) => setWarnings(next), []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--editor-chrome)] text-[var(--foreground)]">
      <StudioTopbar />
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
