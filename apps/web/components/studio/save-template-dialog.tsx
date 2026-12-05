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
import { BookMarked } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TEMPLATE_CATEGORIES, TEMPLATE_STYLES } from '@appora/contracts';

export function SaveTemplateDialog({
  projectId,
  projectName,
  workspaceId,
}: {
  projectId: string;
  projectName: string;
  workspaceId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const tags = String(form.get('tags') ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    try {
      const response = await fetch(`/api/v1/templates?projectId=${encodeURIComponent(projectId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          description: form.get('description'),
          category: form.get('category'),
          style: form.get('style'),
          tags,
          platforms: ['universal'],
          deviceFamilies: ['phone', 'tablet'],
          status: form.get('status'),
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          payload?.error?.message ?? `Could not save the template (${response.status}).`,
        );
      }
      setOpen(false);
      router.push(`/dashboard/templates?workspace=${workspaceId}&drafts=true`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the template.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <BookMarked aria-hidden /> Save as template
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save as private template</DialogTitle>
          <DialogDescription>
            Snapshot the latest saved revision of {projectName}. Later edits to the project do not
            change this template version, and the template can only be used inside this workspace.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <Field label="Template name" htmlFor="template-name">
            <Input
              id="template-name"
              name="name"
              defaultValue={`${projectName} template`}
              maxLength={120}
              required
              autoFocus
            />
          </Field>
          <Field label="Description" htmlFor="template-description">
            <textarea
              id="template-description"
              name="description"
              rows={3}
              maxLength={2000}
              placeholder="What makes this set reusable?"
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category" htmlFor="template-category">
              <select
                id="template-category"
                name="category"
                defaultValue="productivity"
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {TEMPLATE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Style" htmlFor="template-style">
              <select
                id="template-style"
                name="style"
                defaultValue="minimal"
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {TEMPLATE_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Tags (comma separated)" htmlFor="template-tags">
            <Input id="template-tags" name="tags" placeholder="finance, dark, gradient" />
          </Field>
          <Field label="Status" htmlFor="template-status">
            <select
              id="template-status"
              name="status"
              defaultValue="draft"
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            >
              <option value="draft">Draft — only you and workspace editors can see it</option>
              <option value="published">Published — visible in the workspace gallery</option>
            </select>
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save template
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
