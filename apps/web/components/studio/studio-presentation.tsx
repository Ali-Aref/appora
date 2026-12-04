'use client';

import { Badge, Button } from '@appora/ui';
import { isPanorama } from '@/lib/studio/artboards';
import { Maximize2, PencilRuler, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArtboardThumbnail } from './artboard-thumbnail';
import { useStudio } from './studio-provider';

export function StudioPresentation() {
  const designDocument = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const setArtboard = useStudio((state) => state.setArtboard);
  const setViewMode = useStudio((state) => state.setViewMode);
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const panorama = isPanorama(designDocument);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => {
    if (size.width === 0 || size.height === 0) return 0.1;
    const totalWidth = designDocument.artboards.reduce((sum, artboard) => sum + artboard.width, 0);
    const maxHeight = Math.max(...designDocument.artboards.map((artboard) => artboard.height));
    const gapTotal = panorama ? 0 : (designDocument.artboards.length - 1) * 16;
    return Math.max(
      0.01,
      Math.min((size.width - 80 - gapTotal) / totalWidth, (size.height - 120) / maxHeight, 1),
    );
  }, [size, designDocument.artboards, panorama]);

  const totalPanoramaWidth = designDocument.artboards.reduce(
    (sum, artboard) => sum + artboard.width,
    0,
  );

  return (
    <div ref={hostRef} className="flex h-full min-h-0 flex-col bg-[var(--editor-canvas)]">
      <div className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
        <span className="grid size-8 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]">
          <Maximize2 aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold">{designDocument.name}</p>
          <p className="text-[10px] text-[var(--muted-foreground)]">
            {designDocument.artboards.length} artboard
            {designDocument.artboards.length === 1 ? '' : 's'} ·{' '}
            {panorama ? `panorama ${totalPanoramaWidth}px wide` : 'fit-all presentation'}
          </p>
        </div>
        <Badge variant={panorama ? 'accent' : 'outline'}>
          {panorama ? 'Panorama' : 'Set view'}
        </Badge>
        <Button variant="secondary" size="sm" onClick={() => setViewMode('editor')}>
          <X aria-hidden /> Exit presentation
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-8">
        <div
          className={
            panorama ? 'mx-auto flex w-max items-start' : 'mx-auto flex w-max items-start gap-4'
          }
        >
          {designDocument.artboards.map((artboard, index) => (
            <figure key={artboard.id} className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  setArtboard(index);
                  setViewMode('editor');
                }}
                aria-label={`Edit ${artboard.name}`}
                className="group relative block cursor-pointer overflow-hidden rounded-sm shadow-[var(--shadow-md)] outline-none ring-[var(--accent)] transition-shadow hover:shadow-[var(--shadow-lg)] focus-visible:ring-[3px]"
              >
                <ArtboardThumbnail
                  document={designDocument}
                  index={index}
                  assets={assets}
                  maxWidth={artboard.width * scale}
                  maxHeight={artboard.height * scale}
                  alt={`${artboard.name} presentation`}
                />
                <span className="pointer-events-none absolute inset-0 hidden ring-2 ring-inset ring-[var(--accent)] group-hover:block" />
              </button>
              <figcaption className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--muted-foreground)]">
                <span className="truncate font-medium text-[var(--foreground)]">
                  {String(index + 1).padStart(2, '0')} · {artboard.name}
                </span>
                <span className="shrink-0 font-mono">
                  {artboard.width}×{artboard.height}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-[10px] text-[var(--muted-foreground)]">
        <PencilRuler aria-hidden className="size-3" />
        Panorama slices render at their exact boundaries. Click any artboard to edit it.
        <span className="ml-auto font-mono">{Math.round(scale * 100)}%</span>
      </div>
    </div>
  );
}
