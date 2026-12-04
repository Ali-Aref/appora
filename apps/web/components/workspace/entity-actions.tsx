'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  Input,
  toast,
} from '@appora/ui';
import { Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

type EntityActionsProps =
  | {
      kind: 'app';
      id: string;
      name: string;
      onDeletedRedirect?: string;
    }
  | {
      kind: 'project';
      id: string;
      name: string;
      onDeletedRedirect?: string;
    };

export function EntityActions(props: EntityActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [renameOpen, setRenameOpen] = useState(false);
  const [value, setValue] = useState(props.name);
  const base =
    props.kind === 'project' ? `/api/v1/projects/${props.id}` : `/api/v1/apps/${props.id}`;

  async function request(url: string, init: RequestInit) {
    const response = await fetch(url, init);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.error?.message ?? `Request failed (${response.status}).`);
    }
    return response;
  }

  function rename() {
    startTransition(async () => {
      try {
        await request(base, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: value }),
        });
        toast.success(props.kind === 'project' ? 'Project renamed' : 'App renamed');
        setRenameOpen(false);
        router.refresh();
      } catch (error) {
        toast.error('Rename failed', {
          description: error instanceof Error ? error.message : 'Unknown error.',
        });
      }
    });
  }

  function duplicate() {
    startTransition(async () => {
      try {
        const response = await request(`${base}/duplicate`, { method: 'POST' });
        if (props.kind === 'project') {
          const body = (await response.json()) as { projectId: string };
          toast.success('Project duplicated');
          router.push(`/dashboard/projects/${body.projectId}`);
        } else {
          const body = (await response.json()) as { appId: string };
          toast.success('App duplicated');
          router.push(`/dashboard/apps/${body.appId}`);
        }
      } catch (error) {
        toast.error('Duplicate failed', {
          description: error instanceof Error ? error.message : 'Unknown error.',
        });
      }
    });
  }

  function remove() {
    const noun = props.kind === 'project' ? 'project' : 'app';
    if (
      !window.confirm(
        props.kind === 'project'
          ? `Delete "${props.name}"? Its saved revisions will be removed. Assets stay in the library.`
          : `Delete "${props.name}"? This also deletes its projects and saved revisions.`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      try {
        await request(base, { method: 'DELETE' });
        toast.success(`${noun === 'project' ? 'Project' : 'App'} deleted`);
        router.push(props.onDeletedRedirect ?? '/dashboard');
        router.refresh();
      } catch (error) {
        toast.error('Delete failed', {
          description: error instanceof Error ? error.message : 'Unknown error.',
        });
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${props.name}`} loading={pending}>
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>{props.kind === 'project' ? 'Project' : 'App'}</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
            <Pencil aria-hidden /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={duplicate}>
            <Copy aria-hidden /> Duplicate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={remove} className="text-[var(--danger)] focus:bg-[var(--danger-soft)]">
            <Trash2 aria-hidden /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename {props.kind}</DialogTitle>
            <DialogDescription>Names are visible to everyone in this workspace.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              rename();
            }}
            className="space-y-4"
          >
            <Field label="Name" htmlFor="rename-entity">
              <Input
                id="rename-entity"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                autoFocus
                required
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setRenameOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={pending} disabled={!value.trim()}>
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
