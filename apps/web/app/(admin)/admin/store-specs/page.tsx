import type { Metadata } from 'next';
import { Badge, Button, Panel, PanelBody } from '@appora/ui';
import { CheckCircle2, History, ShieldAlert } from 'lucide-react';
import {
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
  fieldClass,
  FormRow,
  StatusBadge,
} from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import {
  listAdminStoreSpecVersions,
  listPublicStoreSpecifications,
} from '@/lib/server/services/store-specs-admin';
import { listStoreSpecifications } from '@appora/store-specs';
import {
  adminStoreSpecArchiveAction,
  adminStoreSpecCreateAction,
  adminStoreSpecPublishAction,
  adminStoreSpecRollbackAction,
  adminStoreSpecUpdateAction,
} from '../actions';

export const metadata: Metadata = { title: 'Store specification administration' };

export default async function AdminStoreSpecsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [versions, active] = await Promise.all([
    listAdminStoreSpecVersions(),
    listPublicStoreSpecifications(),
  ]);
  const builtins = listStoreSpecifications();

  return (
    <div>
      <AdminPageHeader
        title="Store specifications"
        description="Versioned App Store and Google Play rules with source evidence, validation and rollback. Published versions drive the public store reference; every publication and rollback is audited. Historical versions are immutable."
        actions={
          <Badge variant="outline" className="gap-1">
            <History aria-hidden className="size-3" /> {versions.length} admin versions
          </Badge>
        }
      />
      <AdminNotice notice={params.notice} error={params.error} />

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {active.map((specification) => (
          <Panel key={specification.id}>
            <PanelBody>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--foreground)]">
                    {specification.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                    v{specification.version} · verified {specification.verifiedAt} ·{' '}
                    {specification.targets.length} targets
                  </p>
                </div>
                <Badge
                  variant={specification.registrySource === 'administrator' ? 'accent' : 'outline'}
                >
                  {specification.registrySource === 'administrator'
                    ? 'Published by admin'
                    : 'Built-in registry'}
                </Badge>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-[10px] text-[var(--muted-foreground)]">
                <div>
                  <p className="uppercase tracking-wide">Screens</p>
                  <p className="mt-0.5 font-mono text-[12px] text-[var(--foreground)]">
                    {specification.maxScreenshots}
                  </p>
                </div>
                <div>
                  <p className="uppercase tracking-wide">Formats</p>
                  <p className="mt-0.5 text-[12px] text-[var(--foreground)]">
                    {specification.screenshotFormats.join(', ')}
                  </p>
                </div>
                <div>
                  <p className="uppercase tracking-wide">Alpha</p>
                  <p className="mt-0.5 text-[12px] text-[var(--foreground)]">
                    {specification.transparency}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {specification.sources.map((source) => (
                  <a
                    key={source.url}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-[10px] text-[var(--accent)] hover:underline"
                  >
                    {source.label} · verified {source.verifiedAt}
                  </a>
                ))}
              </div>
            </PanelBody>
          </Panel>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {builtins.map((builtin) => (
          <AdminPanel
            key={builtin.storeId}
            title={`New ${builtin.storeId} draft`}
            description="Edit the JSON registry, then create a draft. Invalid schemas and contradictory rules are rejected before saving."
          >
            <form action={adminStoreSpecCreateAction} className="space-y-3">
              <input type="hidden" name="storeId" value={builtin.storeId} />
              <input type="hidden" name="basedOnVersion" value={builtin.version} />
              <div className="grid grid-cols-2 gap-2">
                <FormRow label="Version" htmlFor={`version-${builtin.storeId}`}>
                  <input
                    id={`version-${builtin.storeId}`}
                    name="version"
                    className={fieldClass}
                    defaultValue={nextVersion(builtin.version)}
                    required
                  />
                </FormRow>
                <FormRow label="Changelog" htmlFor={`changelog-${builtin.storeId}`}>
                  <input
                    id={`changelog-${builtin.storeId}`}
                    name="changelog"
                    className={fieldClass}
                    placeholder="What changed?"
                  />
                </FormRow>
              </div>
              <FormRow
                label="Specification JSON"
                htmlFor={`spec-${builtin.storeId}`}
                hint="The id, storeId and version must match the selected store and version fields."
              >
                <textarea
                  id={`spec-${builtin.storeId}`}
                  name="specification"
                  rows={16}
                  spellCheck={false}
                  className={`${fieldClass} h-auto py-2 font-mono text-[10px] leading-4`}
                  defaultValue={JSON.stringify(builtin, null, 2)}
                />
              </FormRow>
              <Button type="submit" size="sm">
                Create draft
              </Button>
            </form>
          </AdminPanel>
        ))}
      </div>

      <AdminPanel
        className="mt-5"
        title="Version history"
        description="Drafts are editable; published and archived versions are immutable content. Rollback republishes a previous version instead of rewriting it."
      >
        {versions.length === 0 ? (
          <p className="text-[12px] text-[var(--muted-foreground)]">
            No administrator versions yet. The built-in registry remains active.
          </p>
        ) : (
          <div className="space-y-4">
            {versions.map((version) => (
              <div key={version.id} className="rounded-lg border border-[var(--border)] p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-semibold text-[var(--foreground)]">
                        {version.specification.name} {version.version}
                      </p>
                      <StatusBadge status={version.status} />
                      <Badge variant="outline" className="font-mono text-[9px]">
                        {version.checksum.slice(0, 12)}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                      {version.changelog || 'No changelog'} · {version.specification.targets.length}{' '}
                      targets · created {version.createdAt.toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {version.status === 'draft' ? (
                      <form action={adminStoreSpecPublishAction}>
                        <input type="hidden" name="id" value={version.id} />
                        <Button type="submit" size="sm">
                          Publish
                        </Button>
                      </form>
                    ) : null}
                    {version.status !== 'published' ? (
                      <form action={adminStoreSpecRollbackAction}>
                        <input type="hidden" name="storeId" value={version.storeId} />
                        <input type="hidden" name="targetVersion" value={version.version} />
                        <Button type="submit" size="sm" variant="secondary">
                          Rollback to this
                        </Button>
                      </form>
                    ) : null}
                    {version.status !== 'published' && version.status !== 'archived' ? (
                      <form action={adminStoreSpecArchiveAction}>
                        <input type="hidden" name="id" value={version.id} />
                        <Button type="submit" size="sm" variant="secondary">
                          Archive
                        </Button>
                      </form>
                    ) : null}
                  </div>
                </div>
                {version.status === 'draft' ? (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[11px] font-medium text-[var(--accent)]">
                      Edit draft JSON
                    </summary>
                    <form action={adminStoreSpecUpdateAction} className="mt-2 space-y-2">
                      <input type="hidden" name="id" value={version.id} />
                      <textarea
                        name="specification"
                        rows={14}
                        spellCheck={false}
                        className={`${fieldClass} h-auto py-2 font-mono text-[10px] leading-4`}
                        defaultValue={JSON.stringify(version.specification, null, 2)}
                      />
                      <input
                        name="changelog"
                        className={fieldClass}
                        defaultValue={version.changelog}
                        placeholder="Changelog"
                      />
                      <Button type="submit" size="sm" variant="secondary">
                        Save draft
                      </Button>
                    </form>
                  </details>
                ) : (
                  <p className="mt-2 flex items-center gap-1 text-[10px] text-[var(--muted-foreground)]">
                    {version.status === 'published' ? (
                      <>
                        <CheckCircle2 aria-hidden className="size-3 text-[var(--success)]" />
                        Active for {version.storeId}
                      </>
                    ) : (
                      <>
                        <ShieldAlert aria-hidden className="size-3" />
                        Archived immutable version
                      </>
                    )}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </AdminPanel>

      <Panel className="mt-5">
        <PanelBody className="grid gap-2 text-[11px] leading-5 text-[var(--muted-foreground)] sm:grid-cols-2">
          <p>
            A malformed update is rejected by schema parsing and cross-field checks before it can be
            saved as a draft, and the publish action validates the stored payload again.
          </p>
          <p>
            Existing export jobs keep the specification versions recorded in their immutable
            snapshot, so publishing a new registry version does not rewrite historical jobs.
          </p>
        </PanelBody>
      </Panel>
    </div>
  );
}

function nextVersion(version: string): string {
  const match = /^(.*?)(\d+)$/.exec(version);
  if (!match) return `${version}.1`;
  return `${match[1]}${Number(match[2]) + 1}`;
}
