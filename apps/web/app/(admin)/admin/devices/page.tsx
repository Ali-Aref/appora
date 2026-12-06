import type { Metadata } from 'next';
import { Badge, Button, Panel, PanelBody } from '@appora/ui';
import { CheckCircle2, ShieldCheck, Smartphone } from 'lucide-react';
import {
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
  fieldClass,
  FormRow,
  StatusBadge,
} from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { listAdminDeviceVersions, listDeviceAssetBases } from '@/lib/server/services/device-admin';
import {
  adminDeviceArchiveAction,
  adminDevicePublishAction,
  adminDeviceVersionAction,
} from '../actions';

export const metadata: Metadata = { title: 'Device asset administration' };

export default async function AdminDevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [bases, versions] = await Promise.all([
    Promise.resolve(listDeviceAssetBases()),
    listAdminDeviceVersions(),
  ]);
  const published = new Map(
    versions
      .filter((version) => version.status === 'published')
      .map((version) => [version.frameId, version]),
  );

  return (
    <div>
      <AdminPageHeader
        title="Device assets"
        description="Original-vector frames with versioned licensing metadata. Publishing a metadata version updates the public device reference; projects continue to render the frame version pinned in their design document."
        actions={
          <Badge variant="outline" className="gap-1">
            <Smartphone aria-hidden className="size-3" /> {bases.length} base frames
          </Badge>
        }
      />
      <AdminNotice notice={params.notice} error={params.error} />

      <div className="mt-6 space-y-4">
        {bases.map(({ frame }) => {
          const frameVersions = versions.filter((version) => version.frameId === frame.id);
          const active = published.get(frame.id);
          const effective = active?.metadata ?? {
            name: frame.name,
            platform: frame.platform,
            family: frame.family,
            style: frame.style,
            licensing: frame.licensing,
            notes: 'Original vector geometry authored for Appora.',
          };
          return (
            <AdminPanel
              key={frame.id}
              title={`${frame.name} · v${frame.version}`}
              description={`${frame.platform} ${frame.family} · ${frame.screen.width}×${frame.screen.height} screen · ${frame.licensing.license}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[9px]">
                    {frame.id}
                  </Badge>
                  <Badge variant={active ? 'accent' : 'neutral'}>
                    {active ? `metadata v${active.version}` : 'code-defined'}
                  </Badge>
                </div>
              }
            >
              <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[11px] leading-5">
                  <p className="font-medium text-[var(--foreground)]">{effective.name}</p>
                  <p className="mt-1 text-[var(--muted-foreground)]">
                    {effective.licensing.license}
                    {effective.licensing.attributionRequired ? ' · attribution required' : ''}
                  </p>
                  <p className="mt-1 text-[var(--muted-foreground)]">{effective.licensing.note}</p>
                  {effective.notes ? (
                    <p className="mt-2 text-[var(--muted-foreground)]">{effective.notes}</p>
                  ) : null}
                  <div className="mt-3 space-y-2">
                    {frameVersions.length === 0 ? (
                      <p className="text-[10px] text-[var(--muted-foreground)]">
                        No administrative versions yet.
                      </p>
                    ) : (
                      frameVersions.map((version) => (
                        <div
                          key={version.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
                        >
                          <div>
                            <p className="text-[11px] text-[var(--foreground)]">
                              v{version.version} · {version.metadata.name}
                            </p>
                            <p className="text-[9px] text-[var(--muted-foreground)]">
                              {version.changelog || 'No changelog'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <StatusBadge status={version.status} />
                            {version.status === 'draft' ? (
                              <form action={adminDevicePublishAction}>
                                <input type="hidden" name="id" value={version.id} />
                                <Button type="submit" size="sm">
                                  Publish
                                </Button>
                              </form>
                            ) : null}
                            {version.status !== 'published' && version.status !== 'archived' ? (
                              <form action={adminDeviceArchiveAction}>
                                <input type="hidden" name="id" value={version.id} />
                                <Button type="submit" size="sm" variant="secondary">
                                  Archive
                                </Button>
                              </form>
                            ) : null}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <form action={adminDeviceVersionAction} className="space-y-2">
                  <input type="hidden" name="frameId" value={frame.id} />
                  <input type="hidden" name="platform" value={frame.platform} />
                  <input type="hidden" name="family" value={frame.family} />
                  <input type="hidden" name="style" value={frame.style} />
                  <FormRow label="Display name" htmlFor={`name-${frame.id}`}>
                    <input
                      id={`name-${frame.id}`}
                      name="name"
                      className={fieldClass}
                      defaultValue={effective.name}
                      required
                    />
                  </FormRow>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <FormRow label="Licence" htmlFor={`license-${frame.id}`}>
                      <input
                        id={`license-${frame.id}`}
                        name="license"
                        className={fieldClass}
                        defaultValue={effective.licensing.license}
                        required
                      />
                    </FormRow>
                    <FormRow label="Change note" htmlFor={`changelog-${frame.id}`}>
                      <input
                        id={`changelog-${frame.id}`}
                        name="changelog"
                        className={fieldClass}
                        placeholder="Why this version?"
                      />
                    </FormRow>
                  </div>
                  <FormRow label="Licence note" htmlFor={`note-${frame.id}`}>
                    <input
                      id={`note-${frame.id}`}
                      name="licenseNote"
                      className={fieldClass}
                      defaultValue={effective.licensing.note}
                    />
                  </FormRow>
                  <FormRow label="Asset notes" htmlFor={`notes-${frame.id}`}>
                    <input
                      id={`notes-${frame.id}`}
                      name="notes"
                      className={fieldClass}
                      defaultValue={effective.notes}
                    />
                  </FormRow>
                  <label className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                    <input
                      type="checkbox"
                      name="attributionRequired"
                      defaultChecked={effective.licensing.attributionRequired}
                    />
                    Attribution required
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <Button type="submit" size="sm" variant="secondary">
                      Create metadata version
                    </Button>
                    <span className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)]">
                      <ShieldCheck aria-hidden className="size-3" /> immutable after publish
                    </span>
                  </div>
                </form>
              </div>
            </AdminPanel>
          );
        })}
      </div>

      <Panel className="mt-5">
        <PanelBody className="flex gap-3 text-[11px] leading-5 text-[var(--muted-foreground)]">
          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--success)]" />
          <p>
            Frame geometry is code-defined and validated by the device-library tests. Administrative
            versions carry display names, licensing and notes; they never mutate a design document
            or silently re-render an existing project at a new geometry version.
          </p>
        </PanelBody>
      </Panel>
    </div>
  );
}
