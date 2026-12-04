'use client';

import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
} from '@appora/ui';
import { getFixture, fixtureById } from '@appora/test-fixtures';
import { disposeRenderAssets, loadAssetsFromUrls, renderArtboardToDataUrl } from '@appora/renderer';
import {
  ChevronDown,
  Download,
  ExternalLink,
  Home,
  Redo2,
  Save,
  Undo2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { fixtureAssetUrls } from '@/lib/fixtures';
import { useDemoStudio } from '@/lib/studio/demo-store';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandMark } from '@/components/brand';

const fixtureOptions = ['phone', 'tablet', 'panorama', 'rtl', 'feature-matrix'];

export function StudioTopbar() {
  const fixtureId = useDemoStudio((state) => state.fixtureId);
  const designDocument = useDemoStudio((state) => state.document);
  const artboardIndex = useDemoStudio((state) => state.artboardIndex);
  const canUndo = useDemoStudio((state) => state.canUndo);
  const canRedo = useDemoStudio((state) => state.canRedo);
  const undoLabel = useDemoStudio((state) => state.undoLabel);
  const redoLabel = useDemoStudio((state) => state.redoLabel);
  const saveState = useDemoStudio((state) => state.saveState);
  const setFixture = useDemoStudio((state) => state.setFixture);
  const undo = useDemoStudio((state) => state.undo);
  const redo = useDemoStudio((state) => state.redo);

  const [exporting, setExporting] = useState(false);
  const fixture = getFixture(fixtureId);

  async function exportPng() {
    setExporting(true);
    let assets;
    try {
      assets = await loadAssetsFromUrls(fixtureAssetUrls(fixtureId));
      const result = await renderArtboardToDataUrl(designDocument, artboardIndex, {
        assets,
        scale: 1,
      });
      const anchor = window.document.createElement('a');
      const safeName = fixture.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      anchor.href = result.dataUrl;
      anchor.download = `${safeName}-${artboardIndex + 1}-${result.width}x${result.height}.png`;
      window.document.body.append(anchor);
      anchor.click();
      anchor.remove();
      toast.success('PNG exported', {
        description: `${result.width} × ${result.height} · rendered in ${Math.round(result.renderMs)}ms`,
      });
    } catch (error) {
      toast.error('Export failed', {
        description: error instanceof Error ? error.message : 'Unknown renderer error.',
      });
    } finally {
      if (assets) disposeRenderAssets(assets);
      setExporting(false);
    }
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-3">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild variant="ghost" size="icon-sm" aria-label="Back to home">
            <Link href="/">
              <Home aria-hidden />
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Home</TooltipContent>
      </Tooltip>

      <div className="flex items-center gap-2">
        <BrandMark className="size-7 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold leading-4 text-[var(--foreground)]">
            Appora studio
          </p>
          <p className="truncate text-[10px] leading-3 text-[var(--muted-foreground)]">
            Demo fixture · not persisted
          </p>
        </div>
      </div>

      <span className="mx-2 h-5 w-px bg-[var(--border)]" aria-hidden />

      <label className="sr-only" htmlFor="fixture-select">
        Fixture
      </label>
      <select
        id="fixture-select"
        value={fixtureId}
        onChange={(event) => setFixture(event.target.value)}
        className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
      >
        {fixtureOptions.map((id) => {
          const item = fixtureById.get(id);
          return (
            <option key={id} value={id}>
              {item?.title ?? id}
            </option>
          );
        })}
      </select>

      <Badge variant="warning" className="hidden md:inline-flex">
        Demo data
      </Badge>

      <div className="ml-auto flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={undo}
              disabled={!canUndo}
              aria-label={undoLabel ? `Undo ${undoLabel}` : 'Undo'}
            >
              <Undo2 aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{undoLabel ? `Undo ${undoLabel}` : 'Nothing to undo'}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={redo}
              disabled={!canRedo}
              aria-label={redoLabel ? `Redo ${redoLabel}` : 'Redo'}
            >
              <Redo2 aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{redoLabel ? `Redo ${redoLabel}` : 'Nothing to redo'}</TooltipContent>
        </Tooltip>

        <span className="mx-1.5 h-5 w-px bg-[var(--border)]" aria-hidden />

        <span
          className="hidden items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] sm:flex"
          aria-live="polite"
        >
          <Save aria-hidden className="size-3" />
          {saveState === 'unsaved'
            ? 'Unsaved changes'
            : saveState === 'saved'
              ? 'Saved'
              : saveState === 'conflict'
                ? 'Revision conflict'
                : 'Demo fixture'}
        </span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button asChild variant="ghost" size="icon-sm" aria-label="Open render lab">
              <Link href={`/lab/render/${fixtureId}`} target="_blank">
                <ExternalLink aria-hidden />
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Open exact-size render lab</TooltipContent>
        </Tooltip>

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="sm" className="gap-1.5">
              Export <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Current artboard</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void exportPng()} disabled={exporting}>
              <Download aria-hidden />
              {exporting ? 'Rendering…' : 'Download PNG (exact size)'}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/lab/render/${fixtureId}`} target="_blank">
                <ExternalLink aria-hidden /> Compare in render lab
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button asChild variant="primary" size="sm" className="ml-1">
          <Link href="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </header>
  );
}
