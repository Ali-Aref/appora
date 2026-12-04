'use client';

import { Badge, cn } from '@appora/ui';
import type { RenderWarning } from '@appora/renderer';
import { AlertTriangle, CheckCircle2, Maximize2 } from 'lucide-react';
import { StudioArtboards } from './studio-artboards';
import { useStudio } from './studio-provider';

const zoomOptions = [
  { value: 'fit' as const, label: 'Fit' },
  { value: 0.25, label: '25%' },
  { value: 0.5, label: '50%' },
  { value: 1, label: '100%' },
];

export function StudioBottombar({ warnings }: { warnings: RenderWarning[] }) {
  const fixtureId = useStudio((state) => state.fixtureId);
  const project = useStudio((state) => state.project);
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const zoom = useStudio((state) => state.zoom);
  const setZoom = useStudio((state) => state.setZoom);

  const artboard = document.artboards[artboardIndex];

  return (
    <footer className="shrink-0 bg-[var(--surface)]">
      <StudioArtboards />
      <div className="flex h-9 items-center gap-3 border-t border-[var(--border)] px-3">
        <div className="hidden items-center gap-2 text-[11px] text-[var(--muted-foreground)] md:flex">
          <span className="font-mono tabular-nums">
            {artboard?.width} × {artboard?.height}
          </span>
          <Badge variant="outline">Schema v{document.schemaVersion}</Badge>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <span
            className={cn(
              'hidden items-center gap-1.5 text-[11px] sm:flex',
              warnings.length > 0 ? 'text-[var(--warning)]' : 'text-[var(--success)]',
            )}
          >
            {warnings.length > 0 ? (
              <>
                <AlertTriangle aria-hidden className="size-3" /> {warnings.length} warning
                {warnings.length === 1 ? '' : 's'}
              </>
            ) : (
              <>
                <CheckCircle2 aria-hidden className="size-3" /> Render clean
              </>
            )}
          </span>

          <span className="hidden text-[10px] text-[var(--muted-foreground)] lg:inline">
            {project?.name ?? fixtureId}
          </span>

          <div className="flex items-center gap-0.5 rounded-md border border-[var(--border)] p-0.5">
            <button
              type="button"
              onClick={() => setZoom('fit')}
              aria-label="Fit artboard to view"
              className={cn(
                'rounded p-1 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                zoom === 'fit'
                  ? 'bg-[var(--surface-muted)] text-[var(--foreground)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
              )}
            >
              <Maximize2 aria-hidden className="size-3" />
            </button>
            {zoomOptions.slice(1).map((option) => (
              <button
                key={String(option.value)}
                type="button"
                onClick={() => setZoom(option.value)}
                aria-pressed={zoom === option.value}
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[9px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                  zoom === option.value
                    ? 'bg-[var(--surface-muted)] text-[var(--foreground)]'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
