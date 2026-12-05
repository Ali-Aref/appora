'use client';

import { Badge, Button, Input, Tooltip, TooltipContent, TooltipTrigger, cn } from '@appora/ui';
import { ArrowLeft, ArrowRight, Copy, Frame, Grid2X2, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isPanorama } from '@/lib/studio/artboards';
import { ArtboardThumbnail } from './artboard-thumbnail';
import { useStudio } from './studio-provider';

export function StudioArtboards() {
  const designDocument = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const assets = useStudio((state) => state.assets);
  const viewMode = useStudio((state) => state.viewMode);
  const setArtboard = useStudio((state) => state.setArtboard);
  const addArtboard = useStudio((state) => state.addArtboard);
  const duplicateArtboard = useStudio((state) => state.duplicateArtboard);
  const duplicateSet = useStudio((state) => state.duplicateSet);
  const deleteArtboard = useStudio((state) => state.deleteArtboard);
  const reorderArtboard = useStudio((state) => state.reorderArtboard);
  const renameArtboard = useStudio((state) => state.renameArtboard);
  const setPanorama = useStudio((state) => state.setPanorama);
  const setViewMode = useStudio((state) => state.setViewMode);

  const artboard = designDocument.artboards[artboardIndex];
  const panorama = isPanorama(designDocument);
  const [name, setName] = useState(artboard?.name ?? '');

  useEffect(() => {
    setName(artboard?.name ?? '');
  }, [artboard?.id, artboard?.name]);

  function commitName() {
    if (!artboard) return;
    const next = name.trim();
    if (next && next !== artboard.name) renameArtboard(artboard.id, next);
    else setName(artboard.name);
  }

  return (
    <div className="flex h-[112px] min-h-0 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="scrollbar-thin flex min-w-0 flex-1 items-stretch gap-1.5 overflow-x-auto px-2 py-2">
        {designDocument.artboards.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setArtboard(index)}
            aria-pressed={index === artboardIndex}
            aria-label={`Artboard ${index + 1}: ${item.name}`}
            className={cn(
              'group flex w-[76px] shrink-0 flex-col items-center gap-1 rounded-md border p-1 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
              index === artboardIndex
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-muted)]',
            )}
          >
            <span className="flex h-[72px] w-full items-center justify-center overflow-hidden rounded-[3px] bg-[var(--editor-canvas)]">
              <ArtboardThumbnail
                document={designDocument}
                index={index}
                assets={assets}
                maxWidth={62}
                maxHeight={70}
                alt={`${item.name} thumbnail`}
              />
            </span>
            <span className="flex w-full items-center gap-1">
              <span className="font-mono text-[8px] text-[var(--muted-foreground)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1 truncate text-[9px] font-medium">{item.name}</span>
              {item.panorama ? (
                <span
                  aria-label="Panorama slice"
                  className="size-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                />
              ) : null}
              {item.devicePresetId ? (
                <span
                  aria-label="Device preset"
                  className="shrink-0 text-[var(--muted-foreground)]"
                >
                  <Frame aria-hidden className="size-2" />
                </span>
              ) : null}
            </span>
          </button>
        ))}

        <button
          type="button"
          onClick={addArtboard}
          aria-label="Add artboard"
          className="flex w-[64px] shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-[var(--border-strong)] text-[var(--muted-foreground)] outline-none transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
        >
          <Plus aria-hidden className="size-4" />
          <span className="text-[9px] font-medium">Add</span>
        </button>
      </div>

      <div className="flex w-[250px] shrink-0 flex-col justify-center gap-1.5 border-l border-[var(--border)] px-2.5 py-2">
        <div className="flex items-center gap-1.5">
          <Input
            value={name}
            aria-label="Artboard title"
            onChange={(event) => setName(event.target.value)}
            onBlur={commitName}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === 'Escape') {
                setName(artboard?.name ?? '');
                event.currentTarget.blur();
              }
            }}
            className="h-7 flex-1 text-[11px]"
          />
          <Badge variant="outline" className="shrink-0">
            {artboardIndex + 1}/{designDocument.artboards.length}
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Move artboard left"
                disabled={artboardIndex <= 0}
                onClick={() => reorderArtboard(artboardIndex, 'left')}
              >
                <ArrowLeft aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Move artboard left</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Move artboard right"
                disabled={artboardIndex >= designDocument.artboards.length - 1}
                onClick={() => reorderArtboard(artboardIndex, 'right')}
              >
                <ArrowRight aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Move artboard right</TooltipContent>
          </Tooltip>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Duplicate artboard"
            onClick={() => duplicateArtboard()}
          >
            <Copy aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Duplicate set"
            onClick={() => duplicateSet()}
          >
            <Copy aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Delete artboard"
            disabled={designDocument.artboards.length <= 1}
            onClick={() => deleteArtboard()}
          >
            <Trash2 aria-hidden />
          </Button>
          <Button
            variant={panorama ? 'subtle' : 'secondary'}
            size="sm"
            className="ml-auto px-2 text-[10px]"
            aria-pressed={panorama}
            onClick={() => setPanorama(!panorama)}
          >
            Panorama
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={viewMode === 'presentation' ? 'subtle' : 'ghost'}
                size="icon-sm"
                aria-label="Presentation mode"
                aria-pressed={viewMode === 'presentation'}
                onClick={() => setViewMode(viewMode === 'presentation' ? 'editor' : 'presentation')}
              >
                <Grid2X2 aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fit all artboards</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
