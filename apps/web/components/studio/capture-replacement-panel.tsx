'use client';

import { Alert, Badge, Button, cn, toast } from '@appora/ui';
import {
  previewSemanticCaptureReplacement,
  replaceSemanticCapture,
  type SemanticCapturePreview,
} from '@appora/release-core';
import { ImageUp, RefreshCw, ScanSearch } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStudio, useStudioStore } from './studio-provider';

export function CaptureReplacementPanel() {
  const document = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const release = useStudio((state) => state.release);
  const mode = useStudio((state) => state.mode);
  const store = useStudioStore();
  const [semanticKey, setSemanticKey] = useState('');
  const [assetId, setAssetId] = useState('');
  const [preview, setPreview] = useState<SemanticCapturePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(
    () => previewSemanticCaptureReplacement(document, {}).availableSemanticKeys,
    [document],
  );
  const activeKey = semanticKey || options[0]?.key || '';

  async function loadPreview() {
    if (!activeKey) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'local' || !release) {
        setPreview(previewSemanticCaptureReplacement(document, { semanticKey: activeKey }));
      } else {
        const response = await fetch(`/api/v1/releases/${release.id}/captures/preview`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ semanticKey: activeKey, scope: 'all' }),
        });
        const body = (await response.json().catch(() => null)) as {
          preview?: SemanticCapturePreview;
          error?: { message?: string };
        } | null;
        if (!response.ok || !body?.preview) {
          throw new Error(body?.error?.message ?? 'Could not preview the capture replacement.');
        }
        setPreview(body.preview);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not preview the replacement.');
    } finally {
      setBusy(false);
    }
  }

  async function applyReplacement() {
    if (!activeKey || !assetId) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'local' || !release) {
        const replacement = replaceSemanticCapture(document, {
          semanticKey: activeKey,
          assetId,
          scope: 'all',
        });
        if (replacement.replacedSlots === 0) {
          throw new Error('No capture slot matched that semantic key.');
        }
        store.getState().replaceDocument(replacement.document);
        toast.success('Capture replaced locally', {
          description: `${replacement.replacedLayers} layer(s) updated in this browser.`,
        });
      } else {
        const response = await fetch(`/api/v1/releases/${release.id}/captures/replace`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semanticKey: activeKey,
            assetId,
            scope: 'all',
            baseRevision: store.getState().revision,
          }),
        });
        const body = (await response.json().catch(() => null)) as {
          revision?: number;
          replacedLayers?: number;
          error?: { message?: string };
        } | null;
        if (!response.ok || body?.revision === undefined) {
          throw new Error(body?.error?.message ?? 'Could not replace the capture.');
        }
        await store.getState().reloadLatest();
        toast.success('Capture replaced', {
          description: `Saved as revision ${body.revision} · ${body.replacedLayers ?? 0} layer(s) updated. Earlier releases are unchanged.`,
        });
      }
      setPreview(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not replace the capture.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-2 rounded-lg border border-[var(--border)] p-3">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
        <ScanSearch aria-hidden className="size-3" /> Semantic capture replacement
      </p>
      <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
        Replace a capture everywhere its semantic slot is bound. Other releases and revisions are
        never changed.
      </p>
      {options.length === 0 ? (
        <p className="text-[10px] text-[var(--warning)]">
          This document has no semantic capture keys yet. Add one in the Devices tab.
        </p>
      ) : (
        <>
          <select
            aria-label="Semantic capture slot"
            value={activeKey}
            onChange={(event) => {
              setSemanticKey(event.target.value);
              setPreview(null);
            }}
            className="h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px]"
          >
            {options.map((option) => (
              <option key={option.key} value={option.key}>
                {option.key} · {option.slots} slot(s) · {option.artboards} artboard(s)
              </option>
            ))}
          </select>
          <select
            aria-label="Replacement capture"
            value={assetId}
            onChange={(event) => setAssetId(event.target.value)}
            className="h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px]"
          >
            <option value="">Choose a capture</option>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.originalName}
              </option>
            ))}
          </select>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 flex-1 text-[10px]"
              loading={busy}
              onClick={() => void loadPreview()}
            >
              <RefreshCw aria-hidden /> Impact preview
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-7 flex-1 text-[10px]"
              loading={busy}
              disabled={!assetId}
              onClick={() => void applyReplacement()}
            >
              <ImageUp aria-hidden /> Replace
            </Button>
          </div>
          {preview ? (
            <div className="space-y-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-2">
              <p className="flex flex-wrap gap-1">
                <Badge variant="outline" className="text-[8px]">
                  {preview.affectedSlotIds.length} slots
                </Badge>
                <Badge variant="outline" className="text-[8px]">
                  {preview.affectedArtboardIds.length} artboards
                </Badge>
                <Badge variant="outline" className="text-[8px]">
                  {preview.affectedLayerIds.length} layers
                </Badge>
              </p>
              {preview.bindings.map((binding) => (
                <p
                  key={`${binding.slotId}-${binding.artboardId}`}
                  className={cn('text-[9px] leading-3 text-[var(--muted-foreground)]')}
                >
                  {binding.artboardName} · {binding.slotName}
                  {binding.locale ? ` · ${binding.locale}` : ''} · {binding.layerIds.length}{' '}
                  layer(s)
                </p>
              ))}
            </div>
          ) : null}
        </>
      )}
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </div>
  );
}
