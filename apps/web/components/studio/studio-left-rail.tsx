'use client';

import { Badge, PanelDescription, PanelTitle, cn } from '@appora/ui';
import { getFixture, getFixtureAsset } from '@appora/test-fixtures';
import { Box, Frame, Image as ImageIcon, Sparkles, Type } from 'lucide-react';
import { useState } from 'react';
import { useDemoStudio } from '@/lib/studio/demo-store';
import { fixtureAssetUrl } from '@/lib/fixtures';
import { LayerList } from './layer-list';

const tabs = [
  { id: 'assets', label: 'Assets', icon: ImageIcon },
  { id: 'layers', label: 'Layers', icon: Box },
] as const;

export function StudioLeftRail() {
  const fixtureId = useDemoStudio((state) => state.fixtureId);
  const [tab, setTab] = useState<'assets' | 'layers'>('layers');
  const fixture = getFixture(fixtureId);

  const uniqueAssets = [...new Set(fixture.assetIds)];

  return (
    <aside className="flex h-full w-[264px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="flex gap-1 border-b border-[var(--border)] p-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
              tab === item.id
                ? 'bg-[var(--surface-muted)] text-[var(--foreground)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            <item.icon aria-hidden className="size-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'layers' ? (
        <LayerList />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
          <PanelTitle className="text-xs">Demo captures</PanelTitle>
          <PanelDescription className="mt-1">
            Synthetic fixtures bundled with the renderer. Real uploads arrive in Sprint 02.
          </PanelDescription>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {uniqueAssets.map((assetId) => {
              const asset = getFixtureAsset(assetId);
              if (!asset) return null;
              return (
                <figure
                  key={assetId}
                  className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-muted)]"
                >
                  <img
                    src={fixtureAssetUrl(assetId)}
                    alt={asset.description}
                    className="aspect-square w-full object-cover"
                    loading="lazy"
                  />
                  <figcaption className="truncate px-1.5 py-1 text-[9px] text-[var(--muted-foreground)]">
                    {asset.file}
                  </figcaption>
                </figure>
              );
            })}
          </div>

          <div className="mt-6 space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              Document
            </p>
            <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[11px] leading-5 text-[var(--muted-foreground)]">
              <p className="flex justify-between gap-3">
                <span>Artboards</span>
                <span className="font-mono text-[var(--foreground)]">{fixture.document.artboards.length}</span>
              </p>
              <p className="flex justify-between gap-3">
                <span>Schema</span>
                <span className="font-mono text-[var(--foreground)]">v{fixture.document.schemaVersion}</span>
              </p>
              <p className="flex justify-between gap-3">
                <span>Assets</span>
                <span className="font-mono text-[var(--foreground)]">{uniqueAssets.length}</span>
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-md border border-dashed border-[var(--border-strong)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
              <Sparkles aria-hidden className="size-3 text-[var(--accent)]" /> Coming next
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-[var(--muted-foreground)]">
              <li className="flex items-center gap-1.5">
                <Type aria-hidden className="size-3" /> Editable brand typography
              </li>
              <li className="flex items-center gap-1.5">
                <Frame aria-hidden className="size-3" /> Device variants
              </li>
              <li className="flex items-center gap-1.5">
                <Badge variant="outline" className="px-1 py-0 text-[9px]">S02</Badge> Real uploads and saves
              </li>
            </ul>
          </div>
        </div>
      )}
    </aside>
  );
}
