'use client';

import type { DesignDocument } from '@appora/design-document';
import type { StoreId } from '@appora/store-specs';
import { Badge, Button, cn } from '@appora/ui';
import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { ArtboardThumbnail } from './artboard-thumbnail';
import type { StudioAsset } from '@/lib/studio/store';

export type StorePreviewProps = {
  document: DesignDocument;
  assets: StudioAsset[];
  storeId: StoreId;
  targetLabel: string;
  appName: string;
  locale: string;
  initialTheme?: 'light' | 'dark';
};

/**
 * Deliberately a storefront approximation, not a pixel copy of the stores.
 * It exercises screenshot order, aspect ratio, orientation and the feature
 * graphic without implying review approval.
 */
export function StorePreview({
  document,
  assets,
  storeId,
  targetLabel,
  appName,
  locale,
  initialTheme = 'light',
}: StorePreviewProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>(initialTheme);
  const screens = document.artboards
    .map((artboard, index) => ({ artboard, index }))
    .filter(({ artboard }) => artboard.kind !== 'feature-graphic');
  const feature = document.artboards.find((artboard) => artboard.kind === 'feature-graphic');
  const featureIndex = feature ? document.artboards.indexOf(feature) : -1;
  const apple = storeId === 'apple-app-store';

  return (
    <section
      aria-label={`${apple ? 'App Store' : 'Google Play'} preview approximation`}
      className={cn(
        'overflow-hidden rounded-xl border shadow-[var(--shadow-sm)]',
        theme === 'dark'
          ? 'border-neutral-700 bg-neutral-950 text-neutral-100'
          : 'border-neutral-200 bg-white text-neutral-900',
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-current/10 px-3 py-2">
        <div className="flex items-center gap-2">
          <Badge variant={apple ? 'outline' : 'success'} className="text-[9px]">
            {apple ? 'App Store' : 'Google Play'}
          </Badge>
          <span className="text-[10px] opacity-60">{targetLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-mono text-[9px] opacity-50">{locale}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Switch preview to ${theme === 'light' ? 'dark' : 'light'} mode`}
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          >
            {theme === 'light' ? <Moon aria-hidden /> : <Sun aria-hidden />}
          </Button>
        </div>
      </div>

      <div className={cn('px-3 py-3', apple ? 'space-y-3' : 'space-y-4')}>
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'grid size-12 shrink-0 place-items-center rounded-xl text-lg font-bold',
              apple ? 'bg-neutral-200 text-neutral-700' : 'bg-emerald-500 text-white',
            )}
            aria-hidden
          >
            {appName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{appName}</p>
            <p className="truncate text-[10px] opacity-60">
              {apple ? 'Productivity · In-App Purchases' : 'Contains ads · In-app purchases'}
            </p>
            <p className="mt-0.5 text-[9px] opacity-50">
              {apple ? '★★★★★ 4.8 · 12K ratings' : '4.7 ★ · 12K reviews · 1M+ downloads'}
            </p>
          </div>
          <div
            className={cn(
              'rounded-full px-3 py-1 text-[10px] font-semibold',
              apple ? 'bg-blue-600 text-white' : 'bg-emerald-600 text-white',
            )}
          >
            {apple ? 'GET' : 'Install'}
          </div>
        </div>

        {!apple && feature && featureIndex >= 0 ? (
          <div className="overflow-hidden rounded-lg border border-current/10">
            <ArtboardThumbnail
              document={document}
              index={featureIndex}
              assets={assets}
              maxWidth={560}
              maxHeight={274}
              alt="Google Play feature graphic preview"
            />
          </div>
        ) : null}

        <div className="scrollbar-thin flex gap-2 overflow-x-auto pb-1">
          {screens.map(({ artboard, index }) => {
            const portrait = artboard.height >= artboard.width;
            return (
              <figure key={artboard.id} className="shrink-0">
                <div
                  className={cn(
                    'overflow-hidden border border-current/10 bg-neutral-100',
                    apple ? 'rounded-[18px]' : 'rounded-md',
                  )}
                >
                  <ArtboardThumbnail
                    document={document}
                    index={index}
                    assets={assets}
                    maxWidth={portrait ? 128 : 220}
                    maxHeight={portrait ? 260 : 132}
                    alt={`${artboard.name} store preview`}
                  />
                </div>
                <figcaption className="mt-1 max-w-[128px] truncate text-[8px] opacity-50">
                  {index + 1}. {artboard.name}
                </figcaption>
              </figure>
            );
          })}
        </div>

        <p className="text-[9px] leading-3 opacity-50">
          Screenshot order follows the document. This simulation is an approximation of the
          storefront layout, not a guarantee of review approval.
        </p>
      </div>
    </section>
  );
}
