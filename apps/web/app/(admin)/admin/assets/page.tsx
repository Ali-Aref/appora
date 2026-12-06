import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { LockKeyhole } from 'lucide-react';
import { AdminAssetInspector } from '@/components/admin/admin-asset-inspector';
import { AdminPageHeader, AdminPanel } from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { listAdminAssets } from '@/lib/server/services/admin';

export const metadata: Metadata = { title: 'Private asset access' };

export default async function AdminAssetsPage() {
  await requireAdmin();
  const assets = await listAdminAssets(100);

  return (
    <div>
      <AdminPageHeader
        title="Private assets"
        description="Support access to private captures is intentionally narrow: choose an asset, state a reason, and the server records the access in the audit log before returning the bytes. There is no bulk browsing or download."
        actions={
          <Badge variant="outline" className="gap-1">
            <LockKeyhole aria-hidden className="size-3" /> {assets.length} recent
          </Badge>
        }
      />

      <div className="mt-6">
        <AdminAssetInspector
          assets={assets.map((asset) => ({
            id: asset.id,
            originalName: asset.originalName,
            workspaceName: asset.workspaceName,
            createdAt: asset.createdAt.toISOString(),
          }))}
        />
      </div>

      <AdminPanel
        className="mt-5"
        title="Recent capture metadata"
        description="Metadata only. Thumbnails and bytes use the workspace-authorized routes."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[11px]">
            <thead className="text-[9px] uppercase tracking-wide text-[var(--subtle-foreground)]">
              <tr>
                <th className="px-2 py-2">Capture</th>
                <th className="px-2 py-2">Workspace</th>
                <th className="px-2 py-2">Type</th>
                <th className="px-2 py-2">Dimensions</th>
                <th className="px-2 py-2">Size</th>
                <th className="px-2 py-2">Tags</th>
                <th className="px-2 py-2">Created</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.id} className="border-t border-[var(--border)]">
                  <td className="max-w-[220px] truncate px-2 py-2 font-medium text-[var(--foreground)]">
                    {asset.originalName}
                  </td>
                  <td className="px-2 py-2 text-[var(--muted-foreground)]">
                    {asset.workspaceName}
                  </td>
                  <td className="px-2 py-2 text-[var(--muted-foreground)]">{asset.mimeType}</td>
                  <td className="px-2 py-2 font-mono">
                    {asset.width}×{asset.height}
                  </td>
                  <td className="px-2 py-2 font-mono">{Math.round(asset.byteSize / 1024)} KB</td>
                  <td className="px-2 py-2 text-[var(--muted-foreground)]">
                    {asset.tags.join(', ') || '—'}
                  </td>
                  <td className="px-2 py-2 text-[var(--muted-foreground)]">
                    {asset.createdAt.toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminPanel>
    </div>
  );
}
