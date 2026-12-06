'use client';

import { Button, Skeleton } from '@appora/ui';
import { AlertTriangle, HardDrive } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { StudioProvider } from '@/components/studio/studio-provider';
import { StudioWorkspace } from '@/components/studio/studio-workspace';
import type { StudioAsset } from '@/lib/studio/store';
import { readLocalProject, type LocalAssetRecord, type LocalProjectRecord } from '@/lib/local/db';

export function LocalStudio() {
  const params = useParams<{ localProjectId: string }>();
  const projectId = Array.isArray(params.localProjectId)
    ? params.localProjectId[0]
    : params.localProjectId;
  const [project, setProject] = useState<LocalProjectRecord | null>(null);
  const [assets, setAssets] = useState<LocalAssetRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    void readLocalProject(projectId)
      .then((loaded) => {
        if (cancelled) return;
        if (!loaded) {
          setError('This local project does not exist in this browser profile.');
          return;
        }
        setProject(loaded.project);
        setAssets(loaded.assets);
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : 'Could not read local storage.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const studioAssets = useMemo<StudioAsset[]>(
    () =>
      assets.map((asset) => {
        const url = URL.createObjectURL(asset.blob);
        return {
          id: asset.id,
          originalName: asset.originalName,
          width: asset.width,
          height: asset.height,
          contentUrl: url,
          thumbnailUrl: url,
          kind: 'capture',
        };
      }),
    [assets],
  );

  if (loading) {
    return (
      <div className="mx-auto grid h-dvh w-full max-w-md place-items-center p-6">
        <div className="w-full space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto grid h-dvh w-full max-w-lg place-items-center p-6">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
          <AlertTriangle aria-hidden className="mx-auto size-6 text-[var(--danger)]" />
          <p className="mt-3 text-sm font-medium text-[var(--foreground)]">
            {error ?? 'Local project unavailable'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
            Local projects are tied to this browser profile. Import a portable bundle to restore
            one.
          </p>
          <Button asChild variant="secondary" size="sm" className="mt-4">
            <Link href="/local">
              <HardDrive aria-hidden /> Local projects
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <StudioProvider
      initial={{
        mode: 'local',
        project: { id: project.id, name: project.name, workspaceId: 'local' },
        release: {
          id: `local-${project.id}`,
          name: 'Local-only project',
          version: project.releaseVersion,
        },
        document: project.document,
        revision: project.document.revision,
        assets: studioAssets,
      }}
    >
      <StudioWorkspace />
    </StudioProvider>
  );
}
