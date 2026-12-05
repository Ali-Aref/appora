import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { BrandKitEditor } from '@/components/brand-kits/brand-kit-editor';
import { withPageAccess } from '@/lib/server/page-access';
import { requireUser } from '@/lib/server/session';
import { getBrandKit } from '@/lib/server/services/brand-kits';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Brand kit' };

export default async function BrandKitDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ kitId: string }>;
  searchParams: Promise<{ workspace?: string }>;
}) {
  const user = await requireUser();
  const { kitId } = await params;
  const query = await searchParams;
  const workspace = await resolveWorkspace(user.id, query.workspace);
  const kit = await withPageAccess(() => getBrandKit(user.id, workspace.id, kitId));

  return (
    <div>
      <Link
        href={`/dashboard/brand-kits?workspace=${workspace.id}`}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft aria-hidden className="size-3" /> All brand kits
      </Link>
      <div className="mb-6 mt-4 flex flex-wrap items-center gap-2">
        <Badge variant="accent">{kit.builtin ? 'Built-in preset' : 'Custom kit'}</Badge>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
          {kit.name}
        </h1>
      </div>

      <BrandKitEditor
        workspaceId={workspace.id}
        kit={{
          id: kit.id,
          name: kit.name,
          description: kit.description,
          builtin: kit.builtin,
          tokens: kit.tokens,
          logoAssetId: kit.logoAssetId,
          appIconAssetId: kit.appIconAssetId,
          logoUrl: kit.logoAssetId ? `/api/v1/assets/${kit.logoAssetId}/content` : null,
          appIconUrl: kit.appIconAssetId ? `/api/v1/assets/${kit.appIconAssetId}/content` : null,
          fonts: kit.fonts,
        }}
      />
    </div>
  );
}
