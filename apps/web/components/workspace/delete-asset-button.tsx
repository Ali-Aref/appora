'use client';

import { Button, toast } from '@appora/ui';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function DeleteAssetButton({ assetId, name }: { assetId: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="danger-ghost"
      size="icon-sm"
      aria-label={`Delete ${name}`}
      loading={pending}
      onClick={() => {
        if (!window.confirm(`Delete "${name}"? Referenced captures cannot be deleted.`)) return;
        startTransition(async () => {
          const response = await fetch(`/api/v1/assets/${assetId}`, { method: 'DELETE' });
          if (!response.ok) {
            const body = await response.json().catch(() => null);
            toast.error('Delete failed', {
              description: body?.error?.message ?? `Request failed (${response.status}).`,
            });
            return;
          }
          toast.success('Asset deleted');
          router.refresh();
        });
      }}
    >
      <Trash2 aria-hidden />
    </Button>
  );
}
