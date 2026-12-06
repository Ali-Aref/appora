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
import { fixtureById } from '@appora/test-fixtures';
import { disposeRenderAssets, loadAssetsFromUrls, renderArtboardToDataUrl } from '@appora/renderer';
import {
  ChevronDown,
  Download,
  ExternalLink,
  FolderOpen,
  Home,
  Redo2,
  RotateCcw,
  Save,
  Store,
  Undo2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandMark } from '@/components/brand';
import { SaveTemplateDialog } from './save-template-dialog';
import { ExportDialog } from './export-dialog';
import { createZip, dataUrlToBytes } from '@/lib/studio/zip';
import { useStudio } from './studio-provider';

const fixtureOptions = ['phone', 'tablet', 'panorama', 'rtl', 'feature-matrix', 'responsive'];

function saveLabel(state: string): string {
  switch (state) {
    case 'unsaved':
      return 'Unsaved changes';
    case 'saving':
      return 'Saving…';
    case 'saved':
      return 'Saved';
    case 'conflict':
      return 'Revision conflict';
    case 'error':
      return 'Save failed';
    default:
      return 'Demo fixture';
  }
}

export function StudioTopbar() {
  const fixtureId = useStudio((state) => state.fixtureId);
  const document = useStudio((state) => state.document);
  const revision = useStudio((state) => state.revision);
  const assets = useStudio((state) => state.assets);
  const project = useStudio((state) => state.project);
  const release = useStudio((state) => state.release);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const canUndo = useStudio((state) => state.canUndo);
  const canRedo = useStudio((state) => state.canRedo);
  const undoLabel = useStudio((state) => state.undoLabel);
  const redoLabel = useStudio((state) => state.redoLabel);
  const saveState = useStudio((state) => state.saveState);
  const saveError = useStudio((state) => state.saveError);
  const conflictRevision = useStudio((state) => state.conflictRevision);
  const setFixture = useStudio((state) => state.setFixture);
  const undo = useStudio((state) => state.undo);
  const redo = useStudio((state) => state.redo);
  const saveNow = useStudio((state) => state.saveNow);
  const reloadLatest = useStudio((state) => state.reloadLatest);

  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const mode = useStudio((state) => state.mode);
  const isLocal = mode === 'local';
  const isProject = Boolean(project && release);

  function safeName(): string {
    const title = project?.name ?? fixtureId;
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function exportAllArtboards() {
    setExporting(true);
    let loaded;
    try {
      const urls: Record<string, string> = {};
      for (const asset of assets) urls[asset.id] = asset.contentUrl;
      loaded = await loadAssetsFromUrls(urls);
      const files: { name: string; data: Uint8Array }[] = [];
      for (let index = 0; index < document.artboards.length; index += 1) {
        const artboard = document.artboards[index]!;
        const result = await renderArtboardToDataUrl(document, index, {
          assets: loaded,
          scale: 1,
        });
        const slug = artboard.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        files.push({
          name: `${safeName() || 'appora'}-${String(index + 1).padStart(2, '0')}-${slug || 'screen'}-${result.width}x${result.height}.png`,
          data: dataUrlToBytes(result.dataUrl),
        });
      }
      const blob = createZip(files);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `${safeName() || 'appora'}-screens-${files.length}.zip`;
      window.document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success('All screens exported', {
        description: `${files.length} PNGs packaged in artboard order`,
      });
    } catch (error) {
      toast.error('Export failed', {
        description: error instanceof Error ? error.message : 'Unknown renderer error.',
      });
    } finally {
      if (loaded) disposeRenderAssets(loaded);
      setExporting(false);
    }
  }

  async function exportPng() {
    setExporting(true);
    let loaded;
    try {
      const urls: Record<string, string> = {};
      for (const asset of assets) urls[asset.id] = asset.contentUrl;
      loaded = await loadAssetsFromUrls(urls);
      const result = await renderArtboardToDataUrl(document, artboardIndex, {
        assets: loaded,
        scale: 1,
      });
      const anchor = window.document.createElement('a');
      anchor.href = result.dataUrl;
      anchor.download = `${safeName() || 'appora'}-${String(artboardIndex + 1).padStart(2, '0')}-${result.width}x${result.height}.png`;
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
      if (loaded) disposeRenderAssets(loaded);
      setExporting(false);
    }
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-3">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            aria-label={
              isProject ? (isLocal ? 'Back to local projects' : 'Back to project') : 'Back to home'
            }
          >
            <Link href={project ? (isLocal ? '/local' : `/dashboard/projects/${project.id}`) : '/'}>
              {project ? <FolderOpen aria-hidden /> : <Home aria-hidden />}
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {isProject ? (isLocal ? 'Local-only projects' : 'Back to project') : 'Home'}
        </TooltipContent>
      </Tooltip>

      <div className="flex items-center gap-2">
        <BrandMark className="size-7 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold leading-4 text-[var(--foreground)]">
            {project?.name ?? 'Appora studio'}
          </p>
          <p className="truncate text-[10px] leading-3 text-[var(--muted-foreground)]">
            {isProject
              ? `${release?.name ?? 'Release'} · ${isLocal ? 'Local-only, never uploaded' : document.metadata.fixture ? 'Demo content' : 'Persisted project'}`
              : 'Demo fixture · not persisted'}
          </p>
        </div>
      </div>

      <span className="mx-2 h-5 w-px bg-[var(--border)]" aria-hidden />

      {isProject ? (
        <Badge variant={isLocal ? 'warning' : 'outline'} className="hidden md:inline-flex">
          {isLocal ? 'Local-only' : `Revision ${revision}`}
        </Badge>
      ) : (
        <>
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
        </>
      )}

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
          title={saveError ?? undefined}
        >
          <Save aria-hidden className="size-3" />
          {saveLabel(saveState)}
        </span>

        {isProject ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void saveNow()}
                  aria-label="Save now"
                  loading={saveState === 'saving'}
                >
                  <Save aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Save now</TooltipContent>
            </Tooltip>
            {saveState === 'conflict' && !isLocal ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void reloadLatest()}
                    aria-label={`Reload latest revision${conflictRevision === null ? '' : ` ${conflictRevision}`}`}
                  >
                    <RotateCcw aria-hidden /> Reload
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Load the latest saved revision and discard local edits
                </TooltipContent>
              </Tooltip>
            ) : null}
          </>
        ) : (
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
        )}

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="sm" className="gap-1.5">
              Export <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Store-ready export</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setExportOpen(true)}>
              <Store aria-hidden />
              Validate, preview & export ZIP…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Quick download</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => void exportPng()} disabled={exporting}>
              <Download aria-hidden />
              {exporting ? 'Rendering…' : 'Download PNG (exact size)'}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void exportAllArtboards()} disabled={exporting}>
              <Download aria-hidden />
              {exporting ? 'Rendering…' : `Download all ${document.artboards.length} screens (ZIP)`}
            </DropdownMenuItem>
            {isProject ? (
              <DropdownMenuItem asChild>
                <Link href={isLocal ? '/local' : `/dashboard/projects/${project?.id}`}>
                  <FolderOpen aria-hidden /> {isLocal ? 'Local-only projects' : 'Project overview'}
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem asChild>
                <Link href={`/lab/render/${fixtureId}`} target="_blank">
                  <ExternalLink aria-hidden /> Compare in render lab
                </Link>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />

        {isProject && project && !isLocal ? (
          <div className="hidden sm:block">
            <SaveTemplateDialog
              projectId={project.id}
              projectName={project.name}
              workspaceId={project.workspaceId}
            />
          </div>
        ) : null}

        <Button asChild variant="primary" size="sm" className="ml-1">
          <Link
            href={
              isProject ? (isLocal ? '/local' : `/dashboard/projects/${project?.id}`) : '/dashboard'
            }
          >
            {isProject ? (isLocal ? 'Local projects' : 'Project') : 'Dashboard'}
          </Link>
        </Button>
      </div>
    </header>
  );
}
