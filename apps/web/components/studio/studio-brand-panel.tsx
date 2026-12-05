'use client';

import { Badge, Button, PanelDescription, PanelTitle, toast } from '@appora/ui';
import { Check, Palette, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { StudioBrandKit } from '@/lib/studio/store';
import { useStudio } from './studio-provider';

function swatches(kit: StudioBrandKit): string[] {
  const colors = kit.tokens.colors;
  return [colors.background, colors.surface, colors.accent, colors.accent2, colors.text]
    .filter((value): value is string => Boolean(value))
    .slice(0, 5);
}

export function StudioBrandPanel() {
  const brandKits = useStudio((state) => state.brandKits);
  const documentName = useStudio((state) => state.document.name);
  const brandPreview = useStudio((state) => state.brandPreview);
  const applyBrandKit = useStudio((state) => state.applyBrandKit);
  const undo = useStudio((state) => state.undo);
  const [pending, setPending] = useState<string | null>(null);

  const pendingKit = brandKits.find((kit) => kit.id === pending) ?? null;
  const pendingPreview = pending ? brandPreview(pending) : null;

  function apply() {
    if (!pendingKit) return;
    const result = applyBrandKit(pendingKit.id);
    if (!result) return;
    toast.success(`${result.kitName} applied`, {
      description:
        result.properties === 0
          ? 'No token-bound properties yet. Bind layer colours or type in the inspector first.'
          : `${result.layers} layers · ${result.artboards} artboards · ${result.properties} bound properties`,
      action: { label: 'Undo', onClick: undo },
    });
    setPending(null);
  }

  return (
    <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
      <PanelTitle className="text-xs">Brand kits</PanelTitle>
      <PanelDescription className="mt-1">
        Apply named colours, typography, gradients and radii to every token-bound property in{' '}
        <span className="font-medium text-[var(--foreground)]">{documentName}</span>.
      </PanelDescription>

      {brandKits.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-[var(--border-strong)] p-3 text-[11px] leading-5 text-[var(--muted-foreground)]">
          No brand kits yet. Create one in the dashboard to reuse a palette across projects.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {brandKits.map((kit) => {
            const active = pending === kit.id;
            return (
              <div
                key={kit.id}
                className={`rounded-lg border p-2.5 transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface)]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-[var(--surface-muted)]">
                    <Palette aria-hidden className="size-3.5 text-[var(--accent)]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[12px] font-medium text-[var(--foreground)]">
                      {kit.name}
                      {kit.builtin ? (
                        <Badge variant="outline" className="px-1 py-0 text-[9px]">
                          Built-in
                        </Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-[var(--muted-foreground)]">
                      {kit.description || 'Custom workspace palette'}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1">
                  {swatches(kit).map((color) => (
                    <span
                      key={color}
                      className="size-4 rounded-full border border-black/10"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                  <span className="ml-auto text-[9px] text-[var(--subtle-foreground)]">
                    {Object.keys(kit.tokens.typography).length} type ·{' '}
                    {Object.keys(kit.tokens.gradients).length} gradients
                  </span>
                </div>

                {active && pendingPreview ? (
                  <div className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2">
                    <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                      Preview: updates{' '}
                      <strong className="text-[var(--foreground)]">
                        {pendingPreview.properties} bound properties
                      </strong>{' '}
                      on {pendingPreview.layers} layers and {pendingPreview.artboards} artboards.
                      Unbound local edits stay untouched.
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <Button size="sm" variant="primary" onClick={apply}>
                        <Check aria-hidden /> Apply kit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPending(null)}>
                        <RotateCcw aria-hidden /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-2 w-full"
                    onClick={() => setPending(kit.id)}
                  >
                    Preview &amp; apply
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-4 rounded-md bg-[var(--surface-muted)] p-2 text-[10px] leading-4 text-[var(--muted-foreground)]">
        Editing a bound colour or type value removes that binding, so your deliberate local override
        survives the next brand change.
      </p>
    </div>
  );
}
