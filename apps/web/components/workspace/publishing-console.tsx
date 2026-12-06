'use client';

import {
  Alert,
  Badge,
  Button,
  Field,
  Input,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  cn,
  toast,
} from '@appora/ui';
import {
  CheckCircle2,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Store,
  Unplug,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

type StoreId = 'apple-app-store' | 'google-play';
type ConnectionStatus = 'connected' | 'error' | 'revoked' | 'disconnected';

type MappedApp = {
  appId: string;
  remoteAppId: string;
  remoteAppName: string;
  platform: string;
};

export type PublishingConnection = {
  id: string;
  workspaceId: string;
  storeId: StoreId;
  name: string;
  status: ConnectionStatus;
  authType: string;
  accountLabel: string;
  scopes: string[];
  verifiedAt: string | null;
  lastError: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
  mode: 'mock' | 'live';
  canPublish: boolean;
  availabilityReason: string | null;
  mappedApps: MappedApp[];
};

type RemoteApp = {
  id: string;
  name: string;
  bundleId?: string | null;
  platform?: string;
  primaryLocale?: string | null;
};

type RemoteListing = {
  id: string;
  remoteAppId: string;
  name: string;
  locale?: string | null;
  state?: string | null;
};

type ExportFile = {
  path: string;
  order: number;
  targetId: string;
  deviceClass: string;
  storeId: StoreId;
  locale: string;
  storeLocale: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
};

type ExportJob = {
  id: string;
  status: string;
  releaseId: string;
  releaseName: string;
  releaseVersion: string;
  revision: number;
  completedAt: string | null;
  createdAt: string;
  manifest: { files: ExportFile[] } | null;
};

type PlanOperation = {
  id: string;
  action: 'add' | 'replace' | 'delete' | 'unchanged';
  groupKey: string;
  targetId: string;
  deviceClass: string;
  displayType: string;
  storeLocale: string;
  order: number;
  file?: { path: string; width: number; height: number; format: string; bytes: number };
  reason: string;
};

type PlanGroup = {
  key: string;
  targetId: string;
  deviceClass: string;
  displayType: string;
  storeLocale: string;
  remoteCount: number;
  localCount: number;
  counts: { add: number; replace: number; delete: number; unchanged: number };
};

type ReviewPlan = {
  planHash: string;
  exportJobId: string;
  exportRevision: number;
  exportReleaseVersion: string;
  projectName: string;
  storeId: StoreId;
  localAppName: string;
  remoteAppName: string;
  listingName: string;
  strategy: 'merge' | 'replace';
  targetIds: string[];
  locales: string[];
  groups: PlanGroup[];
  operations: PlanOperation[];
  counts: { add: number; replace: number; delete: number; unchanged: number; total: number };
  warnings: string[];
  blockers: string[];
  reversible: boolean;
};

type PublishJob = {
  id: string;
  projectId: string;
  status: 'queued' | 'processing' | 'completed' | 'partial' | 'failed' | 'cancelled';
  progress: number;
  storeId: StoreId;
  error: string | null;
  createdAt: string;
  plan: {
    storeId: StoreId;
    localAppName: string;
    remoteAppName: string;
    listingName: string;
    strategy: 'merge' | 'replace';
    counts: { add: number; replace: number; delete: number; unchanged: number; total: number };
    reversible: boolean;
    targetIds: string[];
    locales: string[];
  };
  targets: {
    id: string;
    targetId: string;
    deviceClass: string;
    storeLocale: string;
    status: 'pending' | 'uploading' | 'verifying' | 'completed' | 'failed' | 'skipped';
    totalOperations: number;
    completedOperations: number;
    failedOperations: number;
    error: string | null;
  }[];
};

type AppOption = { id: string; name: string; platform: string };
type ProjectOption = {
  id: string;
  name: string;
  appId: string;
  appName: string;
  appPlatform: string;
};

const STORE_LABELS: Record<StoreId, string> = {
  'apple-app-store': 'App Store Connect',
  'google-play': 'Google Play',
};

const selectClass =
  'flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const body = (await response.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null;
  if (!response.ok) {
    throw new Error(body?.error?.message ?? `Request failed (${response.status}).`);
  }
  return body as T;
}

function statusBadge(status: PublishJob['status'] | ConnectionStatus) {
  if (status === 'completed' || status === 'connected') return 'success' as const;
  if (status === 'failed' || status === 'revoked' || status === 'error') return 'danger' as const;
  if (status === 'partial') return 'warning' as const;
  return 'outline' as const;
}

function bytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function PublishingConsole({
  workspaceId,
  initialProjectId,
  connections: initialConnections,
  apps,
  projects,
  initialJobs,
}: {
  workspaceId: string;
  initialProjectId: string | null;
  connections: PublishingConnection[];
  apps: AppOption[];
  projects: ProjectOption[];
  initialJobs: PublishJob[];
}) {
  const [connections, setConnections] = useState(initialConnections);
  const [jobs, setJobs] = useState(initialJobs);
  const [addOpen, setAddOpen] = useState(initialConnections.length === 0);
  const [storeId, setStoreId] = useState<StoreId>('apple-app-store');
  const [connectionName, setConnectionName] = useState('');
  const [issuerId, setIssuerId] = useState('');
  const [keyId, setKeyId] = useState('');
  const [serviceAccountEmail, setServiceAccountEmail] = useState('');
  const [projectId, setProjectId] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [savingConnection, setSavingConnection] = useState(false);
  const [busyConnection, setBusyConnection] = useState<string | null>(null);
  const [remoteApps, setRemoteApps] = useState<Record<string, RemoteApp[]>>({});
  const [remoteNotes, setRemoteNotes] = useState<Record<string, string | null>>({});
  const [mappingOpen, setMappingOpen] = useState<string | null>(null);
  const [mappingAppId, setMappingAppId] = useState('');
  const [mappingRemoteId, setMappingRemoteId] = useState('');
  const [mappingRemoteName, setMappingRemoteName] = useState('');
  const [mappingSaving, setMappingSaving] = useState(false);

  const [projectIdValue, setProjectIdValue] = useState(
    initialProjectId && projects.some((project) => project.id === initialProjectId)
      ? initialProjectId
      : (projects[0]?.id ?? ''),
  );
  const [exports, setExports] = useState<ExportJob[]>([]);
  const [exportsLoading, setExportsLoading] = useState(false);
  const [exportJobId, setExportJobId] = useState('');
  const [connectionId, setConnectionId] = useState('');
  const [listings, setListings] = useState<RemoteListing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [listingId, setListingId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [locales, setLocales] = useState<string[]>([]);
  const [strategy, setStrategy] = useState<'merge' | 'replace'>('merge');
  const [plan, setPlan] = useState<ReviewPlan | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const selectedProject = projects.find((project) => project.id === projectIdValue) ?? null;
  const selectedExport = exports.find((job) => job.id === exportJobId) ?? null;
  const selectedConnection =
    connections.find((connection) => connection.id === connectionId) ?? null;
  const mapping =
    selectedConnection?.mappedApps.find((entry) => entry.appId === selectedProject?.appId) ?? null;
  const mappedConnections = connections.filter(
    (connection) =>
      connection.canPublish &&
      selectedProject &&
      connection.mappedApps.some((entry) => entry.appId === selectedProject.appId),
  );
  const selectedListing = listings.find((listing) => listing.id === listingId) ?? null;

  const storeFiles = useMemo(() => {
    if (!selectedExport?.manifest || !selectedConnection) return [];
    return selectedExport.manifest.files.filter(
      (file) => file.storeId === selectedConnection.storeId,
    );
  }, [selectedExport, selectedConnection]);

  const targetOptions = useMemo(() => {
    const map = new Map<
      string,
      { targetId: string; deviceClass: string; label: string; locales: string[] }
    >();
    for (const file of storeFiles) {
      const entry = map.get(file.targetId) ?? {
        targetId: file.targetId,
        deviceClass: file.deviceClass,
        label: file.targetId.replace(/^[a-z-]+:/, '').replaceAll('-', ' '),
        locales: [],
      };
      if (!entry.locales.includes(file.locale)) entry.locales.push(file.locale);
      map.set(file.targetId, entry);
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [storeFiles]);

  const localeOptions = targetOptions.find((entry) => entry.targetId === targetId)?.locales ?? [];

  const activeJobs = jobs.filter((job) => job.status === 'queued' || job.status === 'processing');

  const loadExports = useCallback(async (projectId: string) => {
    if (!projectId) {
      setExports([]);
      return;
    }
    setExportsLoading(true);
    try {
      const body = await api<{ jobs: ExportJob[] }>(
        `/api/v1/exports?projectId=${encodeURIComponent(projectId)}`,
      );
      setExports(body.jobs.filter((job) => job.status === 'completed' && job.manifest));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load exports.');
    } finally {
      setExportsLoading(false);
    }
  }, []);

  useEffect(() => {
    setExportJobId('');
    setPlan(null);
    void loadExports(projectIdValue);
  }, [projectIdValue, loadExports]);

  useEffect(() => {
    if (!selectedProject) return;
    const mapped = connections.filter(
      (connection) =>
        connection.canPublish &&
        connection.mappedApps.some((entry) => entry.appId === selectedProject.appId),
    );
    if (!mapped.some((connection) => connection.id === connectionId)) {
      setConnectionId(mapped[0]?.id ?? '');
    }
  }, [connections, selectedProject, connectionId]);

  useEffect(() => {
    setListingId('');
    setListings([]);
    setPlan(null);
    if (!selectedConnection || !mapping) return;
    let cancelled = false;
    setListingsLoading(true);
    void api<{ listings: RemoteListing[] }>(
      `/api/v1/store-connections/${encodeURIComponent(
        selectedConnection.id,
      )}/listings?remoteAppId=${encodeURIComponent(mapping.remoteAppId)}`,
    )
      .then((body) => {
        if (cancelled) return;
        setListings(body.listings);
        if (body.listings[0]) {
          setListingId(body.listings[0].id);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : 'Could not load listings.');
        }
      })
      .finally(() => {
        if (!cancelled) setListingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedConnection, mapping]);

  useEffect(() => {
    if (targetOptions.length > 0 && !targetOptions.some((entry) => entry.targetId === targetId)) {
      const next = targetOptions[0]!;
      setTargetId(next.targetId);
      setLocales(next.locales);
    }
    if (targetOptions.length === 0) {
      setTargetId('');
      setLocales([]);
    }
  }, [targetOptions, targetId]);

  useEffect(() => {
    setPlan(null);
    setConfirmed(false);
  }, [exportJobId, connectionId, listingId, targetId, locales, strategy]);

  useEffect(() => {
    if (activeJobs.length === 0) return;
    const timer = setInterval(() => {
      void api<{ jobs: PublishJob[] }>(
        `/api/v1/publish-jobs?workspaceId=${encodeURIComponent(workspaceId)}`,
      )
        .then((body) => setJobs(body.jobs))
        .catch(() => undefined);
    }, 2500);
    return () => clearInterval(timer);
  }, [activeJobs.length]);

  async function saveConnection() {
    setSavingConnection(true);
    try {
      const credentials =
        storeId === 'apple-app-store'
          ? { issuerId, keyId, privateKey }
          : {
              serviceAccountEmail,
              privateKey,
              ...(projectId.trim() ? { projectId: projectId.trim() } : {}),
            };
      const body = await api<{ connection: PublishingConnection }>(
        `/api/v1/store-connections?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: connectionName, storeId, credentials }),
        },
      );
      setConnections((current) => [body.connection, ...current]);
      setConnectionName('');
      setIssuerId('');
      setKeyId('');
      setServiceAccountEmail('');
      setProjectId('');
      setPrivateKey('');
      setAddOpen(false);
      toast.success('Store connection saved. Verify it before publishing.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the connection.');
    } finally {
      setSavingConnection(false);
    }
  }

  async function verifyConnection(id: string) {
    setBusyConnection(id);
    try {
      const body = await api<{ connection: PublishingConnection }>(
        `/api/v1/store-connections/${encodeURIComponent(id)}/verify`,
        { method: 'POST' },
      );
      setConnections((current) =>
        current.map((connection) =>
          connection.id === id ? { ...connection, ...body.connection } : connection,
        ),
      );
      toast.success('Connection verified.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not verify the connection.');
      const refreshed = await api<{ connections: PublishingConnection[] }>(
        `/api/v1/store-connections?workspaceId=${encodeURIComponent(workspaceId)}`,
      ).catch(() => null);
      if (refreshed) setConnections(refreshed.connections);
    } finally {
      setBusyConnection(null);
    }
  }

  async function revokeConnection(id: string) {
    if (!window.confirm('Revoke this connection and delete its encrypted credentials?')) return;
    setBusyConnection(id);
    try {
      const body = await api<{ connection: PublishingConnection }>(
        `/api/v1/store-connections/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      );
      setConnections((current) =>
        current.map((connection) =>
          connection.id === id
            ? { ...connection, ...body.connection, mappedApps: connection.mappedApps }
            : connection,
        ),
      );
      toast.info('Connection revoked.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not revoke the connection.');
    } finally {
      setBusyConnection(null);
    }
  }

  async function loadRemoteApps(connection: PublishingConnection) {
    setBusyConnection(connection.id);
    try {
      const body = await api<{ apps: RemoteApp[]; note: string | null }>(
        `/api/v1/store-connections/${encodeURIComponent(connection.id)}/apps`,
      );
      setRemoteApps((current) => ({ ...current, [connection.id]: body.apps }));
      setRemoteNotes((current) => ({ ...current, [connection.id]: body.note }));
      setMappingOpen(connection.id);
      setMappingAppId(connection.mappedApps[0]?.appId ?? apps[0]?.id ?? '');
      setMappingRemoteId(body.apps[0]?.id ?? '');
      setMappingRemoteName(body.apps[0]?.name ?? '');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load remote apps.');
    } finally {
      setBusyConnection(null);
    }
  }

  async function saveMapping(connection: PublishingConnection) {
    setMappingSaving(true);
    try {
      const body = await api<{ mapping: MappedApp }>(
        `/api/v1/store-connections/${encodeURIComponent(connection.id)}/apps`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appId: mappingAppId,
            remoteAppId: mappingRemoteId.trim(),
            remoteAppName: mappingRemoteName.trim() || mappingRemoteId.trim(),
          }),
        },
      );
      setConnections((current) =>
        current.map((entry) =>
          entry.id === connection.id
            ? {
                ...entry,
                mappedApps: [
                  ...entry.mappedApps.filter((item) => item.appId !== body.mapping.appId),
                  body.mapping,
                ],
              }
            : entry,
        ),
      );
      setMappingOpen(null);
      toast.success('App mapped to the store listing.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not map the app.');
    } finally {
      setMappingSaving(false);
    }
  }

  async function loadReview() {
    if (!selectedProject || !selectedConnection || !selectedExport || !selectedListing) return;
    setPreviewing(true);
    setPlan(null);
    setConfirmed(false);
    try {
      const body = await api<{ plan: ReviewPlan }>('/api/v1/publish-jobs/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exportJobId: selectedExport.id,
          connectionId: selectedConnection.id,
          appId: selectedProject.appId,
          listingId: selectedListing.id,
          listingName: selectedListing.name,
          targetIds: [targetId],
          locales,
          strategy,
        }),
      });
      setPlan(body.plan);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not build the review plan.');
    } finally {
      setPreviewing(false);
    }
  }

  async function confirmPublish() {
    if (!plan || !selectedProject) return;
    setPublishing(true);
    try {
      const body = await api<{ job: PublishJob }>('/api/v1/publish-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exportJobId: plan.exportJobId,
          connectionId,
          appId: selectedProject.appId,
          listingId,
          listingName: selectedListing?.name ?? plan.listingName,
          targetIds: plan.targetIds,
          locales: plan.locales,
          strategy: plan.strategy,
          planHash: plan.planHash,
          idempotencyKey:
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
              ? crypto.randomUUID()
              : `${Date.now()}`,
        }),
      });
      setJobs((current) => [body.job, ...current]);
      setPlan(null);
      setConfirmed(false);
      toast.success('Publish job queued. Remote changes are limited to the reviewed scope.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not start the publish job.');
    } finally {
      setPublishing(false);
    }
  }

  async function retryJob(id: string) {
    try {
      const body = await api<{ job: PublishJob }>(
        `/api/v1/publish-jobs/${encodeURIComponent(id)}/retry`,
        { method: 'POST' },
      );
      setJobs((current) => current.map((job) => (job.id === id ? body.job : job)));
      toast.info('Publish job re-queued after a fresh review.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not retry the job.');
    }
  }

  async function cancelJob(id: string) {
    try {
      const body = await api<{ job: PublishJob }>(
        `/api/v1/publish-jobs/${encodeURIComponent(id)}/cancel`,
        { method: 'POST' },
      );
      setJobs((current) => current.map((job) => (job.id === id ? body.job : job)));
      toast.info('Cancellation requested.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not cancel the job.');
    }
  }

  return (
    <div className="mt-7 space-y-5">
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Store connections</PanelTitle>
            <PanelDescription>
              Credentials are encrypted server-side and never returned to this page.
            </PanelDescription>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setAddOpen((open) => !open)}>
            <KeyRound aria-hidden /> {addOpen ? 'Close' : 'Add connection'}
          </Button>
        </PanelHeader>
        <PanelBody className="space-y-3">
          {addOpen ? (
            <div className="rounded-lg border border-[var(--border)] p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Store" htmlFor="connection-store">
                  <select
                    id="connection-store"
                    className={selectClass}
                    value={storeId}
                    onChange={(event) => setStoreId(event.target.value as StoreId)}
                  >
                    <option value="apple-app-store">App Store Connect</option>
                    <option value="google-play">Google Play</option>
                  </select>
                </Field>
                <Field label="Connection name" htmlFor="connection-name">
                  <Input
                    id="connection-name"
                    value={connectionName}
                    onChange={(event) => setConnectionName(event.target.value)}
                    placeholder="Production"
                  />
                </Field>
              </div>
              {storeId === 'apple-app-store' ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Issuer ID" htmlFor="apple-issuer">
                    <Input
                      id="apple-issuer"
                      value={issuerId}
                      onChange={(event) => setIssuerId(event.target.value)}
                      placeholder="69a6de7…"
                    />
                  </Field>
                  <Field label="Key ID" htmlFor="apple-key">
                    <Input
                      id="apple-key"
                      value={keyId}
                      onChange={(event) => setKeyId(event.target.value)}
                      placeholder="ABC123DEFG"
                    />
                  </Field>
                </div>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Service-account email" htmlFor="google-email">
                    <Input
                      id="google-email"
                      value={serviceAccountEmail}
                      onChange={(event) => setServiceAccountEmail(event.target.value)}
                      placeholder="publisher@project.iam.gserviceaccount.com"
                    />
                  </Field>
                  <Field label="Project ID" htmlFor="google-project" hint="Optional">
                    <Input
                      id="google-project"
                      value={projectId}
                      onChange={(event) => setProjectId(event.target.value)}
                      placeholder="my-play-project"
                    />
                  </Field>
                </div>
              )}
              <div className="mt-3">
                <Field
                  label={
                    storeId === 'apple-app-store'
                      ? 'API private key (.p8)'
                      : 'Service-account private key (JSON private_key)'
                  }
                  htmlFor="connection-key"
                >
                  <textarea
                    id="connection-key"
                    value={privateKey}
                    onChange={(event) => setPrivateKey(event.target.value)}
                    rows={4}
                    spellCheck={false}
                    placeholder="-----BEGIN PRIVATE KEY-----"
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[11px] text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  />
                </Field>
              </div>
              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  loading={savingConnection}
                  onClick={() => void saveConnection()}
                  disabled={!connectionName.trim() || !privateKey.trim()}
                >
                  Save connection
                </Button>
              </div>
            </div>
          ) : null}

          {connections.length === 0 ? (
            <p className="text-[11px] text-[var(--muted-foreground)]">
              No store connections yet. Add one, verify it, then map an app before reviewing a
              publish. Publishing is optional; manual ZIP export still works.
            </p>
          ) : (
            connections.map((connection) => (
              <div
                key={connection.id}
                className="rounded-lg border border-[var(--border)] px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Store aria-hidden className="size-4 text-[var(--accent)]" />
                  <p className="text-[12px] font-medium text-[var(--foreground)]">
                    {connection.name}
                  </p>
                  <Badge variant="outline">{STORE_LABELS[connection.storeId]}</Badge>
                  <Badge variant={statusBadge(connection.status)}>{connection.status}</Badge>
                  <Badge variant="outline">{connection.mode}</Badge>
                  {connection.accountLabel ? (
                    <span className="truncate text-[10px] text-[var(--muted-foreground)]">
                      {connection.accountLabel}
                    </span>
                  ) : null}
                  <div className="ml-auto flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[10px]"
                      loading={busyConnection === connection.id}
                      onClick={() => void verifyConnection(connection.id)}
                      disabled={connection.status === 'revoked'}
                    >
                      <ShieldCheck aria-hidden /> Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[10px]"
                      onClick={() => void loadRemoteApps(connection)}
                      disabled={connection.status === 'revoked'}
                    >
                      <Link2 aria-hidden /> Map app
                    </Button>
                    <Button
                      size="sm"
                      variant="danger-ghost"
                      className="h-7 px-2 text-[10px]"
                      loading={busyConnection === connection.id}
                      onClick={() => void revokeConnection(connection.id)}
                      disabled={connection.status === 'revoked'}
                    >
                      <Unplug aria-hidden /> Revoke
                    </Button>
                  </div>
                </div>
                {connection.lastError ? (
                  <p className="mt-1 text-[10px] text-[var(--danger)]">{connection.lastError}</p>
                ) : null}
                {connection.availabilityReason ? (
                  <p className="mt-1 text-[10px] text-[var(--muted-foreground)]">
                    {connection.availabilityReason}
                  </p>
                ) : null}
                {connection.mappedApps.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {connection.mappedApps.map((entry) => (
                      <Badge key={entry.appId} variant="neutral">
                        {apps.find((app) => app.id === entry.appId)?.name ?? entry.appId} →{' '}
                        {entry.remoteAppName}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[10px] text-[var(--muted-foreground)]">
                    No local app mapped yet.
                  </p>
                )}

                {mappingOpen === connection.id ? (
                  <div className="mt-3 grid gap-2 rounded-md border border-dashed border-[var(--border-strong)] p-2.5 sm:grid-cols-2">
                    <Field label="Local app" htmlFor={`map-app-${connection.id}`}>
                      <select
                        id={`map-app-${connection.id}`}
                        className={selectClass}
                        value={mappingAppId}
                        onChange={(event) => setMappingAppId(event.target.value)}
                      >
                        {apps
                          .filter((app) =>
                            connection.storeId === 'apple-app-store'
                              ? app.platform !== 'android'
                              : app.platform !== 'ios',
                          )
                          .map((app) => (
                            <option key={app.id} value={app.id}>
                              {app.name}
                            </option>
                          ))}
                      </select>
                    </Field>
                    {connection.storeId === 'apple-app-store' &&
                    (remoteApps[connection.id]?.length ?? 0) > 0 ? (
                      <Field label="Remote app" htmlFor={`map-remote-${connection.id}`}>
                        <select
                          id={`map-remote-${connection.id}`}
                          className={selectClass}
                          value={mappingRemoteId}
                          onChange={(event) => {
                            const app = remoteApps[connection.id]?.find(
                              (candidate) => candidate.id === event.target.value,
                            );
                            setMappingRemoteId(event.target.value);
                            setMappingRemoteName(app?.name ?? '');
                          }}
                        >
                          {remoteApps[connection.id]?.map((app) => (
                            <option key={app.id} value={app.id}>
                              {app.name}
                              {app.bundleId ? ` · ${app.bundleId}` : ''}
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : (
                      <>
                        <Field
                          label="Package / remote app ID"
                          htmlFor={`map-remote-id-${connection.id}`}
                        >
                          <Input
                            id={`map-remote-id-${connection.id}`}
                            value={mappingRemoteId}
                            onChange={(event) => setMappingRemoteId(event.target.value)}
                            placeholder="com.example.app"
                          />
                        </Field>
                        <Field label="Remote app name" htmlFor={`map-remote-name-${connection.id}`}>
                          <Input
                            id={`map-remote-name-${connection.id}`}
                            value={mappingRemoteName}
                            onChange={(event) => setMappingRemoteName(event.target.value)}
                            placeholder="App name"
                          />
                        </Field>
                      </>
                    )}
                    {remoteNotes[connection.id] ? (
                      <p className="text-[10px] text-[var(--muted-foreground)] sm:col-span-2">
                        {remoteNotes[connection.id]}
                      </p>
                    ) : null}
                    <div className="flex justify-end gap-2 sm:col-span-2">
                      <Button size="sm" variant="ghost" onClick={() => setMappingOpen(null)}>
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        loading={mappingSaving}
                        onClick={() => void saveMapping(connection)}
                        disabled={!mappingAppId || !mappingRemoteId.trim()}
                      >
                        Save mapping
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Publish review</PanelTitle>
            <PanelDescription>
              Choose a completed export, listing and scope. Nothing is uploaded until you confirm
              the generated plan.
            </PanelDescription>
          </div>
          <Rocket aria-hidden className="size-4 text-[var(--accent)]" />
        </PanelHeader>
        <PanelBody className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Project" htmlFor="publish-project">
              <select
                id="publish-project"
                className={selectClass}
                value={projectIdValue}
                onChange={(event) => setProjectIdValue(event.target.value)}
              >
                {projects.length === 0 ? <option value="">No projects</option> : null}
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name} · {project.appName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Completed export" htmlFor="publish-export">
              <select
                id="publish-export"
                className={selectClass}
                value={exportJobId}
                onChange={(event) => setExportJobId(event.target.value)}
                disabled={exportsLoading}
              >
                <option value="">
                  {exportsLoading
                    ? 'Loading…'
                    : exports.length === 0
                      ? 'No completed exports'
                      : 'Choose an export'}
                </option>
                {exports.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.releaseName} · {job.releaseVersion} · rev {job.revision}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Store connection" htmlFor="publish-connection">
              <select
                id="publish-connection"
                className={selectClass}
                value={connectionId}
                onChange={(event) => setConnectionId(event.target.value)}
                disabled={mappedConnections.length === 0}
              >
                <option value="">
                  {mappedConnections.length === 0 ? 'Map an app first' : 'Choose a connection'}
                </option>
                {mappedConnections.map((connection) => (
                  <option key={connection.id} value={connection.id}>
                    {STORE_LABELS[connection.storeId]} · {connection.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Listing" htmlFor="publish-listing">
              <select
                id="publish-listing"
                className={selectClass}
                value={listingId}
                onChange={(event) => setListingId(event.target.value)}
                disabled={listingsLoading || listings.length === 0}
              >
                <option value="">
                  {listingsLoading
                    ? 'Loading…'
                    : !mapping
                      ? 'Map the app first'
                      : listings.length === 0
                        ? 'No listings found'
                        : 'Choose a listing'}
                </option>
                {listings.map((listing) => (
                  <option key={listing.id} value={listing.id}>
                    {listing.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Strategy" htmlFor="publish-strategy">
              <select
                id="publish-strategy"
                className={selectClass}
                value={strategy}
                onChange={(event) => setStrategy(event.target.value as 'merge' | 'replace')}
              >
                <option value="merge">Merge — add only, keep unrelated remote files</option>
                <option value="replace">Replace — clear the reviewed group first</option>
              </select>
            </Field>
          </div>

          {selectedExport ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Device target" htmlFor="publish-target">
                <select
                  id="publish-target"
                  className={selectClass}
                  value={targetId}
                  onChange={(event) => {
                    const next = targetOptions.find(
                      (option) => option.targetId === event.target.value,
                    );
                    setTargetId(event.target.value);
                    setLocales(next?.locales ?? []);
                  }}
                >
                  {targetOptions.length === 0 ? (
                    <option value="">No exported targets for this store</option>
                  ) : null}
                  {targetOptions.map((option) => (
                    <option key={option.targetId} value={option.targetId}>
                      {option.label} · {option.deviceClass}
                    </option>
                  ))}
                </select>
              </Field>
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[var(--foreground)]">
                  Locales in this export
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {localeOptions.map((locale) => {
                    const active = locales.includes(locale);
                    return (
                      <button
                        key={locale}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setLocales((current) =>
                            active
                              ? current.filter((entry) => entry !== locale)
                              : [...current, locale],
                          )
                        }
                        className={cn(
                          'rounded-full border px-2 py-1 text-[10px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                          active
                            ? 'border-transparent bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                            : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]',
                        )}
                      >
                        {locale}
                      </button>
                    );
                  })}
                  {localeOptions.length === 0 ? (
                    <span className="text-[10px] text-[var(--muted-foreground)]">
                      Choose a target with exported files.
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              loading={previewing}
              onClick={() => void loadReview()}
              disabled={
                !exportJobId || !connectionId || !listingId || !targetId || locales.length === 0
              }
            >
              <RefreshCw aria-hidden /> Load review
            </Button>
          </div>

          {plan ? (
            <div className="space-y-3 rounded-lg border border-[var(--border)] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{STORE_LABELS[plan.storeId]}</Badge>
                <Badge variant="outline">
                  {plan.storeId === 'apple-app-store' ? 'iOS' : 'Android'}
                </Badge>
                <Badge variant="outline">{plan.strategy}</Badge>
                <Badge variant={plan.reversible ? 'success' : 'warning'}>
                  {plan.reversible ? 'Reversible merge' : 'Remote rollback not automatic'}
                </Badge>
                <span className="text-[10px] text-[var(--muted-foreground)]">
                  {plan.localAppName} → {plan.remoteAppName} · {plan.listingName} · revision{' '}
                  {plan.exportRevision}
                </span>
              </div>
              <div className="grid gap-2 text-[11px] sm:grid-cols-4">
                {[
                  ['Add', plan.counts.add, 'success'],
                  ['Replace', plan.counts.replace, 'warning'],
                  ['Delete', plan.counts.delete, 'danger'],
                  ['Unchanged', plan.counts.unchanged, 'outline'],
                ].map(([label, value, variant]) => (
                  <div
                    key={String(label)}
                    className="rounded-md border border-[var(--border)] px-2.5 py-1.5"
                  >
                    <p className="text-[9px] uppercase tracking-wide text-[var(--muted-foreground)]">
                      {label}
                    </p>
                    <p className="text-[14px] font-semibold text-[var(--foreground)]">{value}</p>
                    <Badge
                      variant={variant as 'success' | 'warning' | 'danger' | 'outline'}
                      className="mt-1 text-[8px]"
                    >
                      {label}
                    </Badge>
                  </div>
                ))}
              </div>
              {plan.blockers.length > 0 ? (
                <Alert variant="danger" title="Blocking issues">
                  <ul className="list-disc space-y-1 pl-4">
                    {plan.blockers.map((blocker) => (
                      <li key={blocker}>{blocker}</li>
                    ))}
                  </ul>
                </Alert>
              ) : null}
              {plan.warnings.length > 0 ? (
                <Alert variant="warning" title="Review before confirming">
                  <ul className="list-disc space-y-1 pl-4">
                    {plan.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </Alert>
              ) : null}
              <div className="max-h-72 overflow-y-auto rounded-md border border-[var(--border)]">
                <table className="w-full text-left text-[10px]">
                  <thead className="sticky top-0 bg-[var(--surface-muted)] text-[var(--muted-foreground)]">
                    <tr>
                      <th className="px-2 py-1.5 font-medium">Order</th>
                      <th className="px-2 py-1.5 font-medium">Action</th>
                      <th className="px-2 py-1.5 font-medium">Locale</th>
                      <th className="px-2 py-1.5 font-medium">Target</th>
                      <th className="px-2 py-1.5 font-medium">File</th>
                      <th className="px-2 py-1.5 font-medium">Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.operations.map((operation) => (
                      <tr key={operation.id} className="border-t border-[var(--border)]">
                        <td className="px-2 py-1">{operation.order + 1}</td>
                        <td className="px-2 py-1">
                          <Badge
                            variant={
                              operation.action === 'delete'
                                ? 'danger'
                                : operation.action === 'replace'
                                  ? 'warning'
                                  : operation.action === 'add'
                                    ? 'success'
                                    : 'outline'
                            }
                            className="text-[8px]"
                          >
                            {operation.action}
                          </Badge>
                        </td>
                        <td className="px-2 py-1">{operation.storeLocale}</td>
                        <td className="px-2 py-1">{operation.displayType}</td>
                        <td className="max-w-[220px] truncate px-2 py-1">
                          {operation.file?.path ?? operation.reason}
                        </td>
                        <td className="px-2 py-1">
                          {operation.file
                            ? `${operation.file.width}×${operation.file.height} · ${bytesLabel(operation.file.bytes)}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {plan.blockers.length === 0 ? (
                <div className="space-y-2">
                  <label className="flex items-start gap-2 text-[11px] leading-4 text-[var(--muted-foreground)]">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                    />
                    <span>
                      I reviewed the exact app, listing, device group, locale, order and operations
                      above. I authorize only these external screenshot changes.
                    </span>
                  </label>
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      loading={publishing}
                      disabled={!confirmed}
                      onClick={() => void confirmPublish()}
                    >
                      <Rocket aria-hidden /> Confirm publish
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Publish jobs</PanelTitle>
            <PanelDescription>
              Per-target status, partial failure handling and safe manual retry.
            </PanelDescription>
          </div>
          {activeJobs.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted-foreground)]">
              <Loader2 aria-hidden className="size-3 animate-spin" /> {activeJobs.length} active
            </span>
          ) : null}
        </PanelHeader>
        <PanelBody className="space-y-2">
          {jobs.length === 0 ? (
            <p className="text-[11px] text-[var(--muted-foreground)]">
              No publish jobs yet. Review a plan above to create one.
            </p>
          ) : (
            jobs.map((job) => (
              <div key={job.id} className="rounded-lg border border-[var(--border)] px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusBadge(job.status)}>{job.status}</Badge>
                  <p className="text-[11px] font-medium text-[var(--foreground)]">
                    {job.plan.localAppName} → {job.plan.remoteAppName}
                  </p>
                  <Badge variant="outline">{job.plan.strategy}</Badge>
                  <span className="text-[10px] text-[var(--muted-foreground)]">
                    {job.plan.counts.add} add · {job.plan.counts.replace} replace ·{' '}
                    {job.plan.counts.delete} delete · {job.progress}%
                  </span>
                  <div className="ml-auto flex gap-1">
                    {job.status === 'queued' || job.status === 'processing' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[10px]"
                        onClick={() => void cancelJob(job.id)}
                      >
                        Cancel
                      </Button>
                    ) : null}
                    {job.status === 'failed' ||
                    job.status === 'partial' ||
                    job.status === 'cancelled' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[10px]"
                        onClick={() => void retryJob(job.id)}
                      >
                        <RefreshCw aria-hidden /> Retry
                      </Button>
                    ) : null}
                  </div>
                </div>
                <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
                  {STORE_LABELS[job.storeId]} · {job.plan.listingName} ·{' '}
                  {new Date(job.createdAt).toLocaleString()}
                  {job.plan.reversible ? '' : ' · remote rollback not automatic'}
                </p>
                {job.error ? (
                  <p className="mt-1 text-[10px] leading-4 text-[var(--danger)]">{job.error}</p>
                ) : null}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {job.targets.map((target) => (
                    <span
                      key={target.id}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[9px] text-[var(--muted-foreground)]"
                    >
                      <CheckCircle2
                        aria-hidden
                        className={cn(
                          'size-2.5',
                          target.status === 'completed'
                            ? 'text-[var(--success)]'
                            : target.status === 'failed'
                              ? 'text-[var(--danger)]'
                              : 'text-[var(--subtle-foreground)]',
                        )}
                      />
                      {target.storeLocale} · {target.deviceClass} · {target.status} ·{' '}
                      {target.completedOperations}/{target.totalOperations}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
