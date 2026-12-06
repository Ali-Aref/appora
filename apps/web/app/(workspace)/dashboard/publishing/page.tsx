import type { Metadata } from 'next';
import { Badge, Panel, PanelBody, PanelDescription, PanelHeader, PanelTitle } from '@appora/ui';
import { Store } from 'lucide-react';
import { PublishingConsole } from '@/components/workspace/publishing-console';
import { withPageAccess } from '@/lib/server/page-access';
import { requireUser } from '@/lib/server/session';
import { listApps } from '@/lib/server/services/apps';
import { listProjects } from '@/lib/server/services/projects';
import { listPublishJobs } from '@/lib/server/services/publishing';
import { listStoreConnections } from '@/lib/server/services/store-connections';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Publishing' };

export default async function PublishingPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string; project?: string }>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const workspace = await withPageAccess(() => resolveWorkspace(user.id, query.workspace));
  const [connections, apps, projects, jobs] = await Promise.all([
    listStoreConnections(user.id, workspace.id),
    listApps(user.id, workspace.id),
    listProjects(user.id, workspace.id),
    listPublishJobs(user.id, { workspaceId: workspace.id }),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Optional integration</Badge>
            <Badge variant="outline">{workspace.name}</Badge>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Store publishing
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-5 text-[var(--muted-foreground)]">
            Connect an authorized App Store Connect or Google Play account, review an immutable
            export plan, and confirm a limited screenshot upload. Publishing never submits an app
            for review or releases a version, and manual ZIP export remains available.
          </p>
        </div>
        <Store aria-hidden className="size-5 text-[var(--subtle-foreground)]" />
      </div>

      <PublishingConsole
        workspaceId={workspace.id}
        initialProjectId={query.project ?? null}
        connections={connections.map((connection) => ({
          ...connection,
          verifiedAt: connection.verifiedAt?.toISOString() ?? null,
          revokedAt: connection.revokedAt?.toISOString() ?? null,
          createdAt: connection.createdAt.toISOString(),
          updatedAt: connection.updatedAt.toISOString(),
        }))}
        apps={apps.map((app) => ({ id: app.id, name: app.name, platform: app.platform }))}
        projects={projects.map((project) => ({
          id: project.id,
          name: project.name,
          appId: project.appId,
          appName: project.appName,
          appPlatform: project.appPlatform,
        }))}
        initialJobs={jobs.map((job) => ({
          id: job.id,
          projectId: job.projectId,
          status: job.status,
          progress: job.progress,
          storeId: job.storeId,
          error: job.error,
          createdAt: job.createdAt.toISOString(),
          plan: {
            storeId: job.plan.storeId,
            localAppName: job.plan.localAppName,
            remoteAppName: job.plan.remoteAppName,
            listingName: job.plan.listingName,
            strategy: job.plan.strategy,
            counts: job.plan.counts,
            reversible: job.plan.reversible,
            targetIds: job.plan.targetIds,
            locales: job.plan.locales,
          },
          targets: job.targets.map((target) => ({
            id: target.id,
            targetId: target.targetId,
            deviceClass: target.deviceClass,
            storeLocale: target.storeLocale,
            status: target.status,
            totalOperations: target.totalOperations,
            completedOperations: target.completedOperations,
            failedOperations: target.failedOperations,
            error: target.error,
          })),
        }))}
      />

      <Panel className="mt-5">
        <PanelHeader>
          <div>
            <PanelTitle>Safety boundaries</PanelTitle>
            <PanelDescription>What this integration intentionally does not do.</PanelDescription>
          </div>
        </PanelHeader>
        <PanelBody>
          <ul className="list-disc space-y-1.5 pl-4 text-[11px] leading-5 text-[var(--muted-foreground)]">
            <li>
              Only screenshot/listing-image assets inside the confirmed review plan are changed.
            </li>
            <li>
              App review submission, version release, pricing, privacy and metadata text are never
              changed.
            </li>
            <li>
              Credentials are encrypted server-side, never returned to the browser, and never
              written to project exports.
            </li>
            <li>
              Revoked or disconnected connections cannot start a publish job. Replace mode cannot be
              rolled back automatically.
            </li>
          </ul>
        </PanelBody>
      </Panel>
    </div>
  );
}
