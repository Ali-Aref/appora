import type { Metadata } from 'next';
import {
  Badge,
  Button,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
} from '@appora/ui';
import { AppWindow, ArrowRight, FolderKanban, Plus } from 'lucide-react';
import Link from 'next/link';
import { CreateAppDialog } from '@/components/workspace/create-app-dialog';
import { EntityActions } from '@/components/workspace/entity-actions';
import { relativeTime } from '@/lib/format';
import { requireUser } from '@/lib/server/session';
import { listApps } from '@/lib/server/services/apps';
import { listProjects } from '@/lib/server/services/projects';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Apps' };

export default async function AppsPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const [apps, projects] = await Promise.all([
    listApps(user.id, workspace.id),
    listProjects(user.id, workspace.id),
  ]);
  const counts = new Map<string, number>();
  for (const project of projects) counts.set(project.appId, (counts.get(project.appId) ?? 0) + 1);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Workspace</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">Apps</h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Each app groups the projects, releases and captures for one product.
          </p>
        </div>
        <CreateAppDialog workspaceId={workspace.id} />
      </div>

      {apps.length === 0 ? (
        <Panel className="mt-8">
          <PanelBody className="flex flex-col items-center py-14 text-center">
            <span className="grid size-11 place-items-center rounded-xl border border-dashed border-[var(--border-strong)]">
              <AppWindow aria-hidden className="size-5 text-[var(--subtle-foreground)]" />
            </span>
            <p className="mt-3 text-[14px] font-semibold text-[var(--foreground)]">No apps yet</p>
            <p className="mt-1 max-w-sm text-[12px] leading-5 text-[var(--muted-foreground)]">
              Create your first app. Appora creates a private workspace, and projects stay scoped to
              it.
            </p>
            <div className="mt-4">
              <CreateAppDialog workspaceId={workspace.id} label="Create your first app" />
            </div>
          </PanelBody>
        </Panel>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {apps.map((app) => (
            <Panel key={app.id}>
              <PanelHeader>
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]">
                    <AppWindow aria-hidden className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <PanelTitle className="truncate">{app.name}</PanelTitle>
                    <PanelDescription className="capitalize">
                      {app.platform} · {app.category ?? 'No category'}
                    </PanelDescription>
                  </div>
                </div>
                <EntityActions kind="app" id={app.id} name={app.name} onDeletedRedirect="/dashboard/apps" />
              </PanelHeader>
              <PanelBody>
                <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                  <span className="inline-flex items-center gap-1.5">
                    <FolderKanban aria-hidden className="size-3" /> {counts.get(app.id) ?? 0} projects
                  </span>
                  <span>Updated {relativeTime(app.updatedAt)}</span>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button asChild size="sm" variant="secondary" className="flex-1">
                    <Link href={`/dashboard/apps/${app.id}`}>
                      Open <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/dashboard/projects?workspace=${workspace.id}`}>
                      <Plus aria-hidden /> Projects
                    </Link>
                  </Button>
                </div>
              </PanelBody>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
