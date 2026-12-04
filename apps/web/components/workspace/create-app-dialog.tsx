'use client';

import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Field, Input } from '@appora/ui';
import { Plus } from 'lucide-react';
import { useActionState, useState } from 'react';
import {
  createAppAction,
  type DashboardActionState,
} from '@/app/(workspace)/dashboard/actions';

export function CreateAppDialog({
  workspaceId,
  label = 'New app',
}: {
  workspaceId: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<DashboardActionState, FormData>(
    createAppAction,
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
          <DialogTitle>Create an app</DialogTitle>
          <DialogDescription>
            Apps group projects for one product. You can rename or delete them later.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="space-y-4">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          {state?.error ? <Alert variant="danger">{state.error}</Alert> : null}
          <Field label="App name" htmlFor="app-name" error={state?.fieldErrors?.name?.[0]}>
            <Input id="app-name" name="name" placeholder="Atlas" required autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="app-category" hint="Optional">
              <Input id="app-category" name="category" placeholder="Productivity" />
            </Field>
            <Field label="Platform" htmlFor="app-platform">
              <select
                id="app-platform"
                name="platform"
                defaultValue="universal"
                className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                <option value="universal">iOS and Android</option>
                <option value="ios">iOS</option>
                <option value="android">Android</option>
              </select>
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Create app
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
