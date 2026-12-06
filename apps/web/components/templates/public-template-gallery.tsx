'use client';

import { Badge, Button } from '@appora/ui';
import { ArrowRight, Filter, Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { TEMPLATE_CATEGORIES, TEMPLATE_STYLES } from '@appora/contracts';

type PublicTemplate = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  style: string;
  tags: string[];
  platforms: string[];
  deviceFamilies: string[];
  screenCount: number;
  version: number;
  license: string;
  origin: 'built-in' | 'platform';
  cover: {
    background: string;
    surface: string;
    accent: string;
    accent2: string;
    text: string;
  };
};

const ALL = 'all';

export function PublicTemplateGallery({
  templates,
  signedIn,
  announcement,
}: {
  templates: PublicTemplate[];
  signedIn: boolean;
  announcement?: string | null;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL);
  const [style, setStyle] = useState(ALL);
  const [device, setDevice] = useState(ALL);
  const [visible, setVisible] = useState(24);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return templates.filter((template) => {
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
  }, [templates, query, category, style, device]);

  return (
    <div>
      {announcement ? (
        <div className="mb-6 rounded-lg border border-[var(--border)] bg-[var(--accent-soft)] px-4 py-3 text-[12px] leading-5 text-[var(--accent-soft-foreground)]">
          {announcement}
        </div>
      ) : null}

      <div className="bg-[var(--background)]/92 sticky top-16 z-20 -mx-1 mb-6 rounded-xl border border-[var(--border)] p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--subtle-foreground)]"
            />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVisible(24);
              }}
              placeholder={`Search ${templates.length} template sets, tags or categories`}
              aria-label="Search public templates"
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-[13px] text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            />
          </div>
          <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[var(--subtle-foreground)]">
            <Filter aria-hidden className="size-3" /> Filter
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
          <Badge variant="outline" className="ml-auto">
            {filtered.length} sets
          </Badge>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] px-6 py-20 text-center">
          <p className="text-[14px] font-medium text-[var(--foreground)]">No templates match</p>
          <p className="mt-1 text-[12px] text-[var(--muted-foreground)]">
            Clear the search or choose a different category.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, visible).map((template) => (
            <article
              key={template.id}
              className="group overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
            >
              <Link
                href={`/templates/${template.slug}`}
                className="block outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                aria-label={`Open ${template.name}`}
              >
                <div
                  className="relative flex h-44 items-end justify-center gap-2 overflow-hidden px-5 pb-0 pt-6"
                  style={{
                    background: `linear-gradient(140deg, ${template.cover.background}, ${template.cover.surface})`,
                  }}
                >
                  {[0, 1, 2].map((index) => (
                    <span
                      key={index}
                      className="relative block w-[31%] rounded-t-[10px] border border-white/20 bg-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-sm transition-transform duration-300 group-hover:-translate-y-1"
                      style={{
                        height: `${134 + index * 10}px`,
                        background: `linear-gradient(165deg, ${template.cover.accent}66, ${template.cover.accent2}33)`,
                      }}
                    >
                      <span
                        className="block h-1.5 w-2/3 rounded-full bg-white/60"
                        style={{ margin: '12px 10px 0' }}
                      />
                      <span
                        className="block h-1.5 w-1/2 rounded-full bg-white/35"
                        style={{ margin: '6px 10px' }}
                      />
                      <span
                        className="block rounded-md bg-white/15"
                        style={{ margin: '12px 10px', height: 38 }}
                      />
                    </span>
                  ))}
                  <span className="absolute right-2 top-2">
                    <Badge
                      variant="outline"
                      className="border-white/25 bg-black/25 text-[9px] text-white"
                    >
                      {template.screenCount} screens
                    </Badge>
                  </span>
                  {template.origin === 'platform' ? (
                    <span className="absolute left-2 top-2">
                      <Badge variant="accent" className="text-[9px]">
                        New
                      </Badge>
                    </span>
                  ) : null}
                </div>
              </Link>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-[14px] font-semibold text-[var(--foreground)]">
                      {template.name}
                    </h2>
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[var(--subtle-foreground)]">
                      {template.category} · {template.style} · v{template.version}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[9px]">
                    {template.license}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 min-h-9 text-[11px] leading-[18px] text-[var(--muted-foreground)]">
                  {template.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {template.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] text-[var(--muted-foreground)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex gap-1.5">
                  <Button asChild size="sm" variant="secondary" className="flex-1">
                    <Link href={`/templates/${template.slug}`}>Preview set</Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1">
                    <Link
                      href={
                        signedIn
                          ? `/dashboard/templates?template=${encodeURIComponent(template.id)}`
                          : `/sign-up?callbackUrl=${encodeURIComponent(`/dashboard/templates?template=${template.id}`)}`
                      }
                    >
                      Use set <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {visible < filtered.length ? (
        <div className="mt-8 flex justify-center">
          <Button variant="secondary" onClick={() => setVisible((value) => value + 24)}>
            Show more templates
          </Button>
        </div>
      ) : null}

      <p className="mt-6 flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
        <Sparkles aria-hidden className="size-3 text-[var(--accent)]" />
        Every set is an editable multi-screen document with licensed original-vector frames. Sample
        captures are labelled and replaced during project creation.
      </p>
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
      <span className="sr-only sm:not-sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        aria-label={label}
        className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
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
