'use client';

import {
  AI_POLICY_VERSION,
  derivePalette,
  generateDecorativeBackground,
  proposeTemplateAlternative,
  reviewDesign,
  suggestHeadlines,
  translateStrings,
  type AiConsentStatus,
  type HeadlineCandidate,
  type PaletteColor,
  type PaletteResponse,
  type SensitiveFinding,
  type TemplateResponse,
  type TranslationCandidate,
} from '@appora/ai-core';
import {
  createId,
  findLayer,
  makeText,
  type Artboard,
  type DesignDocument,
  type Layer,
  type Paint,
  type Redaction,
} from '@appora/design-document';
import { buildStringCatalog, enabledLocales, sourceLocaleOf } from '@appora/localization-core';
import { loadAssetsFromUrls, renderArtboardToDataUrl } from '@appora/renderer';
import {
  Badge,
  Button,
  Field,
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
  EyeOff,
  Image as ImageIcon,
  Languages,
  Palette as PaletteIcon,
  ScanEye,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { extractPaletteFromUrl } from '@/lib/studio/palette';
import { useStudio, useStudioStore } from './studio-provider';

type Section =
  'headlines' | 'translate' | 'palette' | 'insights' | 'sensitive' | 'template' | 'background';

const sections: { id: Section; label: string; icon: typeof Sparkles }[] = [
  { id: 'headlines', label: 'Headlines', icon: Sparkles },
  { id: 'translate', label: 'Translate', icon: Languages },
  { id: 'palette', label: 'Palette', icon: PaletteIcon },
  { id: 'insights', label: 'Review', icon: Check },
  { id: 'sensitive', label: 'Privacy', icon: ScanEye },
  { id: 'template', label: 'Alternative', icon: Wand2 },
  { id: 'background', label: 'Backdrop', icon: ImageIcon },
];

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: { message?: string };
  } | null;
  if (!response.ok)
    throw new Error(payload?.error?.message ?? `Request failed (${response.status}).`);
  return payload as T;
}

function assetUrls(documentAssets: readonly { id: string; contentUrl: string }[]) {
  return Object.fromEntries(documentAssets.map((asset) => [asset.id, asset.contentUrl]));
}

function textLayers(document: DesignDocument): Extract<Layer, { type: 'text' }>[] {
  const found: Extract<Layer, { type: 'text' }>[] = [];
  const walk = (layers: readonly Layer[]) => {
    for (const layer of layers) {
      if (layer.type === 'text') found.push(layer);
      if (layer.type === 'group') walk(layer.children);
    }
  };
  walk(document.sharedLayers);
  document.artboards.forEach((artboard) => walk(artboard.layers));
  return found;
}

export function StudioAiPanel() {
  const mode = useStudio((state) => state.mode);
  const project = useStudio((state) => state.project);
  const release = useStudio((state) => state.release);
  const document = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerId = useStudio((state) => state.selectedLayerId);
  const store = useStudioStore();
  const [section, setSection] = useState<Section>('headlines');
  const [consent, setConsent] = useState<AiConsentStatus | null>(null);
  const [consentBusy, setConsentBusy] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const workspaceId = project?.workspaceId ?? '';
  const serverReady = mode === 'project' && Boolean(workspaceId) && consent?.granted === true;
  const localOnly = mode !== 'project';

  const artboard = document.artboards[artboardIndex] ?? document.artboards[0];
  const selectedLayer = selectedLayerId ? findLayer(document, selectedLayerId) : undefined;

  useEffect(() => {
    if (mode !== 'project' || !workspaceId) {
      setConsent(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/v1/ai/consent?workspaceId=${encodeURIComponent(workspaceId)}`)
      .then(async (response) => {
        if (!response.ok) return null;
        const body = (await response.json()) as { consent?: AiConsentStatus };
        return body.consent ?? null;
      })
      .then((value) => {
        if (!cancelled) setConsent(value);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mode, workspaceId]);

  async function toggleConsent(granted: boolean) {
    if (!workspaceId) return;
    setConsentBusy(true);
    setError(null);
    try {
      const body = await postJson<{ consent: AiConsentStatus }>('/api/v1/ai/consent', {
        workspaceId,
        granted,
        policyVersion: AI_POLICY_VERSION,
      });
      setConsent(body.consent);
      toast[granted ? 'success' : 'info'](
        granted ? 'AI assistance enabled' : 'AI assistance disabled',
        {
          description: granted
            ? 'Only the text and colour metadata you submit is sent. Captures stay private unless you choose a capture analysis tool.'
            : 'Manual editing, translation, export and local-only tools remain available.',
        },
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update consent.');
    } finally {
      setConsentBusy(false);
    }
  }

  return (
    <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <PanelTitle className="text-xs">AI assistance</PanelTitle>
          <PanelDescription className="mt-1">
            {localOnly
              ? 'On-device helpers only. Nothing in this studio is uploaded.'
              : 'Optional helpers. Every result is editable and can be rejected or undone.'}
          </PanelDescription>
        </div>
        <Badge variant={serverReady ? 'accent' : 'outline'}>
          {localOnly ? 'Local' : serverReady ? 'Consented' : 'Off'}
        </Badge>
      </div>

      {mode === 'project' ? (
        <div className="mt-3 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-2.5 text-[10px] leading-4 text-[var(--muted-foreground)]">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5 size-3.5 accent-[var(--accent)]"
              checked={consent?.granted ?? false}
              disabled={consentBusy}
              onChange={(event) => void toggleConsent(event.target.checked)}
            />
            <span>
              I allow Appora to send the text, locale, colour and layout metadata I submit to the
              configured AI provider. Captures are not sent by default. Policy {AI_POLICY_VERSION}.
            </span>
          </label>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-md bg-[var(--danger-soft)] p-2 text-[10px] text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3 grid grid-cols-3 gap-1">
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            aria-pressed={section === item.id}
            className={cn(
              'flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[9px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
              section === item.id
                ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                : 'bg-[var(--surface-muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            <item.icon aria-hidden className="size-3" />
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {section === 'headlines' ? (
          <HeadlinesSection
            mode={mode}
            workspaceId={workspaceId}
            serverReady={serverReady}
            document={document}
            busy={busy === 'headlines'}
            onBusy={setBusy}
            onError={setError}
            store={store}
          />
        ) : null}
        {section === 'translate' ? (
          <TranslateSection
            mode={mode}
            workspaceId={workspaceId}
            serverReady={serverReady}
            document={document}
            busy={busy === 'translate'}
            onBusy={setBusy}
            onError={setError}
            store={store}
          />
        ) : null}
        {section === 'palette' ? (
          <PaletteSection
            mode={mode}
            workspaceId={workspaceId}
            serverReady={serverReady}
            document={document}
            artboard={artboard}
            selectedLayer={selectedLayer}
            assets={assets}
            busy={busy === 'palette'}
            onBusy={setBusy}
            onError={setError}
            store={store}
          />
        ) : null}
        {section === 'insights' ? (
          <InsightsSection
            document={document}
            artboard={artboard}
            selectedLayerId={selectedLayerId}
          />
        ) : null}
        {section === 'sensitive' ? (
          <SensitiveSection
            mode={mode}
            workspaceId={workspaceId}
            serverReady={serverReady}
            document={document}
            selectedLayer={selectedLayer}
            busy={busy === 'sensitive'}
            onBusy={setBusy}
            onError={setError}
            store={store}
          />
        ) : null}
        {section === 'template' ? (
          <TemplateSection
            mode={mode}
            workspaceId={workspaceId}
            releaseId={release?.id ?? null}
            serverReady={serverReady}
            document={document}
            artboard={artboard}
            assets={assets}
            busy={busy === 'template'}
            onBusy={setBusy}
            onError={setError}
            store={store}
          />
        ) : null}
        {section === 'background' ? (
          <BackgroundSection
            workspaceId={workspaceId}
            serverReady={serverReady}
            document={document}
            artboard={artboard}
            busy={busy === 'background'}
            onBusy={setBusy}
            onError={setError}
            store={store}
          />
        ) : null}
      </div>

      <p className="mt-4 rounded-md bg-[var(--surface-muted)] p-2 text-[9px] leading-4 text-[var(--muted-foreground)]">
        AI is optional. It never gates editing, saving, translation or export. Generated layers
        carry provenance, and reviewed translations are preserved unless you explicitly choose
        otherwise.
      </p>
    </div>
  );
}

function HeadlinesSection({
  mode,
  workspaceId,
  serverReady,
  document,
  busy,
  onBusy,
  onError,
  store,
}: {
  mode: 'demo' | 'project' | 'local';
  workspaceId: string;
  serverReady: boolean;
  document: DesignDocument;
  busy: boolean;
  onBusy: (value: string | null) => void;
  onError: (value: string | null) => void;
  store: ReturnType<typeof useStudioStore>;
}) {
  const [features, setFeatures] = useState(
    'Track every expense\nSee where your money goes\nSave smarter',
  );
  const [category, setCategory] = useState('finance');
  const [tone, setTone] = useState<
    'confident' | 'friendly' | 'premium' | 'playful' | 'practical' | 'calm'
  >('confident');
  const [candidates, setCandidates] = useState<HeadlineCandidate[]>([]);
  const [rejected, setRejected] = useState<Set<string>>(new Set());

  async function generate() {
    onBusy('headlines');
    onError(null);
    const input = {
      workspaceId,
      appName: document.name,
      category,
      tone,
      features: features
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 12),
      count: 6,
      locale: sourceLocaleOf(document),
    };
    if (input.features.length === 0) {
      onError('Add at least one real app feature.');
      onBusy(null);
      return;
    }
    try {
      const result = serverReady
        ? await postJson<{ candidates: HeadlineCandidate[] }>('/api/v1/ai/headlines', input)
        : { candidates: suggestHeadlines(input) };
      setCandidates(result.candidates);
      setRejected(new Set());
    } catch (requestError) {
      // Unavailable remote providers must not block the workflow.
      const fallback = suggestHeadlines(input);
      setCandidates(fallback);
      onError(
        `${requestError instanceof Error ? requestError.message : 'AI unavailable'} Falling back to on-device suggestions.`,
      );
    } finally {
      onBusy(null);
    }
  }

  function apply(candidate: HeadlineCandidate) {
    const state = store.getState();
    const selected = state.selectedLayerId
      ? findLayer(state.document, state.selectedLayerId)
      : undefined;
    if (selected?.type === 'text') {
      state.runCommands('Apply headline suggestion', [
        { type: 'text.set', layerId: selected.id, text: candidate.text },
      ]);
    } else {
      const artboard = state.document.artboards[state.artboardIndex];
      if (!artboard) return;
      state.addLayer(
        makeText(createId('layer'), 'AI headline', {
          text: candidate.text,
          width: Math.round(artboard.width * 0.8),
          fontSize: Math.max(28, Math.round(artboard.width * 0.06)),
          transform: {
            x: Math.round(artboard.width * 0.1),
            y: Math.round(artboard.height * 0.42),
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
          },
          provenance: {
            source: 'ai',
            provider: serverReady ? 'consented-provider' : 'appora-local',
            generatedAt: new Date().toISOString(),
          },
        }),
      );
    }
    if (serverReady && workspaceId) {
      void postJson('/api/v1/ai/decisions', {
        workspaceId,
        feature: 'headlines',
        suggestionId: candidate.id,
        decision: 'accepted',
        metadata: { text: candidate.text },
      }).catch(() => undefined);
    }
    toast.success('Headline applied', {
      description: 'Undo restores the previous copy without touching other layers.',
      action: { label: 'Undo', onClick: () => store.getState().undo() },
    });
    setRejected((current) => new Set(current).add(candidate.id));
  }

  function reject(candidate: HeadlineCandidate) {
    setRejected((current) => new Set(current).add(candidate.id));
    if (serverReady && workspaceId) {
      void postJson('/api/v1/ai/decisions', {
        workspaceId,
        feature: 'headlines',
        suggestionId: candidate.id,
        decision: 'rejected',
      }).catch(() => undefined);
    }
  }

  return (
    <div className="space-y-3">
      <PanelDescription>
        Uses your real feature list. Apply to the selected text layer or add an editable new one.
      </PanelDescription>
      <Field label="Features, one per line" htmlFor="ai-features">
        <Textarea
          id="ai-features"
          value={features}
          onChange={(event) => setFeatures(event.target.value)}
          className="min-h-20 text-[11px]"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Category" htmlFor="ai-category">
          <Input
            id="ai-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-8 text-[11px]"
          />
        </Field>
        <Field label="Tone" htmlFor="ai-tone">
          <select
            id="ai-tone"
            value={tone}
            onChange={(event) => setTone(event.target.value as typeof tone)}
            className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px]"
          >
            {['confident', 'friendly', 'premium', 'playful', 'practical', 'calm'].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Button
        size="sm"
        variant="primary"
        className="w-full"
        onClick={() => void generate()}
        disabled={busy}
      >
        <Sparkles aria-hidden />{' '}
        {busy ? 'Generating…' : serverReady ? 'Suggest headlines' : 'Suggest on-device'}
      </Button>
      <div className="space-y-2">
        {candidates.map((candidate) => {
          const hidden = rejected.has(candidate.id);
          return (
            <div
              key={candidate.id}
              className={cn(
                'rounded-md border p-2 text-[11px] transition-opacity',
                hidden
                  ? 'border-[var(--border)] opacity-45'
                  : 'border-[var(--border)] bg-[var(--surface)]',
              )}
            >
              <p className="font-medium leading-4 text-[var(--foreground)]">{candidate.text}</p>
              <p className="mt-1 text-[9px] leading-4 text-[var(--muted-foreground)]">
                {candidate.rationale} · {Math.round(candidate.confidence * 100)}% confidence
              </p>
              <div className="mt-1.5 flex gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-6 px-2 text-[9px]"
                  onClick={() => apply(candidate)}
                >
                  <Check aria-hidden /> Apply
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[9px]"
                  onClick={() => reject(candidate)}
                >
                  <X aria-hidden /> Reject
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      {mode !== 'demo' ? (
        <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
          {serverReady
            ? 'Only the brief above is sent. The uploaded capture is not included.'
            : 'No consent is active, so suggestions run on this device from the brief only.'}
        </p>
      ) : null}
    </div>
  );
}

function TranslateSection({
  mode,
  workspaceId,
  serverReady,
  document,
  busy,
  onBusy,
  onError,
  store,
}: {
  mode: 'demo' | 'project' | 'local';
  workspaceId: string;
  serverReady: boolean;
  document: DesignDocument;
  busy: boolean;
  onBusy: (value: string | null) => void;
  onError: (value: string | null) => void;
  store: ReturnType<typeof useStudioStore>;
}) {
  const source = sourceLocaleOf(document);
  const locales = enabledLocales(document).filter((locale) => locale.id !== source);
  const [target, setTarget] = useState(locales[0]?.id ?? 'de-DE');
  const [candidates, setCandidates] = useState<TranslationCandidate[]>([]);
  const [overwriteReviewed, setOverwriteReviewed] = useState(false);
  const catalog = useMemo(() => buildStringCatalog(document), [document]);

  async function generate() {
    onBusy('translate');
    onError(null);
    const strings = catalog.entries.map((entry) => {
      const row = entry.translations[target];
      return {
        key: entry.key,
        text: entry.sourceText,
        status: !row?.value.trim() ? ('missing' as const) : (row.status ?? 'draft'),
      };
    });
    if (strings.length === 0) {
      onError('Bind some text layers to stable string IDs first.');
      onBusy(null);
      return;
    }
    const input = {
      workspaceId,
      sourceLocale: source,
      targetLocale: target,
      strings,
      glossary: document.localization.glossary.map((term) => ({
        term: term.term,
        translations: term.translations,
      })),
      preserveReviewed: !overwriteReviewed,
    };
    try {
      const result = serverReady
        ? await postJson<{ translations: TranslationCandidate[] }>('/api/v1/ai/translate', input)
        : { translations: translateStrings(input) };
      setCandidates(result.translations);
    } catch (requestError) {
      setCandidates(translateStrings(input));
      onError(
        `${requestError instanceof Error ? requestError.message : 'AI unavailable'} Falling back to on-device translation.`,
      );
    } finally {
      onBusy(null);
    }
  }

  function apply(candidate: TranslationCandidate) {
    if (candidate.preserved) return;
    const state = store.getState();
    state.runCommands('Apply AI translation', [
      {
        type: 'translation.set',
        id: createId('str'),
        key: candidate.key,
        locale: target,
        value: candidate.text,
        status: 'draft',
        direction:
          document.localization.locales.find((locale) => locale.id === target)?.direction ?? 'ltr',
      },
    ]);
    setCandidates((current) => current.filter((entry) => entry.key !== candidate.key));
    if (serverReady && workspaceId) {
      void postJson('/api/v1/ai/decisions', {
        workspaceId,
        feature: 'translation',
        suggestionId: `${target}:${candidate.key}`,
        decision: 'accepted',
      }).catch(() => undefined);
    }
  }

  function applyAll() {
    const state = store.getState();
    const commands = candidates
      .filter((candidate) => !candidate.preserved)
      .map((candidate) => ({
        type: 'translation.set' as const,
        id: createId('str'),
        key: candidate.key,
        locale: target,
        value: candidate.text,
        status: 'draft' as const,
        direction:
          document.localization.locales.find((locale) => locale.id === target)?.direction ?? 'ltr',
      }));
    if (commands.length === 0) return;
    state.runCommands('Apply AI translations', commands);
    toast.success(`${commands.length} translations applied as drafts`, {
      description: 'Review them before changing the status to reviewed.',
      action: { label: 'Undo', onClick: () => store.getState().undo() },
    });
    setCandidates([]);
  }

  return (
    <div className="space-y-3">
      <PanelDescription>
        Stable IDs and glossary terms are preserved. Reviewed rows stay untouched unless you opt in.
      </PanelDescription>
      <Field label="Target locale" htmlFor="ai-target">
        <select
          id="ai-target"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px]"
        >
          {(locales.length > 0 ? locales : [{ id: 'de-DE', name: 'German' }]).map((locale) => (
            <option key={locale.id} value={locale.id}>
              {locale.name} ({locale.id})
            </option>
          ))}
        </select>
      </Field>
      <label className="flex items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
        <input
          type="checkbox"
          checked={overwriteReviewed}
          onChange={(event) => setOverwriteReviewed(event.target.checked)}
          className="size-3.5 accent-[var(--accent)]"
        />
        Overwrite human-reviewed rows
      </label>
      <Button
        size="sm"
        variant="primary"
        className="w-full"
        onClick={() => void generate()}
        disabled={busy}
      >
        <Languages aria-hidden />{' '}
        {busy ? 'Translating…' : `Translate ${catalog.entries.length} strings`}
      </Button>
      {candidates.length > 0 ? (
        <div className="space-y-1.5">
          {candidates.map((candidate) => (
            <div
              key={candidate.key}
              className="rounded-md border border-[var(--border)] p-2 text-[10px]"
            >
              <p className="flex items-center justify-between gap-2 font-mono text-[9px] text-[var(--muted-foreground)]">
                <span className="truncate">{candidate.key}</span>
                <span>
                  {candidate.preserved ? 'reviewed' : `${Math.round(candidate.confidence * 100)}%`}
                </span>
              </p>
              <p className="mt-1 leading-4 text-[var(--foreground)]">{candidate.text}</p>
              {candidate.preserved ? (
                <p className="mt-1 text-[9px] text-[var(--muted-foreground)]">Preserved.</p>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-1 h-6 px-2 text-[9px]"
                  onClick={() => apply(candidate)}
                >
                  <Check aria-hidden /> Apply draft
                </Button>
              )}
            </div>
          ))}
          <Button size="sm" variant="primary" className="w-full" onClick={applyAll}>
            Apply all drafts
          </Button>
        </div>
      ) : null}
      <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
        {mode === 'local'
          ? 'Local-only projects use the on-device translator. No strings leave this browser.'
          : serverReady
            ? 'Strings, locale and glossary are sent to the consented provider.'
            : 'Translation runs on-device until workspace consent is enabled.'}
      </p>
    </div>
  );
}

function PaletteSection({
  mode,
  workspaceId,
  serverReady,
  document,
  artboard,
  selectedLayer,
  assets,
  busy,
  onBusy,
  onError,
  store,
}: {
  mode: 'demo' | 'project' | 'local';
  workspaceId: string;
  serverReady: boolean;
  document: DesignDocument;
  artboard: Artboard | undefined;
  selectedLayer: Layer | undefined;
  assets: { id: string; contentUrl: string; originalName: string }[];
  busy: boolean;
  onBusy: (value: string | null) => void;
  onError: (value: string | null) => void;
  store: ReturnType<typeof useStudioStore>;
}) {
  const [colors, setColors] = useState<PaletteColor[]>([]);
  const [result, setResult] = useState<PaletteResponse | null>(null);

  async function extract() {
    onBusy('palette');
    onError(null);
    try {
      const assetId =
        selectedLayer?.type === 'image'
          ? selectedLayer.assetId
          : selectedLayer?.type === 'device'
            ? selectedLayer.captureAssetId
            : undefined;
      const asset = assets.find((item) => item.id === assetId) ?? assets[0];
      if (!asset) throw new Error('Upload or select a capture first.');
      const extracted = await extractPaletteFromUrl(asset.contentUrl);
      setColors(extracted);
      const input = { workspaceId, colors: extracted, category: document.name };
      const response = serverReady
        ? await postJson<PaletteResponse>('/api/v1/ai/palette', input)
        : null;
      const palette = response?.palette ?? derivePalette(extracted);
      const suggestions = reviewDesign({
        palette,
        artboard: artboard ? { width: artboard.width, height: artboard.height } : undefined,
        layers: artboard?.layers.map((layer) => ({
          id: layer.id,
          name: layer.name,
          type: layer.type,
          visible: layer.visible,
          transform: { x: layer.transform.x, y: layer.transform.y },
          width: 'width' in layer ? layer.width : undefined,
          height: 'height' in layer ? layer.height : undefined,
          color: layer.type === 'text' ? layer.color : undefined,
          text: layer.type === 'text' ? layer.text : undefined,
        })),
      });
      setResult(
        response ?? {
          palette,
          contrast: [],
          templateCategories: [],
          suggestions,
          provider: 'appora-local',
          model: 'deterministic-v1',
        },
      );
    } catch (requestError) {
      onError(
        requestError instanceof Error ? requestError.message : 'Could not extract a palette.',
      );
    } finally {
      onBusy(null);
    }
  }

  function applyPalette() {
    if (!result || !artboard) return;
    const state = store.getState();
    const tokens = structuredClone(state.document.tokens);
    tokens.colors = {
      ...tokens.colors,
      background: result.palette.background,
      surface: result.palette.surface,
      accent: result.palette.accent,
      accent2: result.palette.accent2,
      text: result.palette.text,
    };
    tokens.gradients = {
      ...tokens.gradients,
      'ai-mesh': {
        type: 'mesh-gradient',
        background: result.palette.background,
        points: [
          { x: 0.15, y: 0.1, color: result.palette.accent, radius: 0.7 },
          { x: 0.9, y: 0.25, color: result.palette.accent2, radius: 0.6 },
        ],
      },
    };
    const commands = [
      { type: 'document.tokens.set' as const, tokens },
      {
        type: 'artboard.background.paint.set' as const,
        artboardId: artboard.id,
        paint: tokens.gradients['ai-mesh'] as Paint,
        provenance: {
          source: 'ai' as const,
          provider: result.provider,
          model: result.model,
          generatedAt: new Date().toISOString(),
          license: 'original-generated',
        },
      },
    ];
    state.runCommands('Apply extracted palette', commands);
    toast.success('Palette applied', {
      description: 'Named tokens and the current artboard background were updated.',
      action: { label: 'Undo', onClick: () => store.getState().undo() },
    });
  }

  return (
    <div className="space-y-3">
      <PanelDescription>
        Extracts colours on-device from the selected capture, then derives accessible roles and
        category hints.
      </PanelDescription>
      {colors.length > 0 ? (
        <div className="flex gap-1">
          {colors.map((color) => (
            <span
              key={color.hex}
              className="size-6 rounded border border-black/10"
              style={{ backgroundColor: color.hex }}
              title={`${color.hex} · ${Math.round(color.weight * 100)}%`}
            />
          ))}
        </div>
      ) : null}
      <Button
        size="sm"
        variant="primary"
        className="w-full"
        onClick={() => void extract()}
        disabled={busy}
      >
        <PaletteIcon aria-hidden /> {busy ? 'Extracting…' : 'Extract & recommend'}
      </Button>
      {result ? (
        <div className="space-y-2 rounded-md border border-[var(--border)] p-2.5">
          <div className="grid grid-cols-5 gap-1">
            {(Object.entries(result.palette) as [string, string][]).map(([role, color]) => (
              <div key={role} className="text-center">
                <span
                  className="mx-auto block size-6 rounded border border-black/10"
                  style={{ backgroundColor: color }}
                />
                <span className="mt-0.5 block text-[8px] text-[var(--muted-foreground)]">
                  {role}
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            {result.contrast.map((entry) => (
              <p
                key={`${entry.foreground}:${entry.background}`}
                className="text-[9px] text-[var(--muted-foreground)]"
              >
                {entry.foreground} on {entry.background}: {entry.ratio}:1{' '}
                <span className={entry.passesAA ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                  {entry.passesAA ? 'AA' : 'below AA'}
                </span>
              </p>
            ))}
          </div>
          {result.templateCategories.length > 0 ? (
            <p className="text-[9px] text-[var(--muted-foreground)]">
              Fits: {result.templateCategories.join(', ')}
            </p>
          ) : null}
          <Button size="sm" variant="primary" className="w-full" onClick={applyPalette}>
            Apply palette &amp; background
          </Button>
        </div>
      ) : null}
      <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
        {serverReady
          ? 'Only the extracted hex list and category hint are sent.'
          : mode === 'local'
            ? 'Local-only mode keeps the capture and palette in this browser.'
            : 'Colour extraction and recommendation run on-device.'}
      </p>
    </div>
  );
}

function InsightsSection({
  document,
  artboard,
  selectedLayerId,
}: {
  document: DesignDocument;
  artboard: Artboard | undefined;
  selectedLayerId: string | null;
}) {
  const palette = useMemo(() => {
    const colors = Object.values(document.tokens.colors)
      .filter((color) => /^#[0-9a-fA-F]{6}$/.test(color))
      .map((hex, index) => ({ hex, weight: 1 / (index + 1) }));
    return derivePalette(colors.length > 0 ? colors : [{ hex: '#0B1020', weight: 1 }]);
  }, [document.tokens.colors]);
  const suggestions = useMemo(
    () =>
      reviewDesign({
        palette,
        artboard: artboard ? { width: artboard.width, height: artboard.height } : undefined,
        layers: artboard?.layers.map((layer) => ({
          id: layer.id,
          name: layer.name,
          type: layer.type,
          visible: layer.visible,
          transform: { x: layer.transform.x, y: layer.transform.y },
          width: 'width' in layer ? layer.width : undefined,
          height: 'height' in layer ? layer.height : undefined,
          color: layer.type === 'text' ? layer.color : undefined,
          text: layer.type === 'text' ? layer.text : undefined,
        })),
      }),
    [palette, artboard],
  );

  return (
    <div className="space-y-2">
      <PanelDescription>
        Deterministic checks for contrast, bounds and text risk. These are suggestions, not
        pixel-perfect proof.
      </PanelDescription>
      {suggestions.map((suggestion, index) => (
        <div
          key={`${suggestion.code}:${suggestion.layerId ?? index}`}
          className={cn(
            'rounded-md border p-2 text-[10px] leading-4',
            suggestion.severity === 'warning'
              ? 'border-[var(--warning)]/30 bg-[var(--warning-soft)]'
              : 'border-[var(--border)]',
            suggestion.layerId === selectedLayerId ? 'ring-1 ring-[var(--accent)]' : '',
          )}
        >
          <p className="flex items-center gap-1.5 font-medium text-[var(--foreground)]">
            <AlertTriangle aria-hidden className="size-3" />
            {suggestion.code}
          </p>
          <p className="mt-1 text-[var(--muted-foreground)]">{suggestion.message}</p>
        </div>
      ))}
    </div>
  );
}

function SensitiveSection({
  mode,
  workspaceId,
  serverReady,
  document,
  selectedLayer,
  busy,
  onBusy,
  onError,
  store,
}: {
  mode: 'demo' | 'project' | 'local';
  workspaceId: string;
  serverReady: boolean;
  document: DesignDocument;
  selectedLayer: Layer | undefined;
  busy: boolean;
  onBusy: (value: string | null) => void;
  onError: (value: string | null) => void;
  store: ReturnType<typeof useStudioStore>;
}) {
  const [text, setText] = useState('');
  const [findings, setFindings] = useState<SensitiveFinding[]>([]);
  const [message, setMessage] = useState('');
  const canRedact = selectedLayer?.type === 'image' || selectedLayer?.type === 'device';
  const redactions: Redaction[] =
    selectedLayer?.type === 'image' || selectedLayer?.type === 'device'
      ? (selectedLayer.redactions ?? [])
      : [];

  async function scan() {
    onBusy('sensitive');
    onError(null);
    const visibleCopy = textLayers(document)
      .map((layer) => layer.text)
      .join('\n');
    const localizedCopy = document.strings.map((row) => row.value).join('\n');
    const payload = [text, visibleCopy, localizedCopy].filter(Boolean).join('\n');
    try {
      const response = serverReady
        ? await postJson<{ findings: SensitiveFinding[]; message: string }>(
            '/api/v1/ai/sensitive-scan',
            { workspaceId, text: payload },
          )
        : {
            findings: await import('@appora/ai-core').then((module) =>
              module.detectSensitiveInformation(payload),
            ),
            message: 'On-device advisory scan only.',
          };
      setFindings(response.findings);
      setMessage(response.message);
    } catch (requestError) {
      onError(requestError instanceof Error ? requestError.message : 'Could not scan the text.');
    } finally {
      onBusy(null);
    }
  }

  function updateRedactions(next: Redaction[]) {
    if (!selectedLayer) return;
    if (selectedLayer.type === 'image') {
      store.getState().execute({
        type: 'image.style.set',
        layerId: selectedLayer.id,
        patch: { redactions: next },
      });
    } else if (selectedLayer.type === 'device') {
      store.getState().execute({
        type: 'device.style.set',
        layerId: selectedLayer.id,
        patch: { redactions: next },
      });
    }
  }

  function addRedaction() {
    if (!canRedact) return;
    updateRedactions([
      ...redactions,
      {
        id: createId('redact'),
        x: 0.12,
        y: 0.44,
        width: 0.76,
        height: 0.1,
        mode: 'pixelate',
        strength: 14,
        color: '#0B1020',
        radius: 6,
      },
    ]);
  }

  return (
    <div className="space-y-3">
      <PanelDescription>
        Advisory detection for pasted text and visible copy. It cannot read text baked into pixels;
        always inspect the redacted export at 100%.
      </PanelDescription>
      <Field label="Text to scan" htmlFor="ai-sensitive-text">
        <Textarea
          id="ai-sensitive-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste support notes, OCR output or sample copy. The visible copy in this document is included automatically."
          className="min-h-16 text-[11px]"
        />
      </Field>
      <Button
        size="sm"
        variant="primary"
        className="w-full"
        onClick={() => void scan()}
        disabled={busy}
      >
        <ScanEye aria-hidden /> {busy ? 'Scanning…' : 'Scan advisory'}
      </Button>
      {message ? (
        <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">{message}</p>
      ) : null}
      {findings.length > 0 ? (
        <div className="space-y-1.5">
          {findings.map((finding, index) => (
            <div
              key={`${finding.kind}:${finding.start}:${index}`}
              className="border-[var(--warning)]/30 rounded-md border bg-[var(--warning-soft)] p-2 text-[10px]"
            >
              <p className="font-medium text-[var(--foreground)]">
                {finding.kind} · {finding.severity}
              </p>
              <p className="mt-0.5 font-mono text-[9px] text-[var(--muted-foreground)]">
                {finding.preview}
              </p>
              <p className="mt-1 text-[9px] leading-4 text-[var(--muted-foreground)]">
                {finding.advice}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="space-y-2 border-t border-[var(--border)] pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
          Manual redaction
        </p>
        <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
          {canRedact
            ? 'Applies to the selected capture. The original asset is never modified; exports contain the redacted pixels.'
            : 'Select an image or device capture layer to add a redaction.'}
        </p>
        <Button
          size="sm"
          variant="secondary"
          className="w-full"
          onClick={addRedaction}
          disabled={!canRedact}
        >
          <EyeOff aria-hidden /> Add redaction region
        </Button>
        {redactions.map((redaction, index) => (
          <div
            key={redaction.id}
            className="rounded-md border border-[var(--border)] p-2 text-[9px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--foreground)]">Region {index + 1}</span>
              <button
                type="button"
                aria-label={`Remove redaction region ${index + 1}`}
                className="rounded p-1 text-[var(--muted-foreground)] hover:text-[var(--danger)]"
                onClick={() =>
                  updateRedactions(redactions.filter((entry) => entry.id !== redaction.id))
                }
              >
                <Trash2 aria-hidden className="size-3" />
              </button>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {(['x', 'y', 'width', 'height'] as const).map((field) => (
                <label key={field} className="flex items-center gap-1">
                  <span className="w-8 text-[var(--muted-foreground)]">{field}</span>
                  <Input
                    type="number"
                    min={0}
                    max={1}
                    step={0.01}
                    value={redaction[field]}
                    onChange={(event) =>
                      updateRedactions(
                        redactions.map((entry) =>
                          entry.id === redaction.id
                            ? {
                                ...entry,
                                [field]: Math.max(0, Math.min(1, Number(event.target.value))),
                              }
                            : entry,
                        ),
                      )
                    }
                    className="h-6 px-1 text-[9px]"
                  />
                </label>
              ))}
            </div>
            <div className="mt-1 flex gap-1">
              {(['blur', 'pixelate', 'solid'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    updateRedactions(
                      redactions.map((entry) =>
                        entry.id === redaction.id ? { ...entry, mode } : entry,
                      ),
                    )
                  }
                  className={cn(
                    'rounded border px-1.5 py-0.5',
                    redaction.mode === mode
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)]',
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
        {mode === 'local'
          ? 'Local-only projects never send this text anywhere.'
          : 'Warnings are advisory only; detection is not proof that a capture is safe.'}
      </p>
    </div>
  );
}

function TemplateSection({
  mode,
  workspaceId,
  releaseId,
  serverReady,
  document,
  artboard,
  assets,
  busy,
  onBusy,
  onError,
  store,
}: {
  mode: 'demo' | 'project' | 'local';
  workspaceId: string;
  releaseId: string | null;
  serverReady: boolean;
  document: DesignDocument;
  artboard: Artboard | undefined;
  assets: { id: string; contentUrl: string }[];
  busy: boolean;
  onBusy: (value: string | null) => void;
  onError: (value: string | null) => void;
  store: ReturnType<typeof useStudioStore>;
}) {
  const [style, setStyle] = useState<'bold' | 'minimal' | 'editorial' | 'gradient' | 'playful'>(
    'bold',
  );
  const [headline, setHeadline] = useState('');
  const [proposal, setProposal] = useState<TemplateResponse | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function generate() {
    if (!artboard) return;
    onBusy('template');
    onError(null);
    try {
      let response: TemplateResponse;
      if (serverReady && releaseId) {
        response = await postJson<TemplateResponse>('/api/v1/ai/template', {
          workspaceId,
          releaseId,
          documentId: document.id,
          artboardId: artboard.id,
          style,
          headline: headline.trim() || undefined,
        });
      } else {
        const local = proposeTemplateAlternative(document, {
          workspaceId: workspaceId || 'local',
          documentId: document.id,
          artboardId: artboard.id,
          style,
          headline: headline.trim() || undefined,
        });
        response = {
          name: local.document.artboards.at(-1)?.name ?? 'AI alternative',
          document: local.document,
          changes: local.changes,
          provider: 'appora-local',
          model: 'layout-alternative-v1',
        };
      }
      setProposal(response);
      const newArtboard = response.document.artboards.find(
        (candidate) => !document.artboards.some((existing) => existing.id === candidate.id),
      );
      if (newArtboard) {
        const loaded = await loadAssetsFromUrls(assetUrls(assets));
        const rendered = await renderArtboardToDataUrl(
          response.document,
          response.document.artboards.indexOf(newArtboard),
          {
            assets: loaded,
            scale: Math.min(1, 480 / newArtboard.width),
            missingAsset: 'warn',
          },
        );
        setPreview(rendered.dataUrl);
      }
    } catch (requestError) {
      onError(
        requestError instanceof Error ? requestError.message : 'Could not generate an alternative.',
      );
    } finally {
      onBusy(null);
    }
  }

  function apply() {
    if (!proposal) return;
    const existingArtboardIds = new Set(document.artboards.map((entry) => entry.id));
    const existingSlotIds = new Set(document.captureSlots.map((entry) => entry.id));
    const newArtboard = proposal.document.artboards.find(
      (entry) => !existingArtboardIds.has(entry.id),
    );
    if (!newArtboard) {
      onError('The proposal did not include a new artboard.');
      return;
    }
    const newSlots = proposal.document.captureSlots.filter(
      (slot) => slot.artboardId === newArtboard.id && !existingSlotIds.has(slot.id),
    );
    const index = store.getState().document.artboards.length;
    store
      .getState()
      .runCommands('Apply AI alternative', [
        { type: 'artboard.add', artboard: newArtboard, index },
        ...newSlots.map((slot) => ({ type: 'captureSlot.add' as const, slot })),
      ]);
    store.getState().setArtboard(index);
    toast.success('Editable alternative added', {
      description: 'Real captures were preserved. Undo removes the whole artboard.',
      action: { label: 'Undo', onClick: () => store.getState().undo() },
    });
    if (serverReady && workspaceId) {
      void postJson('/api/v1/ai/decisions', {
        workspaceId,
        feature: 'template',
        suggestionId: newArtboard.id,
        decision: 'accepted',
        metadata: { style },
      }).catch(() => undefined);
    }
    setProposal(null);
    setPreview(null);
  }

  function reject() {
    setProposal(null);
    setPreview(null);
    if (serverReady && workspaceId && proposal) {
      void postJson('/api/v1/ai/decisions', {
        workspaceId,
        feature: 'template',
        suggestionId: proposal.name,
        decision: 'rejected',
      }).catch(() => undefined);
    }
  }

  return (
    <div className="space-y-3">
      <PanelDescription>
        Creates a new editable artboard from real layers and captures. It never invents in-app
        screens or replaces your original artboard.
      </PanelDescription>
      <Field label="Style" htmlFor="ai-template-style">
        <select
          id="ai-template-style"
          value={style}
          onChange={(event) => setStyle(event.target.value as typeof style)}
          className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px]"
        >
          {['bold', 'minimal', 'editorial', 'gradient', 'playful'].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Headline (optional)" htmlFor="ai-template-headline">
        <Input
          id="ai-template-headline"
          value={headline}
          onChange={(event) => setHeadline(event.target.value)}
          placeholder="Keep the authored copy"
          className="h-8 text-[11px]"
        />
      </Field>
      <Button
        size="sm"
        variant="primary"
        className="w-full"
        onClick={() => void generate()}
        disabled={busy || !artboard}
      >
        <Wand2 aria-hidden /> {busy ? 'Composing…' : 'Generate alternative'}
      </Button>
      {proposal ? (
        <div className="space-y-2 rounded-md border border-[var(--border)] p-2.5">
          <p className="text-[11px] font-medium text-[var(--foreground)]">{proposal.name}</p>
          {preview ? (
            <img
              src={preview}
              alt="Proposed alternative preview"
              className="max-h-40 w-full rounded object-contain"
            />
          ) : null}
          <ul className="space-y-1 text-[9px] leading-4 text-[var(--muted-foreground)]">
            {proposal.changes.map((change) => (
              <li key={change}>• {change}</li>
            ))}
          </ul>
          <div className="flex gap-1.5">
            <Button size="sm" variant="primary" onClick={apply}>
              <Check aria-hidden /> Preview &amp; add
            </Button>
            <Button size="sm" variant="ghost" onClick={reject}>
              <X aria-hidden /> Reject
            </Button>
          </div>
        </div>
      ) : null}
      <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
        {mode === 'local'
          ? 'Generated in this browser from the local document. Captures never leave the device.'
          : serverReady
            ? 'The saved release document is loaded server-side; captures are referenced by ID, not uploaded again.'
            : 'Generation uses the on-device layout engine until consent is enabled.'}
      </p>
    </div>
  );
}

function BackgroundSection({
  workspaceId,
  serverReady,
  document,
  artboard,
  busy,
  onBusy,
  onError,
  store,
}: {
  workspaceId: string;
  serverReady: boolean;
  document: DesignDocument;
  artboard: Artboard | undefined;
  busy: boolean;
  onBusy: (value: string | null) => void;
  onError: (value: string | null) => void;
  store: ReturnType<typeof useStudioStore>;
}) {
  const [style, setStyle] = useState<'mesh' | 'pattern' | 'aurora'>('mesh');
  const [seed, setSeed] = useState(20261201);
  const [result, setResult] = useState<{ paint: Paint; provenance: unknown } | null>(null);

  const colors: PaletteColor[] = Object.values(document.tokens.colors)
    .filter((color) => /^#[0-9a-fA-F]{6}$/.test(color))
    .slice(0, 8)
    .map((hex) => ({ hex, weight: 1 }));

  async function generate() {
    onBusy('background');
    onError(null);
    try {
      const input = {
        workspaceId: workspaceId || 'local',
        style,
        colors:
          colors.length > 0
            ? colors
            : [
                { hex: '#0B1020', weight: 1 },
                { hex: '#6366F1', weight: 1 },
              ],
        seed,
      };
      if (serverReady) {
        setResult(
          await postJson<{ paint: Paint; provenance: unknown }>('/api/v1/ai/background', input),
        );
      } else {
        setResult({
          paint: generateDecorativeBackground(input),
          provenance: {
            source: 'ai',
            provider: 'appora-local',
            model: 'deterministic-v1',
            generatedAt: new Date().toISOString(),
            license: 'original-generated',
          },
        });
      }
    } catch (requestError) {
      onError(
        requestError instanceof Error ? requestError.message : 'Could not generate a backdrop.',
      );
    } finally {
      onBusy(null);
    }
  }

  function apply() {
    if (!result || !artboard) return;
    const provenance = result.provenance as {
      source: 'user' | 'template' | 'ai' | 'import';
      provider?: string;
      model?: string;
      generatedAt?: string;
      license?: string;
    };
    store.getState().runCommands('Apply generated backdrop', [
      {
        type: 'artboard.background.paint.set',
        artboardId: artboard.id,
        paint: result.paint,
        provenance,
      },
    ]);
    toast.success('Generated backdrop applied', {
      description: 'Provenance is stored with the artboard. Undo restores the previous background.',
      action: { label: 'Undo', onClick: () => store.getState().undo() },
    });
  }

  return (
    <div className="space-y-3">
      <PanelDescription>
        Original decorative gradients and patterns derived from your existing palette. No
        third-party imagery is introduced.
      </PanelDescription>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Style" htmlFor="ai-background-style">
          <select
            id="ai-background-style"
            value={style}
            onChange={(event) => setStyle(event.target.value as typeof style)}
            className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px]"
          >
            {['mesh', 'pattern', 'aurora'].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Seed" htmlFor="ai-background-seed">
          <Input
            id="ai-background-seed"
            type="number"
            value={seed}
            onChange={(event) => setSeed(Number(event.target.value))}
            className="h-8 text-[11px]"
          />
        </Field>
      </div>
      <Button
        size="sm"
        variant="primary"
        className="w-full"
        onClick={() => void generate()}
        disabled={busy}
      >
        <Wand2 aria-hidden /> {busy ? 'Generating…' : 'Generate backdrop'}
      </Button>
      {result ? (
        <div className="space-y-2 rounded-md border border-[var(--border)] p-2.5">
          <p className="text-[10px] text-[var(--muted-foreground)]">
            {result.paint.type} · provenance recorded
          </p>
          <Button size="sm" variant="primary" className="w-full" onClick={apply}>
            Apply to current artboard
          </Button>
        </div>
      ) : null}
    </div>
  );
}
