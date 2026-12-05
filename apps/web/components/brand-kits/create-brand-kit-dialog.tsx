'use client';

import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  Input,
} from '@appora/ui';
import type { BrandTokens } from '@appora/design-document';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function CreateBrandKitDialog({
  workspaceId,
  presets,
}: {
  workspaceId: string;
  presets: { id: string; name: string; tokens: BrandTokens }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const presetId = String(form.get('presetId') ?? presets[0]?.id ?? '');
    const preset = presets.find((item) => item.id === presetId) ?? presets[0];
    if (!preset) {
      setError('No palette preset is available.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/brand-kits?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.get('name'),
            description: form.get('description'),
            tokens: preset.tokens,
            logoAssetId: null,
            appIconAssetId: null,
            fontIds: [],
          }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? 'Could not create the brand kit.');
      }
      setOpen(false);
      router.push(
        `/dashboard/brand-kits/${payload.brandKit.id}?workspace=${encodeURIComponent(workspaceId)}`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the brand kit.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm">
          <Plus aria-hidden /> New brand kit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a brand kit</DialogTitle>
          <DialogDescription>
            Start from a built-in token set, then edit the named colours, typography, gradients and
            radii. Attach a logo, app icon and licensed fonts after creation.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <Field label="Name" htmlFor="brand-kit-name">
            <Input
              id="brand-kit-name"
              name="name"
              placeholder="Acme brand"
              maxLength={80}
              required
              autoFocus
            />
          </Field>
          <Field label="Description" htmlFor="brand-kit-description">
            <textarea
              id="brand-kit-description"
              name="description"
              rows={2}
              maxLength={500}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            />
          </Field>
          <Field label="Base palette" htmlFor="brand-kit-preset">
            <select
              id="brand-kit-preset"
              name="presetId"
              defaultValue={presets[0]?.id}
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            >
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Create brand kit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
