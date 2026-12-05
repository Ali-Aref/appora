'use client';

import { ArtboardThumbnail } from './artboard-thumbnail';
import { useStudio, useStudioStore } from './studio-provider';
import {
  createDeviceVariant,
  findVariant,
  variantOverrideCount,
  type DesignCommand,
} from '@appora/editor-core';
import {
  DEFAULT_LOCALE_NAMES,
  buildStringCatalog,
  defaultLocaleDefinition,
  enabledLocales,
  exportTranslations,
  findLocale,
  importTranslations,
  localizedCaptureSlot,
  resolveLocalizedDocument,
  sourceLocaleOf,
  translationHealth,
  type TranslationFileFormat,
  type TranslationImportResult,
} from '@appora/localization-core';
import {
  localizedStringKey,
  createId,
  type CaptureSlot,
  type GlossaryTerm,
  type Layer,
  type LocaleDefinition,
  type TranslationStatus,
} from '@appora/design-document';
import {
  Badge,
  Button,
  Input,
  PanelDescription,
  PanelTitle,
  Textarea,
  cn,
  toast,
} from '@appora/ui';
import {
  AlertTriangle,
  Check,
  Download,
  FileCheck2,
  Globe2,
  Languages,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';

type Filter = 'all' | 'missing' | 'stale' | 'draft' | 'reviewed';

const LOCALE_PRESETS = Object.keys(DEFAULT_LOCALE_NAMES);
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'missing', label: 'Missing' },
  { id: 'stale', label: 'Stale' },
  { id: 'draft', label: 'Draft' },
  { id: 'reviewed', label: 'Reviewed' },
];

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  window.document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function deviceAndImageLayers(layers: readonly Layer[]): Layer[] {
  const found: Layer[] = [];
  const walk = (items: readonly Layer[]) => {
    for (const layer of items) {
      if (layer.type === 'device' || layer.type === 'image') found.push(layer);
      if (layer.type === 'group') walk(layer.children);
    }
  };
  walk(layers);
  return found;
}

export function StudioLocalizationPanel() {
  const document = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerId = useStudio((state) => state.selectedLayerId);
  const activeVariantId = useStudio((state) => state.activeVariantId);
  const setActiveVariant = useStudio((state) => state.setActiveVariant);
  const store = useStudioStore();

  const localeList = enabledLocales(document);
  const sourceLocale = sourceLocaleOf(document);
  const [activeLocaleId, setActiveLocaleId] = useState(
    localeList.find((locale) => locale.id !== sourceLocale)?.id ??
      localeList[0]?.id ??
      sourceLocale,
  );
  const activeLocale =
    findLocale(document, activeLocaleId) ?? localeList[0] ?? defaultLocaleDefinition(sourceLocale);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [preset, setPreset] = useState(
    LOCALE_PRESETS.includes('de-DE') ? 'de-DE' : (LOCALE_PRESETS[0] ?? 'de-DE'),
  );
  const [importReport, setImportReport] = useState<TranslationImportResult | null>(null);
  const [glossaryTerm, setGlossaryTerm] = useState('');

  const catalog = useMemo(() => buildStringCatalog(document), [document]);
  const health = useMemo(
    () => translationHealth(document, activeLocale.id),
    [document, activeLocale.id],
  );
  const resolved = useMemo(
    () => resolveLocalizedDocument(document, activeLocale.id),
    [document, activeLocale.id],
  );
  const artboard = document.artboards[artboardIndex] ?? document.artboards[0];
  const resolvedIndex = Math.max(
    0,
    resolved.document.artboards.findIndex((entry) => entry.id === artboard?.id),
  );
  const localeVariant = document.variants.find((variant) => variant.locale === activeLocale.id);
  const activeVariant = activeVariantId ? findVariant(document, activeVariantId) : undefined;
  const selectedLayer = (() => {
    if (!selectedLayerId || !artboard) return undefined;
    const walk = (layers: readonly Layer[]): Layer | undefined => {
      for (const layer of layers) {
        if (layer.id === selectedLayerId) return layer;
        if (layer.type === 'group') {
          const child = walk(layer.children);
          if (child) return child;
        }
      }
      return undefined;
    };
    return walk(artboard.layers) ?? walk(document.sharedLayers);
  })();

  const filteredEntries = catalog.entries.filter((entry) => {
    const translation = entry.translations[activeLocale.id];
    if (filter === 'missing' && translation?.value.trim()) return false;
    if (filter === 'stale' && translation?.status !== 'stale') return false;
    if (filter === 'draft' && translation?.status !== 'draft') return false;
    if (filter === 'reviewed' && translation?.status !== 'reviewed') return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return (
      entry.key.toLowerCase().includes(needle) ||
      entry.sourceText.toLowerCase().includes(needle) ||
      (translation?.value ?? '').toLowerCase().includes(needle)
    );
  });

  function run(commands: DesignCommand[], label: string) {
    store.getState().runCommands(label, commands);
  }

  function addLocale() {
    const existing = document.localization.locales.find((locale) => locale.id === preset);
    if (existing) {
      setActiveLocaleId(preset);
      if (!existing.enabled) setLocale(preset, { enabled: true });
      return;
    }
    run([{ type: 'locale.add', locale: defaultLocaleDefinition(preset) }], 'Add locale');
    setActiveLocaleId(preset);
    toast.success(`${preset} added`, {
      description: 'Translation rows and store locale mappings are ready.',
    });
  }

  function setLocale(localeId: string, patch: Partial<Omit<LocaleDefinition, 'id'>>) {
    run([{ type: 'locale.update', localeId, patch }], 'Update locale');
  }

  function removeLocale(localeId: string) {
    if (localeId === sourceLocale) return;
    run([{ type: 'locale.remove', localeId }], 'Remove locale');
    if (activeLocaleId === localeId) setActiveLocaleId(sourceLocale);
  }

  function setTranslation(key: string, value: string, status?: TranslationStatus) {
    store.getState().execute({
      type: 'translation.set',
      id: createId('str'),
      key,
      locale: activeLocale.id,
      value,
      ...(status ? { status } : {}),
    });
  }

  function setStatus(key: string, status: TranslationStatus) {
    const row = document.strings.find(
      (entry) => localizedStringKey(entry) === key && entry.locale === activeLocale.id,
    );
    if (!row) {
      toast.info('Add a translation first', {
        description: 'Review status applies to an existing translation row.',
      });
      return;
    }
    run(
      [{ type: 'translation.status.set', key, locale: activeLocale.id, status }],
      'Change translation status',
    );
  }

  function bindSelected() {
    if (!selectedLayer || selectedLayer.type !== 'text') return;
    const key =
      selectedLayer.stringId ??
      `string-${selectedLayer.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80)}-${selectedLayer.id.slice(-5)}`;
    run(
      [{ type: 'text.style.set', layerId: selectedLayer.id, patch: { stringId: key } }],
      'Bind text to string ID',
    );
    toast.success('String ID bound', { description: key });
  }

  function importFile(file: File, format: TranslationFileFormat) {
    const reader = new FileReader();
    reader.onload = () => {
      const result = importTranslations(document, String(reader.result ?? ''), format);
      setImportReport(result);
      if (result.rows.length > 0) {
        const commands = result.rows.map((row) => ({
          type: 'translation.set' as const,
          id: createId('str'),
          key: row.key,
          locale: row.locale,
          value: row.value,
          status: row.status,
        }));
        run(commands, 'Import translations');
      }
      if (result.errors.length > 0 || result.conflicts.length > 0) {
        toast.error('Translation import needs review', {
          description: `${result.rows.length} applied · ${result.errors.length} rejected · ${result.conflicts.length} conflicts`,
        });
      } else {
        toast.success('Translations imported', {
          description: `${result.rows.length} rows preserved stable IDs.`,
        });
      }
    };
    reader.readAsText(file);
  }

  function exportFile(format: TranslationFileFormat) {
    const content = exportTranslations(document, format);
    downloadText(
      `appora-translations.${format}`,
      content,
      format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
    );
  }

  function updateGlossary(next: GlossaryTerm[]) {
    run([{ type: 'glossary.set', glossary: next }], 'Update glossary');
  }

  function addGlossaryTerm() {
    const term = glossaryTerm.trim();
    if (!term) return;
    updateGlossary([
      ...document.localization.glossary,
      {
        id: createId('term'),
        term,
        translations: { [activeLocale.id]: term },
      },
    ]);
    setGlossaryTerm('');
  }

  function assignLocalizedCapture(layer: Layer, assetId: string) {
    if (!artboard) return;
    const slot = localizedCaptureSlot(document, artboard, layer, activeLocale.id);
    if (slot) {
      run(
        [
          {
            type: 'captureSlot.asset.set',
            slotId: slot.id,
            assetId,
          },
          {
            type: 'captureSlot.update',
            slotId: slot.id,
            patch: { required: true, layerId: layer.id, locale: activeLocale.id },
          },
        ],
        'Assign localized capture',
      );
      return;
    }
    const next: CaptureSlot = {
      id: createId('slot'),
      artboardId: artboard.id,
      layerId: layer.id,
      name: `${artboard.name} · ${activeLocale.id}`.slice(0, 120),
      assetIds: [assetId],
      platform: 'universal',
      family: 'any',
      required: true,
      locale: activeLocale.id,
    };
    run([{ type: 'captureSlot.add', slot: next }], 'Add localized capture');
  }

  function toggleLocalizedRequired(layer: Layer) {
    if (!artboard) return;
    const slot = localizedCaptureSlot(document, artboard, layer, activeLocale.id);
    if (!slot) return;
    run(
      [
        {
          type: 'captureSlot.update',
          slotId: slot.id,
          patch: { required: !slot.required },
        },
      ],
      'Update localized capture requirement',
    );
  }

  function createLocaleOverride() {
    if (localeVariant) {
      setActiveVariant(localeVariant.id);
      return;
    }
    const variant = createDeviceVariant({
      name: `${activeLocale.name} layout`,
      locale: activeLocale.id,
    });
    run([{ type: 'variant.add', variant }], 'Add locale layout override');
    setActiveVariant(variant.id);
  }

  const captureLayers = artboard ? deviceAndImageLayers(artboard.layers) : [];

  return (
    <div
      className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-3"
      data-localization-panel
    >
      <section className="space-y-2">
        <PanelTitle className="flex items-center gap-1.5 text-xs">
          <Languages aria-hidden className="size-3.5 text-[var(--accent)]" /> Localization studio
        </PanelTitle>
        <PanelDescription>
          Stable string IDs, review status and store locale mappings survive design edits and
          exports.
        </PanelDescription>
        <label className="block text-[10px] text-[var(--muted-foreground)]">
          Source language
          <select
            aria-label="Source language"
            value={sourceLocale}
            onChange={(event) =>
              run(
                [{ type: 'localization.source.set', sourceLocale: event.target.value }],
                'Change source language',
              )
            }
            className={selectClass}
          >
            {localeList.map((locale) => (
              <option key={locale.id} value={locale.id}>
                {locale.nativeName} · {locale.id}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-1.5">
          <select
            aria-label="Locale preset"
            value={preset}
            onChange={(event) => setPreset(event.target.value)}
            className={selectClass}
          >
            {LOCALE_PRESETS.map((id) => (
              <option key={id} value={id}>
                {DEFAULT_LOCALE_NAMES[id]?.nativeName ?? id} · {id}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 shrink-0 px-2 text-[10px]"
            onClick={addLocale}
          >
            <Plus aria-hidden className="size-3" /> Add
          </Button>
        </div>
        <div className="flex flex-wrap gap-1">
          {localeList.map((locale) => (
            <button
              key={locale.id}
              type="button"
              onClick={() => setActiveLocaleId(locale.id)}
              aria-pressed={locale.id === activeLocale.id}
              className={cn(
                'rounded-full border px-2 py-1 text-[9px] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                locale.id === activeLocale.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                  : 'border-[var(--border)] text-[var(--muted-foreground)]',
              )}
            >
              {locale.nativeName}
              {locale.id === sourceLocale ? ' · source' : ''}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-[var(--foreground)]">
            {activeLocale.nativeName} · {activeLocale.id}
          </p>
          <div className="flex gap-1">
            <Badge variant="outline" className="text-[8px]">
              {health.translated}/{health.total}
            </Badge>
            {health.stale > 0 ? (
              <Badge variant="warning" className="text-[8px]">
                {health.stale} stale
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Locale direction"
            value={activeLocale.direction}
            onChange={(event) =>
              setLocale(activeLocale.id, {
                direction: event.target.value as 'ltr' | 'rtl',
              })
            }
            className={miniSelectClass}
          >
            <option value="ltr">LTR</option>
            <option value="rtl">RTL</option>
          </select>
          <label className="flex items-center gap-1 text-[9px] text-[var(--muted-foreground)]">
            <input
              type="checkbox"
              checked={activeLocale.mirrorLayout}
              disabled={activeLocale.direction !== 'rtl'}
              onChange={(event) =>
                setLocale(activeLocale.id, { mirrorLayout: event.target.checked })
              }
              className="size-3"
            />
            Mirror layout
          </label>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(['apple-app-store', 'google-play'] as const).map((storeId) => (
            <label key={storeId} className="text-[9px] text-[var(--muted-foreground)]">
              {storeId === 'apple-app-store' ? 'App Store' : 'Google Play'} folder
              <Input
                value={activeLocale.storeLocales[storeId] ?? activeLocale.id}
                onChange={(event) =>
                  setLocale(activeLocale.id, {
                    storeLocales: {
                      ...activeLocale.storeLocales,
                      [storeId]: event.target.value,
                    },
                  })
                }
                className="h-6 text-[9px]"
              />
            </label>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1 text-[9px] text-[var(--muted-foreground)]">
            <input
              type="checkbox"
              checked={activeLocale.enabled}
              disabled={activeLocale.id === sourceLocale}
              onChange={(event) => setLocale(activeLocale.id, { enabled: event.target.checked })}
              className="size-3"
            />
            Enabled for export
          </label>
          {activeLocale.id !== sourceLocale ? (
            <button
              type="button"
              onClick={() => removeLocale(activeLocale.id)}
              aria-label={`Remove ${activeLocale.name}`}
              className="rounded p-0.5 text-[var(--muted-foreground)] hover:text-[var(--danger)]"
            >
              <Trash2 aria-hidden className="size-3" />
            </button>
          ) : null}
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <PanelTitle className="text-xs">Live locale preview</PanelTitle>
          <Badge
            variant={
              resolved.warnings.some((warning) => warning.severity === 'blocker')
                ? 'danger'
                : resolved.warnings.length > 0
                  ? 'warning'
                  : 'success'
            }
            className="text-[8px]"
          >
            {resolved.warnings.length} notices
          </Badge>
        </div>
        {artboard ? (
          <div className="flex justify-center overflow-hidden rounded border border-[var(--border)] bg-[var(--editor-canvas)] p-1.5">
            <ArtboardThumbnail
              document={resolved.document}
              index={resolvedIndex}
              assets={assets}
              maxWidth={228}
              maxHeight={220}
              alt={`${activeLocale.name} preview of ${artboard.name}`}
            />
          </div>
        ) : null}
        <p className="text-[9px] leading-3 text-[var(--muted-foreground)]">
          Direction: {resolved.direction.toUpperCase()}
          {resolved.mirrorLayout ? ' · mirrored text/shape layout' : ''}. Device captures and logos
          are never flipped automatically.
        </p>
        {resolved.warnings.slice(0, 4).map((warning) => (
          <p
            key={`${warning.code}-${warning.layerId ?? warning.stringKey ?? warning.message}`}
            className={cn(
              'flex items-start gap-1 rounded border px-1.5 py-1 text-[9px] leading-3',
              warning.severity === 'blocker'
                ? 'border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)]'
                : 'border-[var(--warning)]/30 bg-[var(--warning-soft)] text-[var(--warning)]',
            )}
          >
            <AlertTriangle aria-hidden className="mt-0.5 size-2.5 shrink-0" />
            {warning.message}
          </p>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <PanelTitle className="text-xs">Translation table</PanelTitle>
          <Badge variant="outline" className="text-[8px]">
            {catalog.entries.length} strings
          </Badge>
        </div>
        <Input
          aria-label="Search translations"
          placeholder="Search IDs, source or translation"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-7 text-[10px]"
        />
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={cn(
                'rounded border px-1.5 py-0.5 text-[8px]',
                filter === item.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] text-[var(--muted-foreground)]',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {activeLocale.id === sourceLocale ? (
          <p className="rounded border border-dashed border-[var(--border-strong)] p-2 text-[9px] leading-3 text-[var(--muted-foreground)]">
            You are editing the source language. Select another locale to enter translations.
          </p>
        ) : null}

        {catalog.unboundLayers.length > 0 ? (
          <div className="border-[var(--warning)]/30 rounded border bg-[var(--warning-soft)] p-2 text-[9px] leading-3 text-[var(--warning)]">
            {catalog.unboundLayers.length} text layer(s) are not bound to a stable ID.{' '}
            {selectedLayer?.type === 'text' ? (
              <button type="button" onClick={bindSelected} className="underline">
                Bind “{selectedLayer.name}” now
              </button>
            ) : (
              'Select a text layer, then bind it.'
            )}
          </div>
        ) : null}

        <div className="space-y-1.5">
          {filteredEntries.length === 0 ? (
            <p className="text-[9px] text-[var(--muted-foreground)]">
              No strings match this filter.
            </p>
          ) : null}
          {filteredEntries.slice(0, 120).map((entry) => {
            const translation = entry.translations[activeLocale.id];
            const status = translation?.status ?? 'draft';
            return (
              <div
                key={entry.key}
                className="space-y-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] p-1.5"
                data-string-id={entry.key}
              >
                <div className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 truncate font-mono text-[8px] text-[var(--muted-foreground)]">
                    {entry.key}
                  </span>
                  <Badge
                    variant={
                      status === 'reviewed' ? 'success' : status === 'stale' ? 'warning' : 'outline'
                    }
                    className="text-[7px]"
                  >
                    {status}
                  </Badge>
                </div>
                <p
                  className="line-clamp-2 text-[9px] leading-3 text-[var(--foreground)]"
                  dir="auto"
                >
                  {entry.sourceText}
                </p>
                <Textarea
                  aria-label={`Translation for ${entry.key}`}
                  value={translation?.value ?? ''}
                  dir={activeLocale.direction}
                  rows={2}
                  placeholder={`Translate to ${activeLocale.nativeName}`}
                  onChange={(event) => setTranslation(entry.key, event.target.value)}
                  className="min-h-12 text-[10px] leading-4"
                />
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-5 px-1.5 text-[8px]"
                    onClick={() => setStatus(entry.key, 'reviewed')}
                  >
                    <Check aria-hidden className="size-2.5" /> Reviewed
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-5 px-1.5 text-[8px]"
                    onClick={() => setStatus(entry.key, 'draft')}
                  >
                    Draft
                  </Button>
                  {translation ? (
                    <button
                      type="button"
                      aria-label={`Clear translation for ${entry.key}`}
                      onClick={() =>
                        run(
                          [
                            {
                              type: 'translation.remove',
                              key: entry.key,
                              locale: activeLocale.id,
                            },
                          ],
                          'Remove translation',
                        )
                      }
                      className="ml-auto rounded p-0.5 text-[var(--muted-foreground)] hover:text-[var(--danger)]"
                    >
                      <Trash2 aria-hidden className="size-2.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <PanelTitle className="text-xs">Import & export</PanelTitle>
        <PanelDescription>
          CSV and JSON preserve stable IDs. Unknown IDs, disabled locales and conflicting duplicate
          rows are rejected with a report.
        </PanelDescription>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 text-[9px]"
            onClick={() => exportFile('csv')}
          >
            <Download aria-hidden className="size-3" /> CSV
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 text-[9px]"
            onClick={() => exportFile('json')}
          >
            <Download aria-hidden className="size-3" /> JSON
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md border border-[var(--border)] text-[9px] text-[var(--foreground)]">
            <Upload aria-hidden className="size-3" /> Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) importFile(file, 'csv');
                event.target.value = '';
              }}
            />
          </label>
          <label className="flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md border border-[var(--border)] text-[9px] text-[var(--foreground)]">
            <Upload aria-hidden className="size-3" /> Import JSON
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) importFile(file, 'json');
                event.target.value = '';
              }}
            />
          </label>
        </div>
        {importReport ? (
          <div className="space-y-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-[9px] leading-3">
            <p className="flex items-center gap-1 font-medium text-[var(--foreground)]">
              <FileCheck2 aria-hidden className="size-3" /> {importReport.rows.length} applied ·{' '}
              {importReport.errors.length} rejected · {importReport.conflicts.length} conflicts
            </p>
            {importReport.errors.slice(0, 4).map((error, index) => (
              <p key={`error-${index}`} className="text-[var(--danger)]">
                Row {error.row || '?'}: {error.message}
              </p>
            ))}
            {importReport.conflicts.slice(0, 3).map((conflict, index) => (
              <p key={`conflict-${index}`} className="text-[var(--warning)]">
                {conflict.key} · {conflict.locale}: “{conflict.first}” vs “{conflict.second}”
              </p>
            ))}
          </div>
        ) : null}
      </section>

      <section className="space-y-2">
        <PanelTitle className="text-xs">Localized captures</PanelTitle>
        <PanelDescription>
          Assign locale-specific captures per layer. Required slots block export instead of silently
          reusing the source capture.
        </PanelDescription>
        {captureLayers.length === 0 ? (
          <p className="text-[9px] text-[var(--muted-foreground)]">
            This artboard has no device or image layers.
          </p>
        ) : null}
        {captureLayers.map((layer) => {
          if (!artboard) return null;
          const slot = localizedCaptureSlot(document, artboard, layer, activeLocale.id);
          return (
            <div key={layer.id} className="space-y-1 rounded border border-[var(--border)] p-1.5">
              <p className="flex items-center justify-between gap-1 text-[9px] text-[var(--foreground)]">
                <span className="min-w-0 truncate">{layer.name}</span>
                <span className="shrink-0 font-mono text-[8px] text-[var(--muted-foreground)]">
                  {layer.type}
                </span>
              </p>
              <select
                aria-label={`Localized capture for ${layer.name}`}
                value={slot?.assetIds[0] ?? ''}
                onChange={(event) => {
                  if (event.target.value) assignLocalizedCapture(layer, event.target.value);
                }}
                className={miniSelectClass}
              >
                <option value="">Source capture fallback</option>
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.originalName}
                  </option>
                ))}
              </select>
              {slot ? (
                <label className="flex items-center gap-1 text-[8px] text-[var(--muted-foreground)]">
                  <input
                    type="checkbox"
                    checked={slot.required ?? false}
                    onChange={() => toggleLocalizedRequired(layer)}
                    className="size-3"
                  />
                  Required for {activeLocale.id}
                </label>
              ) : null}
            </div>
          );
        })}
      </section>

      <section className="space-y-2">
        <PanelTitle className="text-xs">Locale layout overrides</PanelTitle>
        <PanelDescription>
          Explicit per-locale patches win over mirroring and inherited layout. Select the override,
          then edit layers in the inspector.
        </PanelDescription>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 px-2 text-[9px]"
            onClick={createLocaleOverride}
          >
            <Sparkles aria-hidden className="size-3" />
            {localeVariant ? 'Edit override' : 'Create override'}
          </Button>
          {localeVariant ? (
            <>
              <Badge variant="outline" className="text-[8px]">
                {variantOverrideCount(localeVariant)} overrides
              </Badge>
              {activeVariant?.locale === activeLocale.id ? (
                <Badge variant="success" className="text-[8px]">
                  active
                </Badge>
              ) : null}
              <button
                type="button"
                aria-label={`Remove ${activeLocale.name} layout override`}
                onClick={() => {
                  run(
                    [{ type: 'variant.remove', variantId: localeVariant.id }],
                    'Remove locale override',
                  );
                  if (activeVariantId === localeVariant.id) setActiveVariant(null);
                }}
                className="ml-auto rounded p-0.5 text-[var(--muted-foreground)] hover:text-[var(--danger)]"
              >
                <Trash2 aria-hidden className="size-3" />
              </button>
            </>
          ) : null}
        </div>
        {selectedLayer ? (
          <label className="flex items-center justify-between gap-2 text-[9px] text-[var(--muted-foreground)]">
            Mirror selected layer ({selectedLayer.name})
            <select
              aria-label="Mirror selected layer"
              value={
                selectedLayer.mirror === undefined
                  ? 'auto'
                  : selectedLayer.mirror
                    ? 'mirror'
                    : 'never'
              }
              onChange={(event) =>
                run(
                  [
                    {
                      type: 'layer.mirror.set',
                      layerId: selectedLayer.id,
                      mirror:
                        event.target.value === 'auto' ? undefined : event.target.value === 'mirror',
                    },
                  ],
                  'Change layer mirroring',
                )
              }
              className={miniSelectClass}
            >
              <option value="auto">Automatic</option>
              <option value="mirror">Always mirror</option>
              <option value="never">Never mirror</option>
            </select>
          </label>
        ) : null}
      </section>

      <section className="space-y-2">
        <PanelTitle className="flex items-center gap-1.5 text-xs">
          <Globe2 aria-hidden className="size-3.5" /> Glossary
        </PanelTitle>
        <PanelDescription>
          Document-scoped terminology shared by translators. Automated translation is deferred to
          Sprint 12.
        </PanelDescription>
        <div className="flex gap-1.5">
          <Input
            aria-label="New glossary term"
            value={glossaryTerm}
            placeholder="Term"
            onChange={(event) => setGlossaryTerm(event.target.value)}
            className="h-7 text-[10px]"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 px-2 text-[9px]"
            onClick={addGlossaryTerm}
          >
            <Plus aria-hidden className="size-3" />
          </Button>
        </div>
        {document.localization.glossary.map((term) => (
          <div key={term.id} className="space-y-1 rounded border border-[var(--border)] p-1.5">
            <div className="flex items-center gap-1">
              <span className="min-w-0 flex-1 truncate text-[9px] text-[var(--foreground)]">
                {term.term}
              </span>
              <button
                type="button"
                aria-label={`Remove glossary term ${term.term}`}
                onClick={() =>
                  updateGlossary(
                    document.localization.glossary.filter((entry) => entry.id !== term.id),
                  )
                }
                className="rounded p-0.5 text-[var(--muted-foreground)] hover:text-[var(--danger)]"
              >
                <Trash2 aria-hidden className="size-2.5" />
              </button>
            </div>
            <Input
              aria-label={`Glossary translation for ${term.term}`}
              value={term.translations[activeLocale.id] ?? ''}
              onChange={(event) =>
                updateGlossary(
                  document.localization.glossary.map((entry) =>
                    entry.id === term.id
                      ? {
                          ...entry,
                          translations: {
                            ...entry.translations,
                            [activeLocale.id]: event.target.value,
                          },
                        }
                      : entry,
                  ),
                )
              }
              className="h-6 text-[9px]"
              dir={activeLocale.direction}
            />
          </div>
        ))}
      </section>
    </div>
  );
}

const selectClass =
  'mt-1 h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';

const miniSelectClass =
  'h-6 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1 text-[9px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';
