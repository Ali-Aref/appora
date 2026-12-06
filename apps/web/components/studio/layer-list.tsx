'use client';

import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from '@appora/ui';
import type { Layer } from '@appora/design-document';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Frame,
  Group,
  Image as ImageIcon,
  Layers3,
  Lock,
  LockOpen,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  ScanEye,
  Square,
  Trash2,
  Type,
  Ungroup,
} from 'lucide-react';
import { useState } from 'react';
import { panoramaSpan } from '@appora/design-document';
import { createLayer, type NewLayerKind } from '@/lib/studio/layers';
import { isPanorama } from '@/lib/studio/artboards';
import { useStudio } from './studio-provider';

const icons = {
  text: Type,
  shape: Square,
  image: ImageIcon,
  device: Frame,
  callout: ScanEye,
  group: Layers3,
} as const;

const addItems: { kind: NewLayerKind; label: string }[] = [
  { kind: 'text', label: 'Text' },
  { kind: 'rect', label: 'Rectangle' },
  { kind: 'ellipse', label: 'Ellipse' },
  { kind: 'line', label: 'Line' },
  { kind: 'arrow', label: 'Arrow' },
  { kind: 'icon', label: 'Icon' },
  { kind: 'image', label: 'Image' },
  { kind: 'device', label: 'Device frame' },
];

function countLayers(layers: readonly Layer[]): number {
  return layers.reduce(
    (total, layer) => total + 1 + (layer.type === 'group' ? countLayers(layer.children) : 0),
    0,
  );
}

export function LayerList() {
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerIds = useStudio((state) => state.selectedLayerIds);
  const assets = useStudio((state) => state.assets);
  const sharedLayers = useStudio((state) => state.document.sharedLayers);
  const panorama = useStudio((state) => isPanorama(state.document));
  const selectLayer = useStudio((state) => state.selectLayer);
  const addLayer = useStudio((state) => state.addLayer);
  const duplicateLayer = useStudio((state) => state.duplicateLayer);
  const deleteLayer = useStudio((state) => state.deleteLayer);
  const renameLayer = useStudio((state) => state.renameLayer);
  const reorderLayer = useStudio((state) => state.reorderLayer);
  const groupSelected = useStudio((state) => state.groupSelected);
  const ungroupSelected = useStudio((state) => state.ungroupSelected);
  const duplicateSelected = useStudio((state) => state.duplicateSelected);
  const addSharedLayer = useStudio((state) => state.addSharedLayer);
  const moveLayerToShared = useStudio((state) => state.moveLayerToShared);
  const moveLayerToArtboard = useStudio((state) => state.moveLayerToArtboard);
  const execute = useStudio((state) => state.execute);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  const artboard = document.artboards[artboardIndex];
  const layers = artboard?.layers ?? [];
  const selected = new Set(selectedLayerIds);
  const topLevelSelection = layers.filter((layer) => selected.has(layer.id));

  function addSharedBackground() {
    if (!artboard) return;
    const layer = createLayer('rect', artboard, { index: 0 });
    if (layer.type !== 'shape') return;
    const span = panoramaSpan(document);
    addSharedLayer(
      {
        ...layer,
        name: 'Set background',
        transform: { ...layer.transform, x: 0, y: 0, rotation: 0 },
        width: span?.width ?? artboard.width,
        height: span?.height ?? artboard.height,
      },
      Boolean(artboard.panorama),
    );
  }

  function add(kind: NewLayerKind) {
    if (!artboard) return;
    const imageAsset = assets.find((asset) => asset.kind !== 'starter') ?? assets[0];
    addLayer(
      createLayer(kind, artboard, {
        index: layers.length,
        assetId: imageAsset?.id,
        captureAssetId: assets[0]?.id,
        icon: kind === 'icon' ? 'sparkles' : undefined,
      }),
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
          Layers
        </p>
        <div className="flex items-center gap-1">
          <Badge variant="outline">{countLayers(layers)}</Badge>
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Add layer"
                    className="rounded p-1 text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  >
                    <Plus aria-hidden className="size-3.5" />
                  </button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Add layer</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Add layer</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {addItems.map((item) => (
                <DropdownMenuItem key={item.kind} onSelect={() => add(item.kind)}>
                  {item.kind === 'line' ? <Minus aria-hidden /> : null}
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex gap-1 border-b border-[var(--border)] px-2 py-1.5">
        <LayerAction
          label="Group selected layers"
          onClick={groupSelected}
          disabled={topLevelSelection.length < 2}
          icon={Group}
        >
          Group
        </LayerAction>
        <LayerAction
          label="Ungroup"
          onClick={ungroupSelected}
          disabled={selectedLayerIds.length === 0}
          icon={Ungroup}
        >
          Ungroup
        </LayerAction>
        <LayerAction
          label="Duplicate selected layers"
          onClick={duplicateSelected}
          disabled={selectedLayerIds.length === 0}
          icon={Copy}
        >
          Duplicate
        </LayerAction>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-1.5">
        <div className="mb-1 flex items-center justify-between px-1.5 py-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            Set layers
          </p>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={addSharedBackground}
                aria-label="Add shared background"
                className="rounded p-0.5 text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                <Layers3 aria-hidden className="size-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Add a shared background layer</TooltipContent>
          </Tooltip>
        </div>
        {[...sharedLayers].reverse().map((layer) => (
          <LayerRow
            key={layer.id}
            layer={layer}
            scope="shared"
            panoramaEnabled={Boolean(layer.panorama)}
            depth={0}
            selected={selected}
            expanded={expanded}
            editingId={editingId}
            onToggleExpanded={(id) =>
              setExpanded((current) => ({ ...current, [id]: !current[id] }))
            }
            onSelect={(id, additive) => selectLayer(id, additive)}
            onStartRename={setEditingId}
            onRename={(id, name) => {
              renameLayer(id, name);
              setEditingId(null);
            }}
            onToggleVisible={(layer) =>
              execute({
                type: 'layer.visibility.set',
                layerId: layer.id,
                visible: !layer.visible,
              })
            }
            onToggleLocked={(layer) =>
              execute({ type: 'layer.locked.set', layerId: layer.id, locked: !layer.locked })
            }
            onDuplicate={(id) => duplicateLayer(id)}
            onDelete={(id) => deleteLayer(id)}
            onReorder={(id, direction) => reorderLayer(id, direction)}
            onMoveToArtboard={(id) => moveLayerToArtboard(id)}
            onTogglePanorama={(id, next) =>
              execute({
                type: 'layer.panorama.set',
                layerId: id,
                panorama: next,
                artboardId: artboard?.id,
              })
            }
          />
        ))}
        {sharedLayers.length === 0 ? (
          <p className="px-2 pb-2 text-[10px] leading-4 text-[var(--subtle-foreground)]">
            Shared layers render on every artboard. Use a panorama slice to cross boundaries.
          </p>
        ) : null}

        <div className="mb-1 mt-3 flex items-center justify-between px-1.5 py-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            {artboard?.name ?? 'Artboard'}
          </p>
          <Badge variant="outline">{layers.length}</Badge>
        </div>
        {[...layers].reverse().map((layer) => (
          <LayerRow
            key={layer.id}
            layer={layer}
            scope="artboard"
            panoramaEnabled={panorama}
            depth={0}
            selected={selected}
            expanded={expanded}
            editingId={editingId}
            onToggleExpanded={(id) =>
              setExpanded((current) => ({ ...current, [id]: !current[id] }))
            }
            onSelect={(id, additive) => selectLayer(id, additive)}
            onStartRename={setEditingId}
            onRename={(id, name) => {
              renameLayer(id, name);
              setEditingId(null);
            }}
            onToggleVisible={(layer) =>
              execute({
                type: 'layer.visibility.set',
                layerId: layer.id,
                visible: !layer.visible,
              })
            }
            onToggleLocked={(layer) =>
              execute({ type: 'layer.locked.set', layerId: layer.id, locked: !layer.locked })
            }
            onDuplicate={(id) => duplicateLayer(id)}
            onDelete={(id) => deleteLayer(id)}
            onReorder={(id, direction) => reorderLayer(id, direction)}
            onMoveToShared={(id, usePanorama) => moveLayerToShared(id, usePanorama)}
          />
        ))}
        {layers.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11px] text-[var(--muted-foreground)]">
            This artboard has no layers. Use + to add text, a shape or an image.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function LayerAction({
  label,
  onClick,
  disabled,
  icon: Icon,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  icon: typeof Group;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          className="flex flex-1 items-center justify-center gap-1 rounded px-1.5 py-1 text-[10px] font-medium text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] disabled:pointer-events-none disabled:opacity-40"
        >
          <Icon aria-hidden className="size-3" />
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function LayerRow({
  layer,
  scope,
  panoramaEnabled,
  depth,
  selected,
  expanded,
  editingId,
  onToggleExpanded,
  onSelect,
  onStartRename,
  onRename,
  onToggleVisible,
  onToggleLocked,
  onDuplicate,
  onDelete,
  onReorder,
  onMoveToShared,
  onMoveToArtboard,
  onTogglePanorama,
}: {
  layer: Layer;
  scope: 'artboard' | 'shared';
  panoramaEnabled: boolean;
  depth: number;
  selected: Set<string>;
  expanded: Record<string, boolean>;
  editingId: string | null;
  onToggleExpanded: (id: string) => void;
  onSelect: (id: string, additive: boolean) => void;
  onStartRename: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onToggleVisible: (layer: Layer) => void;
  onToggleLocked: (layer: Layer) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onReorder: (id: string, direction: 'up' | 'down') => void;
  onMoveToShared?: (id: string, panorama: boolean) => void;
  onMoveToArtboard?: (id: string) => void;
  onTogglePanorama?: (id: string, panorama: boolean) => void;
}) {
  const Icon = icons[layer.type];
  const isSelected = selected.has(layer.id);
  const isGroup = layer.type === 'group';
  const isOpen = expanded[layer.id] ?? true;
  const [draftName, setDraftName] = useState(layer.name);

  return (
    <div>
      <div
        className={cn(
          'group flex items-center gap-1 rounded-md pr-1 text-left transition-colors',
          isSelected
            ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
            : 'text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]',
        )}
        style={{ paddingLeft: 6 + depth * 14 }}
        onContextMenu={(event) => {
          event.preventDefault();
          onSelect(layer.id, false);
        }}
      >
        {isGroup ? (
          <button
            type="button"
            onClick={() => onToggleExpanded(layer.id)}
            aria-label={isOpen ? `Collapse ${layer.name}` : `Expand ${layer.name}`}
            className="rounded p-0.5 outline-none hover:bg-black/5 focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] dark:hover:bg-white/10"
          >
            {isOpen ? (
              <ChevronDown aria-hidden className="size-3" />
            ) : (
              <ChevronRight aria-hidden className="size-3" />
            )}
          </button>
        ) : (
          <span className="w-4" aria-hidden />
        )}

        {editingId === layer.id ? (
          <div className="min-w-0 flex-1 py-1">
            <input
              autoFocus
              value={draftName}
              aria-label="Rename layer"
              onChange={(event) => setDraftName(event.target.value)}
              onBlur={(event) => {
                const next = event.currentTarget.value.trim();
                onRename(layer.id, next || layer.name);
              }}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Enter') {
                  event.preventDefault();
                  // Blur commits through onBlur. Unmounting the input during
                  // this key event could let Enter activate a newly focused
                  // toolbar button.
                  event.currentTarget.blur();
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  event.currentTarget.value = layer.name;
                  event.currentTarget.blur();
                }
              }}
              className="h-6 w-full rounded border border-[var(--accent)] bg-[var(--surface)] px-1 text-[12px] text-[var(--foreground)] outline-none"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={(event) =>
              onSelect(layer.id, event.shiftKey || event.metaKey || event.ctrlKey)
            }
            onDoubleClick={() => {
              setDraftName(layer.name);
              onStartRename(layer.id);
            }}
            aria-current={isSelected ? 'true' : undefined}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-sm py-1.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            <Icon aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate text-[12px] font-medium">{layer.name}</span>
            {isGroup ? (
              <span aria-hidden className="ml-auto pr-1 font-mono text-[9px] opacity-50">
                {layer.children.length}
              </span>
            ) : null}
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleVisible(layer)}
          aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
          className={cn(
            'rounded p-1 outline-none transition-opacity hover:bg-black/5 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] dark:hover:bg-white/10',
            layer.visible ? 'opacity-0 group-hover:opacity-100' : 'opacity-100',
          )}
        >
          {layer.visible ? (
            <Eye aria-hidden className="size-3" />
          ) : (
            <EyeOff aria-hidden className="size-3 text-[var(--subtle-foreground)]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onToggleLocked(layer)}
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${layer.name}`}
              className="rounded p-1 opacity-0 outline-none hover:bg-black/5 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] group-hover:opacity-100 dark:hover:bg-white/10"
            >
              <MoreHorizontal aria-hidden className="size-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onCloseAutoFocus={(event) => event.preventDefault()}>
            <DropdownMenuItem
              onSelect={() => {
                setDraftName(layer.name);
                onStartRename(layer.id);
              }}
            >
              <Pencil aria-hidden /> Rename
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onDuplicate(layer.id)}>
              <Copy aria-hidden /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onReorder(layer.id, 'up')}>
              <ArrowUp aria-hidden /> Bring forward
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onReorder(layer.id, 'down')}>
              <ArrowDown aria-hidden /> Send backward
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {scope === 'artboard' && onMoveToShared ? (
              <>
                <DropdownMenuItem onSelect={() => onMoveToShared(layer.id, false)}>
                  <Layers3 aria-hidden /> Move to set
                </DropdownMenuItem>
                {panoramaEnabled ? (
                  <DropdownMenuItem onSelect={() => onMoveToShared(layer.id, true)}>
                    <Layers3 aria-hidden /> Move to panorama set
                  </DropdownMenuItem>
                ) : null}
              </>
            ) : null}
            {scope === 'shared' && onMoveToArtboard ? (
              <>
                {onTogglePanorama ? (
                  <DropdownMenuItem onSelect={() => onTogglePanorama(layer.id, !layer.panorama)}>
                    <Layers3 aria-hidden />{' '}
                    {layer.panorama ? 'Use per-artboard coordinates' : 'Use panorama coordinates'}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={() => onMoveToArtboard(layer.id)}>
                  <Layers3 aria-hidden /> Move to artboard
                </DropdownMenuItem>
              </>
            ) : null}
            <DropdownMenuItem onSelect={() => onDelete(layer.id)}>
              <Trash2 aria-hidden /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isGroup && isOpen
        ? [...layer.children]
            .reverse()
            .map((child) => (
              <LayerRow
                key={child.id}
                layer={child}
                scope={scope}
                panoramaEnabled={panoramaEnabled}
                depth={depth + 1}
                selected={selected}
                expanded={expanded}
                editingId={editingId}
                onToggleExpanded={onToggleExpanded}
                onSelect={onSelect}
                onStartRename={onStartRename}
                onRename={onRename}
                onToggleVisible={onToggleVisible}
                onToggleLocked={onToggleLocked}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onReorder={onReorder}
                onMoveToShared={onMoveToShared}
                onMoveToArtboard={onMoveToArtboard}
                onTogglePanorama={onTogglePanorama}
              />
            ))
        : null}
    </div>
  );
}
