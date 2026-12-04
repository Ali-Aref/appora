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
import { ArrowRight, FolderKanban, Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { CreateProjectDialog } from '@/components/workspace/create-project-dialog';
import { EntityActions } from '@/components/workspace/entity-actions';
import { relativeTime } from '@/lib/format';
import { requireUser } from '@/lib/server/session';
import { listApps } from '@/lib/server/services/apps';
import { listProjects } from '@/lib/server/services/projects';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Projects' };

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string; q?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const query = params.q?.trim() ?? '';
  const [apps, projects] = await Promise.all([
    listApps(user.id, workspace.id),
    listProjects(user.id, workspace.id, query),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Workspace</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Projects
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Every project is a persisted design document with private captures and revisioned saves.
          </p>
        </div>
        <CreateProjectDialog
          workspaceId={workspace.id}
          apps={apps.map((app) => ({ id: app.id, name: app.name }))}
        />
      </div>

      <Panel className="mt-7">
        <PanelHeader>
          <div>
            <PanelTitle>All projects</PanelTitle>
            <PanelDescription>
              {query ? `${projects.length} matching "${query}"` : `${projects.length} saved projects`}
            </PanelDescription>
          </div>
          <form action="/dashboard/projects" className="relative">
            <input type="hidden" name="workspace" value={workspace.id} />
            <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--subtle-foreground)]" />
            <input
              name="q"
              defaultValue={query}
              placeholder="Search projects"
              aria-label="Search projects"
              className="h-8 w-52 rounded-md border border-[var(--border)] bg-[var(--surface)] pl-8 pr-2 text-xs text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            />
          </form>
        </PanelHeader>
        <PanelBody>
          {projects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-5 py-12 text-center">
              <FolderKanban aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
              <p className="mt-2 text-[13px] font-medium text-[var(--foreground)]">
                {query ? 'No matching projects' : 'No projects yet'}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-[var(--muted-foreground)]">
                {query
                  ? 'Clear the search to see all projects.'
                  : apps.length > 0
                    ? 'Create a project to start from an editable starter layout.'
                    : 'Create an app first, then create a project.'}
              </p>
              {!query && apps.length > 0 ? (
                <div className="mt-4 flex justify-center">
                  <CreateProjectDialog
                    workspaceId={workspace.id}
                    apps={apps.map((app) => ({ id: app.id, name: app.name }))}
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="flex items-center gap-3 rounded-lg border border-[var(--border)] p-3"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--surface-muted)]">
                    <FolderKanban aria-hidden className="size-4 text-[var(--muted-foreground)]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="truncate text-[13px] font-medium text-[var(--foreground)] hover:underline"
                    >
                      {project.name}
                    </Link>
                    <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                      {project.appName} · revision {project.revision ?? 0} · {relativeTime(project.updatedAt)}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/studio/${project.id}`}>
                      <Sparkles aria-hidden /> Studio
                    </Link>
                  </Button>
                  <EntityActions kind="project" id={project.id} name={project.name} />
                  <Button asChild size="icon-sm" variant="ghost" aria-label={`Open ${project.name}`}>
                    <Link href={`/dashboard/projects/${project.id}`}>
                      <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
