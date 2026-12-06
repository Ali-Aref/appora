'use client';

import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  ArrowRight,
  Check,
  Filter,
  Heart,
  Layers,
  MonitorSmartphone,
  Search,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DesignDocument } from '@appora/design-document';
import { TEMPLATE_CATEGORIES, TEMPLATE_STYLES } from '@appora/contracts';
import { ArtboardThumbnail } from '@/components/studio/artboard-thumbnail';

type GalleryTemplate = {
  id: string;
  kind: 'builtin' | 'private' | 'platform';
  name: string;
  description: string;
  category: string;
  style: string;
  tags: string[];
  platforms: string[];
  deviceFamilies: string[];
  version: number;
  status: 'draft' | 'published';
  screenCount: number;
  favorite: boolean;
  cover: {
    background: string;
    surface: string;
    accent: string;
    accent2: string;
    text: string;
  };
};

type TemplateDetail = GalleryTemplate & {
  document: DesignDocument;
  previewAssets: Record<string, string>;
  related: GalleryTemplate[];
};

type AppOption = { id: string; name: string };

const ALL = 'all';

export function TemplateGallery({
  workspaceId,
  templates,
  apps,
  initialTemplateId,
}: {
  workspaceId: string;
  templates: GalleryTemplate[];
  apps: AppOption[];
  initialTemplateId?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL);
  const [style, setStyle] = useState(ALL);
  const [device, setDevice] = useState(ALL);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteState, setFavoriteState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(templates.map((template) => [template.id, template.favorite])),
  );
  const [preview, setPreview] = useState<{
    id: string;
    data: TemplateDetail | null;
    error: string | null;
  } | null>(null);
  const [instantiate, setInstantiate] = useState<GalleryTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  const [instantiateError, setInstantiateError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return templates.filter((template) => {
      if (favoritesOnly && !favoriteState[template.id]) return false;
      if (category !== ALL && template.category !== category) return false;
      if (style !== ALL && template.style !== style) return false;
      if (device !== ALL && !template.deviceFamilies.includes(device)) return false;
      if (needle) {
        const haystack =
          `${template.name} ${template.description} ${template.category} ${template.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [templates, query, category, style, device, favoritesOnly, favoriteState]);

  async function openPreview(template: GalleryTemplate) {
    setPreview({ id: template.id, data: null, error: null });
    try {
      const response = await fetch(
        `/api/v1/templates/${encodeURIComponent(template.id)}?workspaceId=${encodeURIComponent(workspaceId)}`,
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? 'Could not load the template preview.');
      }
      setPreview({ id: template.id, data: payload.template as TemplateDetail, error: null });
    } catch (reason) {
      setPreview({
        id: template.id,
        data: null,
        error: reason instanceof Error ? reason.message : 'Could not load the preview.',
      });
    }
  }

  const openedInitial = useRef(false);
  useEffect(() => {
    if (openedInitial.current || !initialTemplateId) return;
    const template = templates.find((item) => item.id === initialTemplateId);
    if (!template) return;
    openedInitial.current = true;
    void openPreview(template);
    // The initial query string is consumed once; later filtering must not reopen it.
  }, [initialTemplateId, templates]);

  async function toggleFavorite(template: GalleryTemplate) {
    const next = !favoriteState[template.id];
    setFavoriteState((current) => ({ ...current, [template.id]: next }));
    try {
      const response = await fetch(
        `/api/v1/templates/${encodeURIComponent(template.id)}/favorite`,
        { method: next ? 'POST' : 'DELETE' },
      );
      if (!response.ok) throw new Error('Favorite could not be updated.');
    } catch (reason) {
      setFavoriteState((current) => ({ ...current, [template.id]: !next }));
      toast.error('Favorite failed', {
        description: reason instanceof Error ? reason.message : 'Try again.',
      });
    }
  }

  async function toggleStatus(template: GalleryTemplate) {
    const next = template.status === 'published' ? 'draft' : 'published';
    try {
      const response = await fetch(
        `/api/v1/templates/${encodeURIComponent(template.id)}?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: next }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? 'Could not update the template status.');
      }
      toast.success(next === 'published' ? 'Template published' : 'Template moved to draft');
      router.refresh();
    } catch (reason) {
      toast.error('Status update failed', {
        description: reason instanceof Error ? reason.message : 'Try again.',
      });
    }
  }

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!instantiate) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setInstantiateError(null);
    try {
      const response = await fetch(
        `/api/v1/templates/${encodeURIComponent(instantiate.id)}/instantiate?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appId: form.get('appId'),
            name: form.get('name'),
            version: instantiate.version,
          }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? 'Could not create the project.');
      }
      const projectId = payload.project.projectId as string;
      router.push(`/studio/${projectId}`);
    } catch (reason) {
      setInstantiateError(
        reason instanceof Error ? reason.message : 'Could not create the project.',
      );
      setBusy(false);
    }
  }

  const previewAssets = useMemo(() => {
    if (!preview?.data) return [];
    return Object.entries(preview.data.previewAssets).map(([id, url]) => ({
      id,
      originalName: id,
      width: 0,
      height: 0,
      contentUrl: url,
      thumbnailUrl: url,
    }));
  }, [preview?.data]);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Workspace</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Templates
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Start from a reviewed multi-screen set. Every instantiation creates an independent
            project with its own sample captures; the template version never changes.
          </p>
        </div>
        <Badge variant="accent" className="gap-1">
          <Check aria-hidden className="size-3" />{' '}
          {templates.filter((item) => item.status === 'published').length} published
        </Badge>
      </div>

      <Panel className="mt-6">
        <PanelHeader className="flex-wrap gap-3">
          <div>
            <PanelTitle>Browse the gallery</PanelTitle>
            <PanelDescription>
              {filtered.length} of {templates.length} template sets · original vector artwork
            </PanelDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--subtle-foreground)]"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search sets, tags or styles"
                aria-label="Search templates"
                className="h-8 w-56 rounded-md border border-[var(--border)] bg-[var(--surface)] pl-8 pr-2 text-xs text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant={favoritesOnly ? 'primary' : 'secondary'}
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((value) => !value)}
            >
              <Heart aria-hidden className={cn(favoritesOnly && 'fill-current')} /> Favorites
            </Button>
          </div>
        </PanelHeader>
        <PanelBody>
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-2">
            <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[var(--subtle-foreground)]">
              <Filter aria-hidden className="size-3" /> Filters
            </span>
            <FilterSelect
              label="Category"
              value={category}
              onChange={setCategory}
              options={[...TEMPLATE_CATEGORIES]}
            />
            <FilterSelect
              label="Style"
              value={style}
              onChange={setStyle}
              options={[...TEMPLATE_STYLES]}
            />
            <FilterSelect
              label="Device"
              value={device}
              onChange={setDevice}
              options={['phone', 'tablet']}
            />
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-5 py-12 text-center">
              <Layers aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
              <p className="mt-2 text-[13px] font-medium text-[var(--foreground)]">
                No matching templates
              </p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                Clear the search and filters to see the full gallery.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((template) => (
                <article
                  key={template.id}
                  className="group overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div
                    className="relative flex h-36 items-end gap-1.5 overflow-hidden p-3"
                    style={{
                      background: `linear-gradient(135deg, ${template.cover.background}, ${template.cover.surface})`,
                    }}
                  >
                    {[0, 1, 2].map((index) => (
                      <span
                        key={index}
                        className="flex-1 rounded-md border border-white/15 bg-white/10 shadow-[0_6px_20px_rgba(0,0,0,0.25)] backdrop-blur-sm"
                        style={{
                          height: `${96 - index * 8}px`,
                          background: `linear-gradient(160deg, ${template.cover.accent}55, ${template.cover.accent2}33)`,
                        }}
                      >
                        <span
                          className="block h-1.5 w-2/3 rounded-full bg-white/50"
                          style={{ margin: '10px 8px' }}
                        />
                        <span
                          className="block h-1.5 w-1/2 rounded-full bg-white/30"
                          style={{ margin: '6px 8px' }}
                        />
                      </span>
                    ))}
                    <span className="absolute right-2 top-2 flex gap-1">
                      {template.status === 'draft' ? (
                        <Badge variant="warning" className="px-1 py-0 text-[9px]">
                          Draft
                        </Badge>
                      ) : null}
                      <Badge
                        variant="outline"
                        className="bg-black/30 px-1 py-0 text-[9px] text-white"
                      >
                        {template.screenCount} screens
                      </Badge>
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(template)}
                      aria-label={
                        favoriteState[template.id]
                          ? `Remove ${template.name} from favorites`
                          : `Favorite ${template.name}`
                      }
                      className="absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-black/30 text-white outline-none backdrop-blur-sm hover:bg-black/45 focus-visible:ring-[3px] focus-visible:ring-white/50"
                    >
                      <Heart
                        aria-hidden
                        className={cn(
                          'size-3.5',
                          favoriteState[template.id] && 'fill-current text-rose-400',
                        )}
                      />
                    </button>
                  </div>
                  <div className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                          {template.name}
                        </h2>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[var(--subtle-foreground)]">
                          {template.category} · {template.style} · v{template.version}
                        </p>
                      </div>
                      <Badge
                        variant={template.kind === 'builtin' ? 'accent' : 'outline'}
                        className="px-1.5 py-0 text-[9px]"
                      >
                        {template.kind === 'builtin'
                          ? 'Built-in'
                          : template.kind === 'platform'
                            ? 'Platform'
                            : 'Private'}
                      </Badge>
                    </div>
                    <p className="mt-1.5 line-clamp-2 min-h-8 text-[10px] leading-4 text-[var(--muted-foreground)]">
                      {template.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {template.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] text-[var(--muted-foreground)]"
                        >
                          {tag}
                        </span>
                      ))}
                      {template.kind === 'private' ? (
                        <button
                          type="button"
                          onClick={() => void toggleStatus(template)}
                          className="ml-auto rounded-full px-1.5 py-0.5 text-[9px] font-medium text-[var(--accent)] underline-offset-2 hover:underline"
                        >
                          {template.status === 'published' ? 'Move to draft' : 'Publish'}
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-3 flex gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={() => void openPreview(template)}
                      >
                        Preview set
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        className="flex-1"
                        onClick={() => {
                          setInstantiateError(null);
                          setInstantiate(template);
                        }}
                      >
                        Use template <ArrowRight aria-hidden />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </PanelBody>
      </Panel>

      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {preview?.data?.name ??
                templates.find((item) => item.id === preview?.id)?.name ??
                'Template preview'}
            </DialogTitle>
            <DialogDescription>
              Full-set preview. Captures are labelled samples until you replace them with real app
              screenshots.
            </DialogDescription>
          </DialogHeader>
          {preview?.error ? <Alert variant="danger">{preview.error}</Alert> : null}
          {!preview?.data && !preview?.error ? (
            <p className="py-10 text-center text-[12px] text-[var(--muted-foreground)]">
              Rendering full set…
            </p>
          ) : null}
          {preview?.data ? (
            <div className="space-y-3">
              <div className="scrollbar-thin flex gap-3 overflow-x-auto pb-2">
                {preview.data.document.artboards.map((artboard, index) => (
                  <div key={artboard.id} className="w-[130px] shrink-0">
                    <div className="overflow-hidden rounded-md border border-[var(--border)]">
                      <ArtboardThumbnail
                        document={preview.data!.document}
                        index={index}
                        assets={previewAssets}
                        maxWidth={130}
                        maxHeight={282}
                        alt={`${artboard.name} preview`}
                      />
                    </div>
                    <p className="mt-1 truncate text-center text-[9px] text-[var(--muted-foreground)]">
                      {index + 1}. {artboard.name}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
                <span className="flex items-center gap-1">
                  <Smartphone aria-hidden className="size-3" />{' '}
                  {preview.data.deviceFamilies.join(', ')}
                </span>
                <span className="flex items-center gap-1">
                  <MonitorSmartphone aria-hidden className="size-3" />{' '}
                  {preview.data.platforms.join(', ')}
                </span>
                <span className="flex items-center gap-1">
                  <Layers aria-hidden className="size-3" /> {preview.data.screenCount} screens · v
                  {preview.data.version}
                </span>
              </div>
              {preview.data.related.length > 0 ? (
                <div className="rounded-lg border border-[var(--border)] p-3">
                  <p className="text-[11px] font-medium text-[var(--foreground)]">
                    Related templates
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {preview.data.related.map((related) => (
                      <Button
                        key={related.id}
                        size="sm"
                        variant="secondary"
                        onClick={() => void openPreview(related)}
                      >
                        {related.name}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPreview(null)}>
              Close
            </Button>
            {preview?.data ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setInstantiateError(null);
                  setInstantiate(preview.data);
                  setPreview(null);
                }}
              >
                <Sparkles aria-hidden /> Use this set
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={instantiate !== null}
        onOpenChange={(open) => {
          if (!open) setInstantiate(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a project from {instantiate?.name}</DialogTitle>
            <DialogDescription>
              A new independent project is created at version {instantiate?.version}. The template
              version itself stays immutable.
            </DialogDescription>
          </DialogHeader>
          {apps.length === 0 ? (
            <Alert variant="warning" title="Create an app first">
              Projects belong to an app. Create one in Apps, then return here.
            </Alert>
          ) : (
            <form onSubmit={createProject} className="space-y-4">
              {instantiateError ? <Alert variant="danger">{instantiateError}</Alert> : null}
              <Field label="App" htmlFor="template-app">
                <select
                  id="template-app"
                  name="appId"
                  defaultValue={apps[0]?.id}
                  className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Project name" htmlFor="template-project-name">
                <Input
                  id="template-project-name"
                  name="name"
                  defaultValue={instantiate?.name}
                  maxLength={120}
                  required
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setInstantiate(null)}>
                  Cancel
                </Button>
                <Button type="submit" loading={busy}>
                  Create project
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="flex items-center gap-1.5 text-[10px] text-[var(--muted-foreground)]">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-7 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
      >
        <option value={ALL}>All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
