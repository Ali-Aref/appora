import type { Metadata } from 'next';
import { Button } from '@appora/ui';
import { FileText } from 'lucide-react';
import {
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
  fieldClass,
  FormRow,
} from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { listContentBlocks } from '@/lib/server/services/admin';
import { adminContentAction } from '../actions';

export const metadata: Metadata = { title: 'Content management' };

export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const blocks = await listContentBlocks();

  return (
    <div>
      <AdminPageHeader
        title="Public content"
        description="Small, audited content blocks used by the public site. Keys are stable and referenced in code, so renaming a key requires a deploy. No HTML is rendered: body text is displayed as plain text."
        actions={
          <span className="flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
            <FileText aria-hidden className="size-3.5" /> {blocks.length} blocks
          </span>
        }
      />
      <AdminNotice notice={params.notice} error={params.error} />

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {blocks.map((block) => (
          <AdminPanel key={block.key} title={block.title} description={`Key: ${block.key}`}>
            <form action={adminContentAction} className="space-y-3">
              <input type="hidden" name="key" value={block.key} />
              <FormRow label="Title" htmlFor={`title-${block.key}`}>
                <input
                  id={`title-${block.key}`}
                  name="title"
                  className={fieldClass}
                  defaultValue={block.title}
                  required
                />
              </FormRow>
              <FormRow label="Body" htmlFor={`body-${block.key}`}>
                <textarea
                  id={`body-${block.key}`}
                  name="body"
                  rows={4}
                  className={`${fieldClass} h-auto py-2`}
                  defaultValue={block.body}
                />
              </FormRow>
              <Button type="submit" size="sm" variant="secondary">
                Save block
              </Button>
            </form>
          </AdminPanel>
        ))}

        <AdminPanel
          title="New content block"
          description="Use a lowercase key such as templates.announcement. Only plain text is stored."
        >
          <form action={adminContentAction} className="space-y-3">
            <FormRow label="Key" htmlFor="new-content-key">
              <input
                id="new-content-key"
                name="key"
                className={fieldClass}
                placeholder="templates.announcement"
                required
              />
            </FormRow>
            <FormRow label="Title" htmlFor="new-content-title">
              <input
                id="new-content-title"
                name="title"
                className={fieldClass}
                placeholder="Gallery announcement"
                required
              />
            </FormRow>
            <FormRow label="Body" htmlFor="new-content-body">
              <textarea
                id="new-content-body"
                name="body"
                rows={4}
                className={`${fieldClass} h-auto py-2`}
              />
            </FormRow>
            <Button type="submit" size="sm">
              Create block
            </Button>
          </form>
        </AdminPanel>
      </div>
    </div>
  );
}
