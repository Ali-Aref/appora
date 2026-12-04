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
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FolderKanban,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CreateProjectDialog } from '@/components/workspace/create-project-dialog';
import { EntityActions } from '@/components/workspace/entity-actions';
import { formatDate, relativeTime } from '@/lib/format';
import { withPageAccess } from '@/lib/server/page-access';
import { requireUser } from '@/lib/server/session';
import { requireAppAccess } from '@/lib/server/services/apps';
import { listProjects } from '@/lib/server/services/projects';

export const metadata: Metadata = { title: 'App details' };

export default async function AppDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appId: string }>;
  searchParams: Promise<{ workspace?: string }>;
}) {
  const user = await requireUser();
  const { appId } = await params;
  const query = await searchParams;
  const app = await withPageAccess(() => requireAppAccess(user.id, appId));
  if (query.workspace && query.workspace !== app.workspaceId) notFound();
  const projects = (await listProjects(user.id, app.workspaceId)).filter(
    (project) => project.appId === app.id,
  );

  return (
    <div>
      <Link
        href={`/dashboard/apps?workspace=${app.workspaceId}`}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft aria-hidden className="size-3" /> All apps
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent" className="capitalize">{app.platform}</Badge>
            <Badge variant="outline">{app.category ?? 'No category'}</Badge>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            {app.name}
          </h1>
          <p className="mt-1.5 text-[12px] text-[var(--muted-foreground)]">
            Created {formatDate(app.createdAt)} · {projects.length} project
            {projects.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CreateProjectDialog
            workspaceId={app.workspaceId}
            apps={[{ id: app.id, name: app.name }]}
            defaultAppId={app.id}
            label="New project"
          />
          <EntityActions kind="app" id={app.id} name={app.name} onDeletedRedirect="/dashboard/apps" />
        </div>
      </div>

      <Panel className="mt-7">
        <PanelHeader>
          <div>
            <PanelTitle>Projects</PanelTitle>
            <PanelDescription>Design sets for this app and their latest revisions.</PanelDescription>
          </div>
          <FolderKanban aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
        </PanelHeader>
        <PanelBody>
          {projects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-5 py-10 text-center">
              <p className="text-[13px] font-medium text-[var(--foreground)]">No projects for this app</p>
              <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-[var(--muted-foreground)]">
                Create a project to get an editable starter layout and a private sample capture.
              </p>
              <div className="mt-4 flex justify-center">
                <CreateProjectDialog
                  workspaceId={app.workspaceId}
                  apps={[{ id: app.id, name: app.name }]}
                  defaultAppId={app.id}
                />
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {projects.map((project) => (
                <div key={project.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="grid size-9 place-items-center rounded-lg bg-[var(--surface-muted)]">
                    <FolderKanban aria-hidden className="size-4 text-[var(--muted-foreground)]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="text-[13px] font-medium text-[var(--foreground)] hover:underline"
                    >
                      {project.name}
                    </Link>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      Revision {project.revision ?? 0} · updated {relativeTime(project.updatedAt)}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/studio/${project.id}`}>
                      <Sparkles aria-hidden /> Studio <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                  <EntityActions kind="project" id={project.id} name={project.name} onDeletedRedirect={`/dashboard/apps/${app.id}`} />
                </div>
              ))}
            </div>
          )}
        </PanelBody>
      </Panel>

      <p className="mt-6 inline-flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
        <CalendarDays aria-hidden className="size-3" /> Last app update {relativeTime(app.updatedAt)}
      </p>
    </div>
  );
}
