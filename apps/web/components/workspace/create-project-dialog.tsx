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
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import {
  createProjectAction,
  type DashboardActionState,
} from '@/app/(workspace)/dashboard/actions';

export type AppOption = { id: string; name: string };

export function CreateProjectDialog({
  workspaceId,
  apps,
  defaultAppId,
  label = 'New project',
}: {
  workspaceId: string;
  apps: AppOption[];
  defaultAppId?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<DashboardActionState, FormData>(
    createProjectAction,
    null,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm">
          <Plus aria-hidden /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a project</DialogTitle>
          <DialogDescription>
            A project starts with one editable screenshot layout and a private starter capture.
            Replace the capture in the studio.
          </DialogDescription>
        </DialogHeader>
        {apps.length === 0 ? (
          <Alert variant="warning" title="Create an app first">
            Projects belong to an app. <Link href="/dashboard/apps" className="underline">Open apps</Link> to
            create one.
          </Alert>
        ) : (
          <form action={action} className="space-y-4">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            {state?.error ? <Alert variant="danger">{state.error}</Alert> : null}
            <Field label="App" htmlFor="project-app" error={state?.fieldErrors?.appId?.[0]}>
              <select
                id="project-app"
                name="appId"
                defaultValue={defaultAppId ?? apps[0]?.id}
                className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {apps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Project name" htmlFor="project-name" error={state?.fieldErrors?.name?.[0]}>
              <Input
                id="project-name"
                name="name"
                placeholder="Winter launch"
                required
                autoFocus
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                Create project
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
