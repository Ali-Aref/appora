'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Badge,
  Button,
  cn,
  toast,
} from '@appora/ui';
import {
  buildExportPlan,
  validateExportInput,
  type ExportIssue,
  type ExportJobStatus,
  type ExportManifest,
  type ExportRequest,
  type ExportTargetSnapshot,
  type ExportValidationResult,
} from '@appora/export-core';
import {
  enabledLocales,
  findLocale,
  resolveLocalizedDocument,
  sourceLocaleOf,
} from '@appora/localization-core';
import {
  listStoreSpecifications,
  listStoreTargets,
  storeTargetsForPreset,
  type StoreId,
  type StoreTarget,
} from '@appora/store-specs';
import type { DesignDocument } from '@appora/design-document';
import { exportLocalProject } from '@/lib/local/export';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  HardDrive,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Square,
  Store,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useStudio } from './studio-provider';
import { StorePreview } from './store-preview';

type ExportJobView = {
  id: string;
  status: ExportJobStatus;
  progress: number;
  fileCount: number;
  completedFiles: number;
  reusedFileCount: number;
  revision: number;
  releaseName?: string;
  releaseVersion?: string;
  baselineJobId: string | null;
  error: string | null;
  cancelRequested: boolean;
  createdAt: string;
  manifest: ExportManifest | null;
  checks: ExportValidationResult | null;
  files: {
    path: string;
    order: number;
    width: number;
    height: number;
    format: string;
    bytes: number;
    checksum: string;
  }[];
  zipBytes: number | null;
  downloadUrl: string | null;
};

const STORE_ORDER: StoreId[] = ['apple-app-store', 'google-play'];
const ALL_TARGETS = listStoreTargets();
const SPECIFICATIONS = listStoreSpecifications();

function specificationsForTargets(targets: readonly ExportTargetSnapshot[]) {
  const ids = new Set(targets.map((target) => target.specificationId));
  return SPECIFICATIONS.filter((specification) => ids.has(specification.id)).map(
    (specification) => ({
      id: specification.id,
      storeId: specification.storeId,
      name: specification.name,
      version: specification.version,
      verifiedAt: specification.verifiedAt,
    }),
  );
}

function targetSnapshot(target: StoreTarget): ExportTargetSnapshot {
  const specification =
    SPECIFICATIONS.find((entry) => entry.storeId === target.storeId) ?? SPECIFICATIONS[0]!;
  return {
    target,
    specificationId: specification.id,
    specificationVersion: specification.version,
    storeName: specification.name,
  };
}

function defaultTargetIds(document: DesignDocument): string[] {
  const ids = new Set<string>();
  for (const artboard of document.artboards) {
    if (!artboard.devicePresetId) continue;
    for (const target of storeTargetsForPreset(artboard.devicePresetId)) ids.add(target.id);
  }
  if (ids.size === 0) {
    ids.add('apple:iphone-dynamic-island-medium');
    ids.add('google:phone');
  }
  return [...ids];
}

function severityIcon(severity: ExportIssue['severity']) {
  if (severity === 'blocker') return <AlertTriangle aria-hidden className="size-3.5 shrink-0" />;
  if (severity === 'warning') return <AlertTriangle aria-hidden className="size-3.5 shrink-0" />;
  return <Info aria-hidden className="size-3.5 shrink-0" />;
}

export function ExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const document = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const fonts = useStudio((state) => state.fonts);
  const release = useStudio((state) => state.release);
  const project = useStudio((state) => state.project);
  const mode = useStudio((state) => state.mode);
  const addFeatureGraphicArtboard = useStudio((state) => state.addFeatureGraphicArtboard);

  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [selectedArtboardIds, setSelectedArtboardIds] = useState<string[]>([]);
  const [selectedLocales, setSelectedLocales] = useState<string[]>([]);
  const [previewLocale, setPreviewLocale] = useState<string>('');
  const [includeFeatureGraphic, setIncludeFeatureGraphic] = useState(false);
  const [format, setFormat] = useState<'auto' | 'png' | 'jpeg'>('auto');
  const [quality, setQuality] = useState(90);
  const [previewStore, setPreviewStore] = useState<StoreId>('apple-app-store');
  const [job, setJob] = useState<ExportJobView | null>(null);
  const [history, setHistory] = useState<ExportJobView[]>([]);
  const [baselineJobId, setBaselineJobId] = useState<string>('');
  const [localExport, setLocalExport] = useState<{
    filename: string;
    fileCount: number;
    bytes: number;
  } | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isLocal = mode === 'local';

  const featureArtboard = document.artboards.find(
    (artboard) => artboard.kind === 'feature-graphic',
  );
  const screenshotArtboards = document.artboards
    .map((artboard, index) => ({ artboard, index }))
    .filter(({ artboard }) => artboard.kind !== 'feature-graphic');

  useEffect(() => {
    if (!open) return;
    setTargetIds(defaultTargetIds(document));
    setSelectedArtboardIds(screenshotArtboards.map(({ artboard }) => artboard.id));
    const locales = enabledLocales(document).map((locale) => locale.id);
    setSelectedLocales(locales.length > 0 ? locales : [sourceLocaleOf(document)]);
    setPreviewLocale(locales[0] ?? sourceLocaleOf(document));
    setIncludeFeatureGraphic(Boolean(featureArtboard));
    setJob(null);
    setHistory([]);
    setBaselineJobId('');
    setLocalExport(null);
    setJobError(null);
    if (project && !isLocal) {
      const params = new URLSearchParams({ projectId: project.id });
      if (release) params.set('releaseId', release.id);
      void fetch(`/api/v1/exports?${params.toString()}`, { cache: 'no-store' })
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as {
            jobs?: ExportJobView[];
          } | null;
          if (response.ok && body?.jobs) setHistory(body.jobs);
        })
        .catch(() => undefined);
    }
    // Reset only when the dialog is opened; live document edits are handled below.
  }, [open]);

  useEffect(() => {
    if (open || selectedArtboardIds.length > 0) return;
    setSelectedArtboardIds(screenshotArtboards.map(({ artboard }) => artboard.id));
  }, [open, selectedArtboardIds.length, screenshotArtboards]);

  useEffect(() => {
    if (
      !job ||
      job.status === 'completed' ||
      job.status === 'failed' ||
      job.status === 'cancelled'
    ) {
      return;
    }
    const timer = setInterval(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/v1/exports/${job.id}`, { cache: 'no-store' });
          const body = (await response.json().catch(() => null)) as {
            job?: ExportJobView;
            error?: { message?: string };
          } | null;
          if (!response.ok || !body?.job) {
            setJobError(
              body?.error?.message ?? `Could not read export status (${response.status}).`,
            );
            return;
          }
          setJob(body.job);
          if (body.job.status === 'completed') {
            toast.success('Export ready', {
              description: `${body.job.completedFiles} files · ${Math.round((body.job.zipBytes ?? 0) / 1024)} KiB ZIP`,
            });
          }
        } catch (error) {
          setJobError(error instanceof Error ? error.message : 'Could not read export status.');
        }
      })();
    }, 1200);
    return () => clearInterval(timer);
  }, [job]);

  const targets = useMemo(
    () =>
      targetIds
        .map((id) => ALL_TARGETS.find((target) => target.id === id))
        .filter(Boolean) as StoreTarget[],
    [targetIds],
  );
  const targetSnapshots = useMemo(() => targets.map(targetSnapshot), [targets]);
  const specifications = useMemo(
    () => specificationsForTargets(targetSnapshots),
    [targetSnapshots],
  );
  const artboardSelection = useMemo(() => {
    const ids = [...selectedArtboardIds];
    if (includeFeatureGraphic && featureArtboard) ids.push(featureArtboard.id);
    return ids;
  }, [selectedArtboardIds, includeFeatureGraphic, featureArtboard]);

  const request: ExportRequest = useMemo(
    () => ({
      releaseId: release?.id ?? 'demo',
      targetIds: targets.map((target) => target.id),
      artboardIds: artboardSelection,
      includeFeatureGraphic,
      format,
      quality,
      locale: selectedLocales[0] ?? sourceLocaleOf(document),
      locales: selectedLocales,
      ...(baselineJobId ? { baselineJobId } : {}),
    }),
    [
      release?.id,
      targets,
      artboardSelection,
      includeFeatureGraphic,
      format,
      quality,
      selectedLocales,
      baselineJobId,
      document,
    ],
  );

  const validation = useMemo(
    () =>
      validateExportInput({
        document,
        assets: assets.map((asset) => ({
          id: asset.id,
          kind: asset.kind ?? 'capture',
          storageKey: 'preview',
          mimeType: 'image/png',
          width: asset.width,
          height: asset.height,
          byteSize: 0,
          sha256: 'preview',
          originalName: asset.originalName,
        })),
        fonts: fonts.map((font) => ({
          id: font.id,
          family: font.family,
          weight: font.weight,
          style: font.style,
          storageKey: 'preview',
          mimeType: font.mimeType ?? 'font/woff2',
          byteSize: 0,
        })),
        request,
        targets: targetSnapshots,
        specifications,
        appPlatform: 'universal',
        presetIdsByArtboard: Object.fromEntries(
          document.artboards.map((artboard) => [artboard.id, artboard.devicePresetId]),
        ),
      }),
    [document, assets, fonts, request, targetSnapshots, specifications],
  );

  const plan = useMemo(
    () =>
      buildExportPlan({
        document,
        request,
        targets: targetSnapshots,
      }),
    [document, request, targetSnapshots],
  );

  const selectedStores = STORE_ORDER.filter((storeId) =>
    targets.some((target) => target.storeId === storeId),
  );
  const activePreviewStore = selectedStores.includes(previewStore)
    ? previewStore
    : (selectedStores[0] ?? previewStore);
  const previewTarget =
    targets.find((target) => target.storeId === activePreviewStore) ?? targets[0];
  const activePreviewLocale = selectedLocales.includes(previewLocale)
    ? previewLocale
    : (selectedLocales[0] ?? sourceLocaleOf(document));
  const previewDocument = useMemo(
    () => resolveLocalizedDocument(document, activePreviewLocale).document,
    [document, activePreviewLocale],
  );

  function toggleLocale(localeId: string) {
    setSelectedLocales((current) =>
      current.includes(localeId)
        ? current.length > 1
          ? current.filter((entry) => entry !== localeId)
          : current
        : [...current, localeId],
    );
  }

  function toggleTarget(id: string) {
    setTargetIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    );
  }

  function toggleArtboard(id: string) {
    setSelectedArtboardIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    );
  }

  async function startExport() {
    if (isLocal) {
      setSubmitting(true);
      setJobError(null);
      try {
        const result = await exportLocalProject({
          projectName: project?.name ?? 'Local project',
          releaseVersion: release?.version ?? '1.0',
          document,
          assets: assets.map((asset) => ({
            id: asset.id,
            originalName: asset.originalName,
            width: asset.width,
            height: asset.height,
            contentUrl: asset.contentUrl,
          })),
          request,
          targets: targetSnapshots,
        });
        const objectUrl = URL.createObjectURL(result.blob);
        const anchor = window.document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = result.filename;
        window.document.body.append(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(objectUrl);
        setLocalExport(result);
        toast.success('Local export ready', {
          description: `${result.fileCount} files · ${Math.round(result.bytes / 1024)} KiB ZIP · nothing uploaded`,
        });
      } catch (error) {
        setJobError(error instanceof Error ? error.message : 'Could not render the local export.');
      } finally {
        setSubmitting(false);
      }
      return;
    }
    if (!release) {
      toast.error('Save this project first', {
        description: 'Store exports require a persisted project revision.',
      });
      return;
    }
    setSubmitting(true);
    setJobError(null);
    try {
      const response = await fetch('/api/v1/exports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...request,
          idempotencyKey: `export-${release.id}-${Date.now()}`,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        job?: ExportJobView;
        error?: { message?: string; details?: { issues?: ExportIssue[] } };
      } | null;
      if (!response.ok || !body?.job) {
        const detail = body?.error?.details?.issues?.[0]?.message;
        throw new Error(
          detail ?? body?.error?.message ?? `Export failed to start (${response.status}).`,
        );
      }
      setJob(body.job);
      setHistory((current) => [body.job!, ...current.filter((item) => item.id !== body.job!.id)]);
      toast.info('Export queued', { description: `${body.job.fileCount} files will be rendered.` });
    } catch (error) {
      setJobError(error instanceof Error ? error.message : 'Could not start the export.');
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelExport() {
    if (!job) return;
    setJobError(null);
    try {
      const response = await fetch(`/api/v1/exports/${job.id}/cancel`, { method: 'POST' });
      const body = (await response.json().catch(() => null)) as {
        job?: ExportJobView;
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.job) throw new Error(body?.error?.message ?? 'Could not cancel.');
      setJob(body.job);
    } catch (error) {
      setJobError(error instanceof Error ? error.message : 'Could not cancel the export.');
    }
  }

  async function retryExport() {
    if (!job) return;
    setJobError(null);
    try {
      const response = await fetch(`/api/v1/exports/${job.id}/retry`, { method: 'POST' });
      const body = (await response.json().catch(() => null)) as {
        job?: ExportJobView;
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.job) throw new Error(body?.error?.message ?? 'Could not retry.');
      setJob(body.job);
    } catch (error) {
      setJobError(error instanceof Error ? error.message : 'Could not retry the export.');
    }
  }

  async function retryHistoryJob(jobId: string) {
    setJobError(null);
    try {
      const response = await fetch(`/api/v1/exports/${jobId}/retry`, { method: 'POST' });
      const body = (await response.json().catch(() => null)) as {
        job?: ExportJobView;
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.job) throw new Error(body?.error?.message ?? 'Could not retry.');
      setJob(body.job);
      setHistory((current) => [body.job!, ...current.filter((item) => item.id !== jobId)]);
    } catch (error) {
      setJobError(error instanceof Error ? error.message : 'Could not retry the export.');
    }
  }

  const issueGroups = (['blocker', 'warning', 'note'] as const).map((severity) => ({
    severity,
    issues: validation.issues.filter((issue) => issue.severity === severity),
  }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto p-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Store aria-hidden className="size-4 text-[var(--accent)]" /> Export to store
          </DialogTitle>
          <DialogDescription>
            Validate the design, inspect a storefront approximation and render an immutable ZIP.
            Validation never guarantees store approval.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-4">
            <section className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Store targets
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {STORE_ORDER.map((storeId) => {
                  const specification = SPECIFICATIONS.find((entry) => entry.storeId === storeId);
                  if (!specification) return null;
                  return (
                    <div key={storeId} className="rounded-lg border border-[var(--border)] p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-[var(--foreground)]">
                          {specification.name}
                        </p>
                        <Badge variant="outline" className="text-[8px]">
                          v{specification.version}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[9px] text-[var(--muted-foreground)]">
                        Verified {specification.verifiedAt}
                      </p>
                      <div className="mt-2 space-y-1">
                        {specification.targets.map((target) => (
                          <label
                            key={target.id}
                            className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[10px] hover:bg-[var(--surface-muted)]"
                          >
                            <input
                              type="checkbox"
                              className="size-3"
                              checked={targetIds.includes(target.id)}
                              onChange={() => toggleTarget(target.id)}
                            />
                            <span className="min-w-0 flex-1 truncate">{target.label}</span>
                            <span className="shrink-0 font-mono text-[8px] text-[var(--muted-foreground)]">
                              {target.count.min}–{target.count.max}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Screens
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[9px]"
                  onClick={() =>
                    setSelectedArtboardIds(screenshotArtboards.map(({ artboard }) => artboard.id))
                  }
                >
                  Select all {screenshotArtboards.length}
                </Button>
              </div>
              <div className="space-y-1">
                {screenshotArtboards.map(({ artboard, index }) => (
                  <label
                    key={artboard.id}
                    className="flex items-center gap-2 rounded border border-[var(--border)] px-2 py-1 text-[10px]"
                  >
                    <input
                      type="checkbox"
                      className="size-3"
                      checked={selectedArtboardIds.includes(artboard.id)}
                      onChange={() => toggleArtboard(artboard.id)}
                    />
                    <span className="w-5 shrink-0 font-mono text-[9px] text-[var(--muted-foreground)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{artboard.name}</span>
                    <span className="shrink-0 font-mono text-[8px] text-[var(--muted-foreground)]">
                      {artboard.width}×{artboard.height}
                    </span>
                  </label>
                ))}
              </div>

              <div className="rounded-lg border border-[var(--border)] p-2">
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-[var(--foreground)]">
                      Google Play feature graphic
                    </span>
                    <span className="block text-[9px] text-[var(--muted-foreground)]">
                      Dedicated 1024×500 JPEG or 24-bit PNG without alpha.
                    </span>
                  </span>
                  {featureArtboard ? (
                    <label className="flex items-center gap-1 text-[9px]">
                      <input
                        type="checkbox"
                        className="size-3"
                        checked={includeFeatureGraphic}
                        onChange={(event) => setIncludeFeatureGraphic(event.target.checked)}
                      />
                      Include
                    </label>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-6 px-2 text-[9px]"
                      onClick={() => {
                        addFeatureGraphicArtboard();
                        setIncludeFeatureGraphic(true);
                      }}
                    >
                      <Plus aria-hidden className="size-2.5" /> Add artboard
                    </Button>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Locales
                </p>
                <span className="text-[9px] text-[var(--muted-foreground)]">
                  {selectedLocales.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {enabledLocales(document).map((locale) => {
                  const active = selectedLocales.includes(locale.id);
                  return (
                    <button
                      key={locale.id}
                      type="button"
                      onClick={() => toggleLocale(locale.id)}
                      aria-pressed={active}
                      aria-label={`Include ${locale.name}`}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[9px] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                          : 'border-[var(--border)] text-[var(--muted-foreground)]',
                      )}
                    >
                      {locale.nativeName} · {locale.id}
                      {locale.direction === 'rtl' ? ' · RTL' : ''}
                    </button>
                  );
                })}
              </div>
              <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
                Every store target × locale produces its own folder and manifest entries. Store
                locale mappings are applied where configured.
              </p>
            </section>

            <section className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[10px]">
                <span className="block font-medium text-[var(--foreground)]">Format</span>
                <select
                  value={format}
                  onChange={(event) => setFormat(event.target.value as typeof format)}
                  className="h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px]"
                >
                  <option value="auto">Auto per store (recommended)</option>
                  <option value="png">PNG</option>
                  <option value="jpeg">JPEG</option>
                </select>
              </label>
              <label className="space-y-1 text-[10px]">
                <span className="block font-medium text-[var(--foreground)]">JPEG quality</span>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="w-full"
                />
                <span className="block text-right font-mono text-[9px] text-[var(--muted-foreground)]">
                  {quality}
                </span>
              </label>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Validation
                </p>
                <div className="flex gap-1">
                  <Badge
                    variant={validation.blockers > 0 ? 'danger' : 'success'}
                    className="text-[8px]"
                  >
                    {validation.blockers} blockers
                  </Badge>
                  <Badge
                    variant={validation.warnings > 0 ? 'warning' : 'outline'}
                    className="text-[8px]"
                  >
                    {validation.warnings} warnings
                  </Badge>
                  <Badge variant="outline" className="text-[8px]">
                    {validation.notes} notes
                  </Badge>
                </div>
              </div>
              <div className="max-h-52 space-y-1 overflow-y-auto">
                {validation.issues.length === 0 ? (
                  <p className="border-[var(--success)]/30 flex items-center gap-1.5 rounded border bg-[var(--success-soft)] px-2 py-1.5 text-[10px] text-[var(--success)]">
                    <CheckCircle2 aria-hidden className="size-3" /> No technical issues found.
                  </p>
                ) : null}
                {issueGroups.map((group) =>
                  group.issues.map((issue, index) => (
                    <p
                      key={`${group.severity}-${issue.code}-${index}`}
                      className={cn(
                        'flex items-start gap-1.5 rounded border px-2 py-1.5 text-[9px] leading-3',
                        group.severity === 'blocker'
                          ? 'border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)]'
                          : group.severity === 'warning'
                            ? 'border-[var(--warning)]/30 bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]',
                      )}
                    >
                      {severityIcon(group.severity)}
                      <span className="min-w-0 flex-1">
                        <span className="font-mono text-[8px] opacity-70">{issue.code}</span>{' '}
                        {issue.message}
                      </span>
                    </p>
                  )),
                )}
              </div>
            </section>
          </div>

          <div className="space-y-3">
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Storefront preview
                </p>
                <div className="flex gap-1">
                  {selectedStores.map((storeId) => (
                    <Button
                      key={storeId}
                      type="button"
                      variant={activePreviewStore === storeId ? 'secondary' : 'ghost'}
                      size="sm"
                      className="h-6 px-2 text-[9px]"
                      onClick={() => setPreviewStore(storeId)}
                    >
                      {storeId === 'apple-app-store' ? 'App Store' : 'Google Play'}
                    </Button>
                  ))}
                </div>
              </div>
              {selectedLocales.length > 1 ? (
                <div className="flex flex-wrap gap-1">
                  {selectedLocales.map((localeId) => (
                    <Button
                      key={localeId}
                      type="button"
                      variant={activePreviewLocale === localeId ? 'secondary' : 'ghost'}
                      size="sm"
                      className="h-6 px-2 text-[9px]"
                      onClick={() => setPreviewLocale(localeId)}
                    >
                      {findLocale(document, localeId)?.nativeName ?? localeId}
                    </Button>
                  ))}
                </div>
              ) : null}
              {previewTarget ? (
                <StorePreview
                  document={previewDocument}
                  assets={assets}
                  storeId={previewTarget.storeId}
                  targetLabel={previewTarget.label}
                  appName={project?.name ?? 'Appora demo'}
                  locale={activePreviewLocale}
                  initialTheme="light"
                />
              ) : (
                <p className="rounded border border-dashed border-[var(--border-strong)] p-4 text-[10px] text-[var(--muted-foreground)]">
                  Select at least one store target to preview its product page.
                </p>
              )}
            </section>

            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="flex items-center justify-between gap-2 text-[11px] font-medium text-[var(--foreground)]">
                <span className="flex items-center gap-1.5">
                  <FileArchive aria-hidden className="size-3.5" /> Export summary
                </span>
                <span className="font-mono">{validation.fileCount} files</span>
              </p>
              <p className="mt-1 text-[9px] leading-4 text-[var(--muted-foreground)]">
                {targets.length} target{targets.length === 1 ? '' : 's'} ×{' '}
                {selectedArtboardIds.length} screenshot{selectedArtboardIds.length === 1 ? '' : 's'}{' '}
                × {selectedLocales.length} locale{selectedLocales.length === 1 ? '' : 's'}
                {includeFeatureGraphic ? ' + feature graphic' : ''}. Files are rendered at exact
                store dimensions with flattened alpha and a SHA-256 manifest.
              </p>
              {plan.length > 0 ? (
                <div className="mt-2 max-h-28 overflow-y-auto rounded border border-[var(--border)] bg-[var(--surface)] p-1.5">
                  {plan.map((item) => (
                    <p
                      key={item.path}
                      className="truncate font-mono text-[8px] text-[var(--muted-foreground)]"
                    >
                      {item.path} · {item.width}×{item.height}
                    </p>
                  ))}
                </div>
              ) : null}
            </section>

            {isLocal ? (
              <section className="border-[var(--warning)]/30 rounded-lg border bg-[var(--warning-soft)] p-3 text-[10px] text-[var(--warning)]">
                <p className="flex items-center gap-1.5 font-medium">
                  <HardDrive aria-hidden className="size-3.5" /> Local-only export
                </p>
                <p className="mt-1 leading-4">
                  Every file is rendered in this browser and packaged here. Captures, documents and
                  derived artwork are not uploaded. Keep this tab open until the ZIP downloads.
                </p>
              </section>
            ) : history.length > 0 ? (
              <section className="space-y-2 rounded-lg border border-[var(--border)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-[var(--foreground)]">Export history</p>
                  <Badge variant="outline" className="text-[8px]">
                    {history.length}
                  </Badge>
                </div>
                <label className="block space-y-1 text-[9px]">
                  <span className="block text-[var(--muted-foreground)]">
                    Reuse unchanged outputs from a previous snapshot
                  </span>
                  <select
                    value={baselineJobId}
                    onChange={(event) => setBaselineJobId(event.target.value)}
                    className="h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px]"
                  >
                    <option value="">Render every output</option>
                    {history
                      .filter((item) => item.status === 'completed')
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          Revision {item.revision} · {item.completedFiles} files ·{' '}
                          {new Date(item.createdAt).toLocaleString()}
                        </option>
                      ))}
                  </select>
                </label>
                <p className="text-[9px] leading-3 text-[var(--muted-foreground)]">
                  Reuse only happens when document, assets, fonts, renderer and spec hashes match.
                </p>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {history.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-1.5 rounded border border-[var(--border)] px-2 py-1 text-[9px]"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-[var(--foreground)]">
                          Rev {item.revision} · {item.status}
                        </span>
                        <span className="block truncate text-[var(--muted-foreground)]">
                          {item.completedFiles}/{item.fileCount} files
                          {item.reusedFileCount > 0
                            ? ` · ${item.reusedFileCount} reused`
                            : ''} · {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </span>
                      {item.downloadUrl ? (
                        <a
                          href={item.downloadUrl}
                          className="rounded px-1.5 py-0.5 text-[var(--accent)] underline-offset-2 hover:underline"
                        >
                          Download
                        </a>
                      ) : null}
                      {item.status === 'failed' || item.status === 'cancelled' ? (
                        <button
                          type="button"
                          onClick={() => void retryHistoryJob(item.id)}
                          className="rounded px-1.5 py-0.5 text-[var(--foreground)] underline-offset-2 hover:underline"
                        >
                          Retry
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {localExport ? (
              <section className="border-[var(--success)]/30 rounded-lg border bg-[var(--success-soft)] p-3 text-[10px] text-[var(--success)]">
                <p className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 aria-hidden className="size-3.5" /> Local ZIP ready
                </p>
                <p className="mt-1 leading-4">
                  {localExport.filename} · {localExport.fileCount} files ·{' '}
                  {Math.round(localExport.bytes / 1024)} KiB. The download was started from this
                  browser only.
                </p>
              </section>
            ) : null}

            {job ? (
              <section
                className="space-y-2 rounded-lg border border-[var(--border)] p-3"
                aria-live="polite"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="flex items-center gap-1.5 font-medium text-[var(--foreground)]">
                    {job.status === 'completed' ? (
                      <CheckCircle2 aria-hidden className="size-3.5 text-[var(--success)]" />
                    ) : job.status === 'failed' || job.status === 'cancelled' ? (
                      <AlertTriangle aria-hidden className="size-3.5 text-[var(--danger)]" />
                    ) : (
                      <Loader2 aria-hidden className="size-3.5 animate-spin text-[var(--accent)]" />
                    )}
                    {job.status === 'processing'
                      ? `Rendering ${job.completedFiles}/${job.fileCount}`
                      : job.status[0]!.toUpperCase() + job.status.slice(1)}
                  </span>
                  <span className="font-mono text-[9px] text-[var(--muted-foreground)]">
                    {job.progress}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width]"
                    style={{ width: `${job.progress}%` }}
                  />
                </div>
                {job.error ? (
                  <p className="text-[9px] leading-3 text-[var(--danger)]">{job.error}</p>
                ) : null}
                {jobError ? (
                  <p className="text-[9px] leading-3 text-[var(--danger)]">{jobError}</p>
                ) : null}
                {job.manifest ? (
                  <p className="text-[9px] text-[var(--muted-foreground)]">
                    Manifest: {job.manifest.files.length} files ·{' '}
                    {job.manifest.specifications.map((spec) => `${spec.version}`).join(', ')} ·
                    checksums recorded.
                  </p>
                ) : null}
                {job.reusedFileCount > 0 ? (
                  <p className="text-[9px] text-[var(--success)]">
                    {job.reusedFileCount} unchanged file
                    {job.reusedFileCount === 1 ? '' : 's'} reused from a matching baseline snapshot.
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-1.5">
                  {job.downloadUrl ? (
                    <Button asChild variant="primary" size="sm">
                      <a href={job.downloadUrl}>
                        <Download aria-hidden /> Download ZIP (
                        {Math.round((job.zipBytes ?? 0) / 1024)} KiB)
                      </a>
                    </Button>
                  ) : null}
                  {job.status === 'processing' || job.status === 'queued' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void cancelExport()}
                    >
                      <Square aria-hidden /> Cancel
                    </Button>
                  ) : null}
                  {job.status === 'failed' || job.status === 'cancelled' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void retryExport()}
                    >
                      <RefreshCw aria-hidden /> Retry
                    </Button>
                  ) : null}
                </div>
                {job.files.length > 0 ? (
                  <div className="max-h-24 overflow-y-auto rounded bg-[var(--surface-muted)] p-1.5">
                    {job.files.map((file) => (
                      <p
                        key={file.path}
                        className="truncate font-mono text-[8px] text-[var(--muted-foreground)]"
                      >
                        {file.path} · {file.width}×{file.height} · {file.checksum.slice(0, 12)}…
                      </p>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => void startExport()}
            loading={submitting}
            disabled={
              !release || validation.blockers > 0 || validation.fileCount === 0 || submitting
            }
          >
            <FileArchive aria-hidden />
            {validation.blockers > 0
              ? `Fix ${validation.blockers} blocker${validation.blockers === 1 ? '' : 's'}`
              : `Export ${validation.fileCount} files`}
          </Button>
        </DialogFooter>
        {!release ? (
          <p className="text-center text-[9px] text-[var(--muted-foreground)]">
            Demo fixtures can be validated and previewed, but only persisted project revisions can
            be exported.
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
