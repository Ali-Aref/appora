import type { Metadata } from 'next';
import { Badge, Button, Panel, PanelBody } from '@appora/ui';
import { ExternalLink, ImageIcon, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { ArtboardThumbnail } from '@/components/studio/artboard-thumbnail';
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
  builtinTemplateOptions,
  getPlatformTemplateDetail,
  listAdminPlatformTemplates,
} from '@/lib/server/services/platform-templates';
import {
  adminTemplateDraftAction,
  adminTemplatePreviewAction,
  adminTemplateStatusAction,
} from '../actions';

export const metadata: Metadata = { title: 'Template administration' };

function assetsFromPreview(preview: Record<string, string>) {
  return Object.entries(preview).map(([id, url]) => ({
    id,
    originalName: id,
    width: 0,
    height: 0,
    contentUrl: url,
    thumbnailUrl: url,
  }));
}

export default async function AdminTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [templates, options] = await Promise.all([
    listAdminPlatformTemplates(),
    Promise.resolve(builtinTemplateOptions()),
  ]);
  const details = await Promise.all(
    templates.map(async (template) => ({
      summary: template,
      detail: await getPlatformTemplateDetail(template.id, { includeUnpublished: true }),
    })),
  );

  return (
    <div>
      <AdminPageHeader
        title="Template publishing"
        description="Create an immutable platform template version from a reviewed built-in set, generate previews, move it through review and publish it to every workspace. Archived template versions stop appearing publicly but existing projects keep their pinned version."
        actions={
          <Badge variant="outline">
            {templates.filter((template) => template.status === 'published').length} published
          </Badge>
        }
      />
      <AdminNotice notice={params.notice} error={params.error} />

      <div className="mt-6 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <AdminPanel
          title="Create a draft"
          description="Starts from a built-in set and clones its document into a new immutable platform version."
        >
          <form action={adminTemplateDraftAction} className="space-y-3">
            <FormRow label="Built-in source" htmlFor="builtinId">
              <select id="builtinId" name="builtinId" className={fieldClass} required>
                {options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} · {option.category} · {option.screenCount} screens
                  </option>
                ))}
              </select>
            </FormRow>
            <FormRow
              label="Public name override"
              htmlFor="template-name"
              hint="Leave blank to keep the built-in name."
            >
              <input id="template-name" name="name" className={fieldClass} maxLength={120} />
            </FormRow>
            <FormRow label="Description override" htmlFor="template-description">
              <textarea
                id="template-description"
                name="description"
                maxLength={2000}
                rows={3}
                className={`${fieldClass} h-auto py-2`}
              />
            </FormRow>
            <Button type="submit" size="sm">
              Create draft
            </Button>
          </form>
        </AdminPanel>

        <AdminPanel
          title="Published catalogue"
          description="Platform templates are visible in the public gallery and the workspace gallery once published."
        >
          {details.length === 0 ? (
            <p className="text-[12px] text-[var(--muted-foreground)]">
              No platform templates have been created yet. The 42 built-in sets remain available.
            </p>
          ) : (
            <div className="space-y-4">
              {details.map(({ summary, detail }) => (
                <div key={summary.id} className="rounded-lg border border-[var(--border)] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold text-[var(--foreground)]">
                          {summary.name}
                        </p>
                        <StatusBadge status={summary.status} />
                        <Badge variant="outline" className="font-mono text-[9px]">
                          v{summary.currentVersion}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                        {summary.category} · {summary.style} · {summary.screenCount} screens ·{' '}
                        {summary.previewGeneratedAt ? 'previews generated' : 'no previews yet'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <form action={adminTemplatePreviewAction}>
                        <input type="hidden" name="id" value={summary.id} />
                        <Button type="submit" size="sm" variant="secondary">
                          <RefreshCw aria-hidden /> Previews
                        </Button>
                      </form>
                      {summary.status === 'draft' ? (
                        <form action={adminTemplateStatusAction}>
                          <input type="hidden" name="id" value={summary.id} />
                          <input type="hidden" name="status" value="review" />
                          <Button type="submit" size="sm" variant="secondary">
                            To review
                          </Button>
                        </form>
                      ) : null}
                      {summary.status === 'draft' || summary.status === 'review' ? (
                        <form action={adminTemplateStatusAction}>
                          <input type="hidden" name="id" value={summary.id} />
                          <input type="hidden" name="status" value="published" />
                          <Button type="submit" size="sm">
                            <Send aria-hidden /> Publish
                          </Button>
                        </form>
                      ) : null}
                      {summary.status !== 'archived' ? (
                        <form action={adminTemplateStatusAction}>
                          <input type="hidden" name="id" value={summary.id} />
                          <input type="hidden" name="status" value="archived" />
                          <Button type="submit" size="sm" variant="secondary">
                            Archive
                          </Button>
                        </form>
                      ) : (
                        <form action={adminTemplateStatusAction}>
                          <input type="hidden" name="id" value={summary.id} />
                          <input type="hidden" name="status" value="draft" />
                          <Button type="submit" size="sm" variant="secondary">
                            Restore as draft
                          </Button>
                        </form>
                      )}
                      {summary.status === 'published' ? (
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/templates/${summary.slug}`} target="_blank">
                            <ExternalLink aria-hidden /> Public page
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {detail ? (
                    <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                      {detail.document.artboards.slice(0, 6).map((artboard, index) => (
                        <div key={artboard.id} className="w-[70px] shrink-0">
                          <div className="overflow-hidden rounded border border-[var(--border)]">
                            <ArtboardThumbnail
                              document={detail.document}
                              index={index}
                              assets={assetsFromPreview(detail.preview)}
                              maxWidth={70}
                              maxHeight={152}
                              alt={`${summary.name} ${artboard.name}`}
                            />
                          </div>
                          <p className="mt-1 truncate text-center text-[8px] text-[var(--muted-foreground)]">
                            {artboard.name}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                      <ImageIcon aria-hidden className="size-3" /> Preview unavailable.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </AdminPanel>
      </div>

      <Panel className="mt-5">
        <PanelBody className="flex flex-wrap items-start gap-3 text-[11px] leading-5 text-[var(--muted-foreground)]">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 text-[var(--accent)]" />
          <p className="max-w-4xl">
            Publishing validates the complete design document and requires generated previews. The
            version is immutable: subsequent edits must create a new version. Every state change is
            written to the audit log with the actor, source built-in and version.
          </p>
        </PanelBody>
      </Panel>
    </div>
  );
}
