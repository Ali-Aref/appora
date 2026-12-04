'use client';

import { Badge, Tooltip, TooltipContent, TooltipTrigger, cn } from '@appora/ui';
import type { Layer } from '@appora/design-document';
import {
  Eye,
  EyeOff,
  Frame,
  Image as ImageIcon,
  Layers3,
  Lock,
  LockOpen,
  Square,
  Type,
} from 'lucide-react';
import { useDemoStudio } from '@/lib/studio/demo-store';

const icons = {
  text: Type,
  shape: Square,
  image: ImageIcon,
  device: Frame,
  group: Layers3,
} as const;

export function LayerList() {
  const document = useDemoStudio((state) => state.document);
  const artboardIndex = useDemoStudio((state) => state.artboardIndex);
  const selectedLayerId = useDemoStudio((state) => state.selectedLayerId);
  const selectLayer = useDemoStudio((state) => state.selectLayer);
  const execute = useDemoStudio((state) => state.execute);

  const artboard = document.artboards[artboardIndex];
  const layers = artboard?.layers ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
          Layers
        </p>
        <Badge variant="outline">{layers.length}</Badge>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5 scrollbar-thin">
        {[...layers].reverse().map((layer) => (
          <LayerRow
            key={layer.id}
            layer={layer}
            selected={layer.id === selectedLayerId}
            onSelect={() => selectLayer(layer.id)}
            onToggleVisible={() =>
              execute({ type: 'layer.visibility.set', layerId: layer.id, visible: !layer.visible })
            }
            onToggleLocked={() =>
              execute({ type: 'layer.locked.set', layerId: layer.id, locked: !layer.locked })
            }
          />
        ))}
        {layers.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11px] text-[var(--muted-foreground)]">
            This artboard has no layers.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function LayerRow({
  layer,
  selected,
  onSelect,
  onToggleVisible,
  onToggleLocked,
}: {
  layer: Layer;
  selected: boolean;
  onSelect: () => void;
  onToggleVisible: () => void;
  onToggleLocked: () => void;
}) {
  const Icon = icons[layer.type];
  return (
    <div
      className={cn(
        'group flex items-center gap-1 rounded-md px-1.5 py-1 text-left transition-colors',
        selected
          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
          : 'text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? 'true' : undefined}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-sm py-1 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
      >
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate text-[12px] font-medium">{layer.name}</span>
      </button>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onToggleVisible}
            aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
            className="rounded p-1 opacity-0 outline-none transition-opacity hover:bg-black/5 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] group-hover:opacity-100 dark:hover:bg-white/10"
          >
            {layer.visible ? (
              <Eye aria-hidden className="size-3" />
            ) : (
              <EyeOff aria-hidden className="size-3 text-[var(--subtle-foreground)]" />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent>{layer.visible ? 'Hide layer' : 'Show layer'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onToggleLocked}
            aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
            className={cn(
              'rounded p-1 outline-none transition-opacity hover:bg-black/5 focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] dark:hover:bg-white/10',
              layer.locked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
            )}
          >
            {layer.locked ? (
              <Lock aria-hidden className="size-3" />
            ) : (
              <LockOpen aria-hidden className="size-3" />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent>{layer.locked ? 'Unlock layer' : 'Lock layer'}</TooltipContent>
      </Tooltip>
    </div>
  );
}
