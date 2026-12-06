'use client';

import { Alert, Badge, Button, Panel, PanelBody } from '@appora/ui';
import { Eye, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

export function AdminAssetInspector({
  initialAssetId,
  assets,
}: {
  initialAssetId?: string;
  assets: { id: string; originalName: string; workspaceName: string; createdAt: string }[];
}) {
  const [assetId, setAssetId] = useState(initialAssetId ?? assets[0]?.id ?? '');
  const [reason, setReason] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function open(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (reason.trim().length < 10) {
        throw new Error('Describe why this private capture must be opened (10+ characters).');
      }
      const url = `/api/v1/admin/assets/${encodeURIComponent(assetId)}/content?reason=${encodeURIComponent(reason)}`;
      const response = await fetch(url);
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error?.message ?? 'The capture could not be opened.');
      }
      const blob = await response.blob();
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (reasonError) {
      setError(
        reasonError instanceof Error ? reasonError.message : 'The capture could not be opened.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
      <Panel>
        <PanelBody className="space-y-3">
          <p className="flex items-center gap-2 text-[12px] font-medium text-[var(--foreground)]">
            <ShieldCheck aria-hidden className="size-4 text-[var(--accent)]" />
            Audited private access
          </p>
          <p className="text-[11px] leading-5 text-[var(--muted-foreground)]">
            The reason is written to the audit log together with your account, the workspace and the
            asset id before the response is returned. Workspace members are unaffected.
          </p>
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <form onSubmit={open} className="space-y-3">
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Asset
              <select
                value={assetId}
                onChange={(event) => setAssetId(event.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.originalName} · {asset.workspaceName}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Support reason
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                placeholder="Ticket #1234 — user reports a corrupt export and consented to support review."
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              />
            </label>
            <Button type="submit" loading={loading} disabled={!assetId}>
              <Eye aria-hidden /> Open and audit
            </Button>
          </form>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBody>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[var(--foreground)]">Preview</p>
            <Badge variant="outline" className="text-[9px]">
              no-store · audited
            </Badge>
          </div>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Private capture preview"
              className="mt-3 max-h-[560px] w-full rounded-md border border-[var(--border)] object-contain"
            />
          ) : (
            <p className="mt-3 rounded-md border border-dashed border-[var(--border-strong)] px-4 py-16 text-center text-[11px] text-[var(--muted-foreground)]">
              Open a capture with a stated reason to preview it. Every open creates an audit event.
            </p>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
