import type { Metadata } from 'next';
import {
  Badge,
  Button,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
} from '@appora/ui';
import { ArrowRight, Palette, Type } from 'lucide-react';
import Link from 'next/link';
import { CreateBrandKitDialog } from '@/components/brand-kits/create-brand-kit-dialog';
import { requireUser } from '@/lib/server/session';
import { listBrandKits } from '@/lib/server/services/brand-kits';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Brand kits' };

export default async function BrandKitsPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const kits = await listBrandKits(user.id, workspace.id);
  const presets = kits
    .filter((kit) => kit.builtin)
    .map((kit) => ({ id: kit.id, name: kit.name, tokens: kit.tokens }));

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Workspace</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Brand kits
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Named colours, typography, gradients, radii, logo, app icon and licensed fonts. Apply a
            kit from the studio Brand tab to every token-bound property at once.
          </p>
        </div>
        <CreateBrandKitDialog workspaceId={workspace.id} presets={presets} />
      </div>

      <Panel className="mt-7">
        <PanelHeader>
          <div>
            <PanelTitle>Available kits</PanelTitle>
            <PanelDescription>
              {kits.filter((kit) => kit.builtin).length} built-in presets ·{' '}
              {kits.filter((kit) => !kit.builtin).length} custom workspace kits
            </PanelDescription>
          </div>
          <Palette aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
        </PanelHeader>
        <PanelBody>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {kits.map((kit) => (
              <article
                key={kit.id}
                className="overflow-hidden rounded-xl border border-[var(--border)]"
              >
                <div
                  className="flex h-20 items-end gap-1 p-2"
                  style={{
                    background: `linear-gradient(135deg, ${kit.tokens.colors.background ?? '#0B1020'}, ${kit.tokens.colors.surface ?? '#111827'})`,
                  }}
                >
                  {Object.entries(kit.tokens.colors)
                    .slice(0, 6)
                    .map(([key, color]) => (
                      <span
                        key={key}
                        className="h-10 flex-1 rounded border border-white/15"
                        style={{ backgroundColor: color }}
                        title={`${key}: ${color}`}
                      />
                    ))}
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                      {kit.name}
                    </h2>
                    <Badge
                      variant={kit.builtin ? 'outline' : 'accent'}
                      className="px-1.5 py-0 text-[9px]"
                    >
                      {kit.builtin ? 'Built-in' : 'Custom'}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 min-h-8 text-[10px] leading-4 text-[var(--muted-foreground)]">
                    {kit.description || 'Workspace brand palette'}
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-[9px] text-[var(--subtle-foreground)]">
                    <span className="flex items-center gap-1">
                      <Type aria-hidden className="size-3" />{' '}
                      {Object.keys(kit.tokens.typography).length} roles
                    </span>
                    <span>{kit.fonts.length} fonts</span>
                    {kit.logoAssetId ? <span>logo</span> : null}
                    {kit.appIconAssetId ? <span>icon</span> : null}
                  </div>
                  <Button asChild size="sm" variant="secondary" className="mt-2 w-full">
                    <Link href={`/dashboard/brand-kits/${kit.id}?workspace=${workspace.id}`}>
                      Open kit <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </PanelBody>
      </Panel>
    </div>
  );
}
