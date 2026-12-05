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
  toast,
} from '@appora/ui';
import { linearGradient, type BrandTokens } from '@appora/design-document';
import { ImageUp, Save, Trash2, Type, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

export type EditableBrandKit = {
  id: string;
  name: string;
  description: string;
  builtin: boolean;
  tokens: BrandTokens;
  logoAssetId: string | null;
  appIconAssetId: string | null;
  logoUrl: string | null;
  appIconUrl: string | null;
  fonts: {
    id: string;
    family: string;
    weight: number;
    style: 'normal' | 'italic';
    contentUrl: string;
    mimeType: string;
  }[];
};

type TypographyRole = 'display' | 'heading' | 'body' | 'label';

const ROLES: { id: TypographyRole; label: string }[] = [
  { id: 'display', label: 'Display' },
  { id: 'heading', label: 'Heading' },
  { id: 'body', label: 'Body' },
  { id: 'label', label: 'Label' },
];

function fallbackTokens(tokens: BrandTokens): BrandTokens {
  return {
    colors: { ...tokens.colors },
    typography: {
      display: tokens.typography.display ?? {
        family: 'Inter',
        weight: 700,
        size: 112,
        lineHeight: 1.04,
      },
      heading: tokens.typography.heading ?? {
        family: 'Inter',
        weight: 700,
        size: 78,
        lineHeight: 1.08,
      },
      body: tokens.typography.body ?? { family: 'Inter', weight: 400, size: 40, lineHeight: 1.35 },
      label: tokens.typography.label ?? { family: 'Inter', weight: 600, size: 26, lineHeight: 1.2 },
      ...tokens.typography,
    },
    radius: { card: 32, pill: 999, ...tokens.radius },
    gradients: { ...tokens.gradients },
    styles: { ...tokens.styles },
  };
}

function backgroundStops(tokens: BrandTokens): [string, string, string] {
  const gradient = tokens.gradients.background;
  if (gradient?.type === 'linear-gradient') {
    const stops = [...gradient.stops].sort((a, b) => a.offset - b.offset);
    return [
      stops[0]?.color ?? '#0B1020',
      stops[1]?.color ?? stops[0]?.color ?? '#111827',
      stops[2]?.color ?? stops[1]?.color ?? '#312E81',
    ];
  }
  const color = tokens.colors.background ?? '#0B1020';
  return [color, color, color];
}

export function BrandKitEditor({
  workspaceId,
  kit,
}: {
  workspaceId: string;
  kit: EditableBrandKit;
}) {
  const router = useRouter();
  const [tokens, setTokens] = useState<BrandTokens>(() => fallbackTokens(kit.tokens));
  const [name, setName] = useState(kit.name);
  const [description, setDescription] = useState(kit.description);
  const [logoAssetId, setLogoAssetId] = useState(kit.logoAssetId);
  const [appIconAssetId, setAppIconAssetId] = useState(kit.appIconAssetId);
  const [logoUrl, setLogoUrl] = useState(kit.logoUrl);
  const [appIconUrl, setAppIconUrl] = useState(kit.appIconUrl);
  const [fonts, setFonts] = useState(kit.fonts);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const readOnly = kit.builtin;
  const stops = useMemo(() => backgroundStops(tokens), [tokens]);

  function patchColor(key: string, value: string) {
    setTokens((current) => ({
      ...current,
      colors: { ...current.colors, [key]: value },
    }));
  }

  function patchTypography(
    role: TypographyRole,
    patch: Partial<{ family: string; weight: number; size: number; lineHeight: number }>,
  ) {
    setTokens((current) => ({
      ...current,
      typography: {
        ...current.typography,
        [role]: { ...current.typography[role]!, ...patch },
      },
    }));
  }

  function patchBackground(index: number, color: string) {
    const next: [string, string, string] = [...stops] as [string, string, string];
    next[index] = color;
    setTokens((current) => ({
      ...current,
      colors: { ...current.colors, background: next[0] },
      gradients: {
        ...current.gradients,
        background: linearGradient(
          [0, 0],
          [0.9, 1],
          [
            { offset: 0, color: next[0] },
            { offset: 0.55, color: next[1] },
            { offset: 1, color: next[2] },
          ],
        ),
      },
      styles: {
        ...current.styles,
        default: {
          ...(current.styles.default ?? {}),
          background: next[0],
          surface: current.colors.surface,
          text: current.colors.text,
          accent: current.colors.accent,
        },
      },
    }));
  }

  async function uploadImage(kind: 'logo' | 'appIcon', file: File) {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set('workspaceId', workspaceId);
      body.set('file', file);
      const response = await fetch('/api/v1/assets', { method: 'POST', body });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? 'Upload failed.');
      const asset = payload.asset as { id: string; contentUrl: string };
      if (kind === 'logo') {
        setLogoAssetId(asset.id);
        setLogoUrl(asset.contentUrl);
      } else {
        setAppIconAssetId(asset.id);
        setAppIconUrl(asset.contentUrl);
      }
      toast.success(kind === 'logo' ? 'Logo uploaded' : 'App icon uploaded');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  async function save(overrides?: { fontIds?: string[] }) {
    if (readOnly) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/brand-kits/${encodeURIComponent(kit.id)}?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            description,
            tokens,
            logoAssetId,
            appIconAssetId,
            fontIds: overrides?.fontIds ?? fonts.map((font) => font.id),
          }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? 'Could not save the brand kit.');
      }
      toast.success('Brand kit saved', { description: 'Apply it from the studio Brand tab.' });
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the brand kit.');
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/brand-kits?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `${kit.name} copy`.slice(0, 80),
            description: kit.description,
            tokens: kit.tokens,
            logoAssetId: null,
            appIconAssetId: null,
            fontIds: [],
          }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not duplicate the kit.');
      router.push(
        `/dashboard/brand-kits/${payload.brandKit.id}?workspace=${encodeURIComponent(workspaceId)}`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not duplicate the kit.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (
      !window.confirm(`Delete ${kit.name}? Projects that already applied it keep their tokens.`)
    ) {
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        `/api/v1/brand-kits/${encodeURIComponent(kit.id)}?workspaceId=${encodeURIComponent(workspaceId)}`,
        { method: 'DELETE' },
      );
      if (!response.ok) throw new Error('Could not delete the brand kit.');
      router.push(`/dashboard/brand-kits?workspace=${encodeURIComponent(workspaceId)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete the brand kit.');
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="space-y-5">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>{readOnly ? 'Built-in brand kit' : 'Brand kit details'}</PanelTitle>
              <PanelDescription>
                {readOnly
                  ? 'Built-in kits are read-only. Duplicate one to edit its tokens.'
                  : 'Named tokens apply to bound colour, typography and radius properties.'}
              </PanelDescription>
            </div>
            {readOnly ? (
              <Badge variant="outline">Read-only</Badge>
            ) : (
              <Badge variant="accent">Custom</Badge>
            )}
          </PanelHeader>
          <PanelBody className="space-y-3">
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <Field label="Name" htmlFor="kit-name">
              <Input
                id="kit-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={readOnly}
                maxLength={80}
              />
            </Field>
            <Field label="Description" htmlFor="kit-description">
              <textarea
                id="kit-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={2}
                disabled={readOnly}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] disabled:opacity-60"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              {readOnly ? (
                <Button size="sm" variant="primary" onClick={() => void duplicate()} loading={busy}>
                  Duplicate to workspace
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="primary" onClick={() => void save()} loading={busy}>
                    <Save aria-hidden /> Save brand kit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void remove()}>
                    <Trash2 aria-hidden /> Delete
                  </Button>
                </>
              )}
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Named colours</PanelTitle>
              <PanelDescription>
                Bind layers to these keys in the studio inspector.
              </PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {(['background', 'surface', 'text', 'muted', 'accent', 'accent2'] as const).map(
                (key) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]"
                  >
                    <input
                      type="color"
                      aria-label={`${key} colour`}
                      value={tokens.colors[key] ?? '#000000'}
                      onChange={(event) => patchColor(key, event.target.value)}
                      disabled={readOnly}
                      className="size-7 rounded border border-[var(--border)] bg-transparent"
                    />
                    <span className="w-16 font-medium capitalize text-[var(--foreground)]">
                      {key}
                    </span>
                    <input
                      value={tokens.colors[key] ?? ''}
                      onChange={(event) => patchColor(key, event.target.value)}
                      disabled={readOnly}
                      className="h-7 min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] outline-none focus-visible:border-[var(--accent)]"
                    />
                  </label>
                ),
              )}
            </div>
            <div>
              <p className="mb-1 text-[11px] font-medium text-[var(--foreground)]">
                Background gradient stops
              </p>
              <div className="flex gap-2">
                {stops.map((color, index) => (
                  <div key={index} className="flex flex-1 items-center gap-1.5">
                    <input
                      type="color"
                      aria-label={`Background gradient stop ${index + 1}`}
                      value={color}
                      onChange={(event) => patchBackground(index, event.target.value)}
                      disabled={readOnly}
                      className="size-7 rounded border border-[var(--border)] bg-transparent"
                    />
                    <input
                      value={color}
                      onChange={(event) => patchBackground(index, event.target.value)}
                      disabled={readOnly}
                      className="h-7 min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] outline-none focus-visible:border-[var(--accent)]"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              {(['card', 'pill'] as const).map((key) => (
                <label
                  key={key}
                  className="flex flex-1 items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]"
                >
                  <span className="w-16 font-medium capitalize">{key} radius</span>
                  <input
                    type="number"
                    min={0}
                    value={tokens.radius[key] ?? 0}
                    onChange={(event) =>
                      setTokens((current) => ({
                        ...current,
                        radius: { ...current.radius, [key]: Number(event.target.value) },
                      }))
                    }
                    disabled={readOnly}
                    className="h-7 w-20 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] outline-none focus-visible:border-[var(--accent)]"
                  />
                </label>
              ))}
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Typography tokens</PanelTitle>
              <PanelDescription>Family, weight and size for bound text layers.</PanelDescription>
            </div>
            <Type aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
          </PanelHeader>
          <PanelBody className="space-y-2">
            {ROLES.map((role) => {
              const value = tokens.typography[role.id]!;
              return (
                <div
                  key={role.id}
                  className="grid grid-cols-[70px_1fr_58px_58px] items-center gap-1.5"
                >
                  <span className="text-[10px] font-medium text-[var(--foreground)]">
                    {role.label}
                  </span>
                  <input
                    aria-label={`${role.label} font family`}
                    value={value.family}
                    onChange={(event) => patchTypography(role.id, { family: event.target.value })}
                    disabled={readOnly}
                    className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none focus-visible:border-[var(--accent)]"
                  />
                  <input
                    type="number"
                    aria-label={`${role.label} font weight`}
                    value={value.weight}
                    min={100}
                    max={900}
                    step={100}
                    onChange={(event) =>
                      patchTypography(role.id, { weight: Number(event.target.value) })
                    }
                    disabled={readOnly}
                    className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] outline-none focus-visible:border-[var(--accent)]"
                  />
                  <input
                    type="number"
                    aria-label={`${role.label} font size`}
                    value={value.size}
                    min={8}
                    onChange={(event) =>
                      patchTypography(role.id, { size: Number(event.target.value) })
                    }
                    disabled={readOnly}
                    className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] outline-none focus-visible:border-[var(--accent)]"
                  />
                </div>
              );
            })}
          </PanelBody>
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Logo &amp; app icon</PanelTitle>
              <PanelDescription>
                Private workspace assets, rasterized safely on upload.
              </PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody className="grid grid-cols-2 gap-3">
            {[
              { kind: 'logo' as const, label: 'Logo', url: logoUrl, id: logoAssetId },
              { kind: 'appIcon' as const, label: 'App icon', url: appIconUrl, id: appIconAssetId },
            ].map((item) => (
              <div key={item.kind} className="rounded-lg border border-[var(--border)] p-2">
                <div className="grid aspect-square place-items-center overflow-hidden rounded-md bg-[var(--surface-muted)]">
                  {item.url ? (
                    <img
                      src={item.url}
                      alt={`${item.label} preview`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageUp aria-hidden className="size-5 text-[var(--subtle-foreground)]" />
                  )}
                </div>
                <p className="mt-1.5 text-[10px] font-medium text-[var(--foreground)]">
                  {item.label}
                </p>
                <label className="mt-1 block cursor-pointer rounded border border-[var(--border)] px-2 py-1 text-center text-[10px] text-[var(--muted-foreground)] hover:border-[var(--border-strong)]">
                  Choose image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml"
                    className="sr-only"
                    disabled={readOnly || busy}
                    aria-label={`Upload ${item.label}`}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadImage(item.kind, file);
                      event.target.value = '';
                    }}
                  />
                </label>
                <p className="mt-1 truncate text-[9px] text-[var(--subtle-foreground)]">
                  {item.id ?? 'Not set'}
                </p>
              </div>
            ))}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Uploaded fonts</PanelTitle>
              <PanelDescription>
                WOFF2/WOFF/TTF/OTF · licence acknowledgement is required.
              </PanelDescription>
            </div>
            <Upload aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
          </PanelHeader>
          <PanelBody className="space-y-3">
            {fonts.length > 0 ? (
              <ul className="space-y-1.5">
                {fonts.map((font) => (
                  <li
                    key={font.id}
                    className="flex items-center gap-2 rounded-md border border-[var(--border)] px-2 py-1.5"
                  >
                    <Type aria-hidden className="size-3.5 text-[var(--accent)]" />
                    <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--foreground)]">
                      {font.family}{' '}
                      <span className="text-[var(--muted-foreground)]">
                        · {font.weight} · {font.style}
                      </span>
                    </span>
                    {!readOnly ? (
                      <button
                        type="button"
                        className="text-[var(--danger)]"
                        aria-label={`Remove ${font.family}`}
                        onClick={() => {
                          const next = fonts.filter((item) => item.id !== font.id);
                          setFonts(next);
                          void save({ fontIds: next.map((item) => item.id) });
                        }}
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-[var(--muted-foreground)]">
                No custom fonts attached.
              </p>
            )}
            {!readOnly ? (
              <form
                className="space-y-2 rounded-lg border border-[var(--border)] p-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  setBusy(true);
                  setError(null);
                  try {
                    const response = await fetch(
                      `/api/v1/fonts?workspaceId=${encodeURIComponent(workspaceId)}`,
                      { method: 'POST', body: form },
                    );
                    const payload = await response.json().catch(() => null);
                    if (!response.ok) {
                      throw new Error(payload?.error?.message ?? 'Font upload failed.');
                    }
                    const font = payload.font as EditableBrandKit['fonts'][number];
                    const next = [...fonts, font];
                    setFonts(next);
                    await save({ fontIds: next.map((item) => item.id) });
                    (event.target as HTMLFormElement).reset();
                  } catch (reason) {
                    setError(reason instanceof Error ? reason.message : 'Font upload failed.');
                    setBusy(false);
                  }
                }}
              >
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input
                  type="file"
                  name="file"
                  accept=".woff2,.woff,.ttf,.otf"
                  required
                  aria-label="Font file"
                  className="block w-full text-[10px] text-[var(--muted-foreground)] file:mr-2 file:rounded file:border-0 file:bg-[var(--surface-muted)] file:px-2 file:py-1 file:text-[10px] file:text-[var(--foreground)]"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    name="family"
                    placeholder="Family name"
                    required
                    className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none focus-visible:border-[var(--accent)]"
                  />
                  <input
                    name="weight"
                    type="number"
                    defaultValue={400}
                    min={100}
                    max={900}
                    step={100}
                    aria-label="Font weight"
                    className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none focus-visible:border-[var(--accent)]"
                  />
                </div>
                <select
                  name="style"
                  defaultValue="normal"
                  className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none"
                >
                  <option value="normal">Normal</option>
                  <option value="italic">Italic</option>
                </select>
                <input
                  name="license"
                  placeholder="Licence (e.g. SIL OFL 1.1)"
                  required
                  className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] outline-none focus-visible:border-[var(--accent)]"
                />
                <label className="flex items-start gap-1.5 text-[9px] leading-4 text-[var(--muted-foreground)]">
                  <input
                    type="checkbox"
                    name="licenseAcknowledged"
                    value="true"
                    required
                    className="mt-0.5"
                  />
                  I confirm I have the right to use and display this font in this workspace.
                </label>
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  loading={busy}
                  className="w-full"
                >
                  Upload font
                </Button>
              </form>
            ) : null}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
