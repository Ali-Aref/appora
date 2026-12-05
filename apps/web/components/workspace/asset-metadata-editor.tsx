'use client';

import { Button, toast } from '@appora/ui';
import { Pencil, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function AssetMetadataEditor({
  assetId,
  tags,
  folderId,
  folders,
}: {
  assetId: string;
  tags: string[];
  folderId: string | null;
  folders: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState(tags.join(', '));
  const [folder, setFolder] = useState(folderId ?? '');

  async function save() {
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/assets/${encodeURIComponent(assetId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tags: value
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
          folderId: folder || null,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not update the asset.');
      toast.success('Asset updated');
      setOpen(false);
      router.refresh();
    } catch (reason) {
      toast.error('Update failed', {
        description: reason instanceof Error ? reason.message : 'Try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Edit tags and folder"
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden />
      </Button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-md border border-[var(--border)] p-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium text-[var(--foreground)]">Tags &amp; folder</span>
        <button type="button" aria-label="Cancel editing" onClick={() => setOpen(false)}>
          <X aria-hidden className="size-3 text-[var(--muted-foreground)]" />
        </button>
      </div>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="finance, hero, ios"
        aria-label="Asset tags"
        className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none focus-visible:border-[var(--accent)]"
      />
      <select
        value={folder}
        onChange={(event) => setFolder(event.target.value)}
        aria-label="Asset folder"
        className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none"
      >
        <option value="">Unfiled</option>
        {folders.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <Button
        size="sm"
        variant="secondary"
        className="w-full"
        loading={busy}
        onClick={() => void save()}
      >
        Save metadata
      </Button>
    </div>
  );
}
