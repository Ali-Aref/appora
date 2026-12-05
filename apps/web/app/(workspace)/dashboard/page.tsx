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
  AppWindow,
  ArrowRight,
  Boxes,
  FolderKanban,
  Image as ImageIcon,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { CreateAppDialog } from '@/components/workspace/create-app-dialog';
import { CreateProjectDialog } from '@/components/workspace/create-project-dialog';
import { EntityActions } from '@/components/workspace/entity-actions';
import { relativeTime } from '@/lib/format';
import { requireUser } from '@/lib/server/session';
import { listApps } from '@/lib/server/services/apps';
import { listProjects } from '@/lib/server/services/projects';
import { listWorkspaceAssets } from '@/lib/server/services/assets';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = {
  title: 'Workspace overview',
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string; q?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const query = params.q?.trim() ?? '';
  const [apps, projects, assets] = await Promise.all([
    listApps(user.id, workspace.id),
    listProjects(user.id, workspace.id, query),
    listWorkspaceAssets(user.id, workspace.id),
  ]);
  const recent = projects.slice(0, 4);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Sprint 06</Badge>
            <span className="text-[11px] text-[var(--muted-foreground)]">
              Signed in as {user.email}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            {workspace.name}
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Real apps, projects, captures and autosaved revisions. Start from a reviewed template,
            apply your brand, replace the sample captures, then export a store-sized PNG.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {apps.length > 0 ? (
            <CreateProjectDialog
              workspaceId={workspace.id}
              apps={apps.map((app) => ({ id: app.id, name: app.name }))}
            />
          ) : null}
          <CreateAppDialog workspaceId={workspace.id} />
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Apps', value: apps.length, icon: AppWindow, href: '/dashboard/apps' },
          {
            label: 'Projects',
            value: projects.length,
            icon: FolderKanban,
            href: '/dashboard/projects',
          },
          { label: 'Captures', value: assets.length, icon: ImageIcon, href: '/dashboard/assets' },
        ].map((stat) => (
          <Link key={stat.label} href={stat.href} className="group">
            <Panel className="transition-colors group-hover:border-[var(--border-strong)]">
              <PanelBody className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]">
                  <stat.icon aria-hidden className="size-4" />
                </span>
                <div>
                  <p className="text-[22px] font-semibold leading-6 tracking-tight text-[var(--foreground)]">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-[var(--muted-foreground)]">{stat.label}</p>
                </div>
                <ArrowRight
                  aria-hidden
                  className="ml-auto size-3.5 text-[var(--subtle-foreground)] transition-transform group-hover:translate-x-0.5"
                />
              </PanelBody>
            </Panel>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Recent projects</PanelTitle>
              <PanelDescription>
                {projects.length > 0
                  ? 'Open a project to edit and export its latest revision.'
                  : 'Create an app, then a project with a starter layout.'}
              </PanelDescription>
            </div>
            <form className="relative" action="/dashboard">
              <input type="hidden" name="workspace" value={workspace.id} />
              <Search
                aria-hidden
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--subtle-foreground)]"
              />
              <input
                name="q"
                defaultValue={query}
                placeholder="Search projects"
                aria-label="Search projects"
                className="h-8 w-48 rounded-md border border-[var(--border)] bg-[var(--surface)] pl-8 pr-2 text-xs text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              />
            </form>
          </PanelHeader>
          <PanelBody>
            {recent.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-5 py-10 text-center">
                <Boxes aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
                <p className="mt-2 text-[13px] font-medium text-[var(--foreground)]">
                  {query ? 'No matching projects' : 'No projects yet'}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-[var(--muted-foreground)]">
                  {query
                    ? 'Try a different search term or clear the search.'
                    : 'A project contains an editable screenshot set, revisions and exported files.'}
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
              <div className="divide-y divide-[var(--border)]">
                {recent.map((project) => (
                  <div
                    key={project.id}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]">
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
                        {project.appName} · revision {project.revision ?? 0} · updated{' '}
                        {relativeTime(project.updatedAt)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/studio/${project.id}`}>
                        <Sparkles aria-hidden /> Open studio
                      </Link>
                    </Button>
                    <EntityActions kind="project" id={project.id} name={project.name} />
                  </div>
                ))}
              </div>
            )}
            {projects.length > recent.length ? (
              <Button asChild variant="ghost" size="sm" className="mt-3">
                <Link href={`/dashboard/projects?workspace=${workspace.id}`}>
                  View all {projects.length} projects <ArrowRight aria-hidden />
                </Link>
              </Button>
            ) : null}
          </PanelBody>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Quick start</PanelTitle>
                <PanelDescription>From account to exported screenshot.</PanelDescription>
              </div>
              <Badge variant="outline">S02</Badge>
            </PanelHeader>
            <PanelBody>
              <ol className="space-y-3">
                {[
                  {
                    label: 'Create an app',
                    done: apps.length > 0,
                    body: 'Group projects for one product.',
                  },
                  {
                    label: 'Create a project',
                    done: projects.length > 0,
                    body: 'Starts with a real editable layout.',
                  },
                  {
                    label: 'Upload a capture',
                    done: assets.some((asset) => asset.kind === 'capture'),
                    body: 'PNG or JPEG, validated and private.',
                  },
                  {
                    label: 'Export a PNG',
                    done: false,
                    body: 'Exact 1290 × 2796 export from the studio.',
                  },
                ].map((step, index) => (
                  <li key={step.label} className="flex items-start gap-2.5">
                    <span
                      className={
                        step.done
                          ? 'grid size-5 shrink-0 place-items-center rounded-full bg-[var(--success-soft)] text-[10px] font-semibold text-[var(--success)]'
                          : 'grid size-5 shrink-0 place-items-center rounded-full border border-[var(--border)] text-[10px] font-semibold text-[var(--muted-foreground)]'
                      }
                    >
                      {step.done ? '✓' : index + 1}
                    </span>
                    <div>
                      <p className="text-[12px] font-medium text-[var(--foreground)]">
                        {step.label}
                      </p>
                      <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
                  <Upload aria-hidden className="size-3 text-[var(--accent)]" /> Starter capture
                  included
                </p>
                <p className="mt-1 text-[10px] leading-4 text-[var(--muted-foreground)]">
                  Every new project gets a clearly labelled sample capture so the layout renders
                  before your first upload. Replace it in the studio.
                </p>
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Apps</PanelTitle>
                <PanelDescription>{apps.length} in this workspace.</PanelDescription>
              </div>
            </PanelHeader>
            <PanelBody className="space-y-1.5">
              {apps.length === 0 ? (
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  No apps yet. Create one to start a project.
                </p>
              ) : (
                apps.slice(0, 5).map((app) => (
                  <Link
                    key={app.id}
                    href={`/dashboard/apps/${app.id}`}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 text-[12px] hover:bg-[var(--surface-muted)]"
                  >
                    <span className="truncate font-medium text-[var(--foreground)]">
                      {app.name}
                    </span>
                    <span className="text-[10px] capitalize text-[var(--muted-foreground)]">
                      {app.platform}
                    </span>
                  </Link>
                ))
              )}
            </PanelBody>
          </Panel>
        </div>
      </div>
    </div>
  );
}
