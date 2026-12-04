'use client';

import { Badge, cn } from '@appora/ui';
import {
  ensureDocumentFonts,
  loadAssetsFromUrls,
  measureTextSample,
  renderArtboardToCanvas,
  type RenderAssets,
  type TextMetricsSample,
} from '@appora/renderer';
import { getFixture } from '@appora/test-fixtures';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fixtureAssetUrls } from '@/lib/fixtures';

const samples = [
  { label: 'Persian · headline', text: 'درآمد خود را هوشمندانه مدیریت کنید', direction: 'rtl' as const },
  { label: 'Arabic · sentence', text: 'تطبيقك المالي في مكان واحد، بأمان ووضوح.', direction: 'rtl' as const },
  { label: 'Pashto · sentence', text: 'د خپل کار حسابونه په اسانه وساتئ', direction: 'rtl' as const },
  { label: 'Mixed numbers', text: '۲۰۲۶ · ۴۹٬۹۰۰ تومان', direction: 'rtl' as const },
  { label: 'Latin + digits', text: 'Version 2.0 — built for 2026', direction: 'ltr' as const },
  { label: 'Hebrew', text: 'עיצוב חכם לחנויות אפליקציות', direction: 'rtl' as const },
];

export function RtlLab() {
  const fixture = getFixture('rtl');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<TextMetricsSample[]>([]);
  const [fonts, setFonts] = useState<{ family: string; weight: number }[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loadedFonts = await ensureDocumentFonts(fixture.document);
        const assets: RenderAssets = await loadAssetsFromUrls(fixtureAssetUrls('rtl'));
        if (cancelled) return;
        setFonts(loadedFonts);
        setMetrics(
          samples.flatMap((sample) => [
            measureTextSample('Noto Sans Arabic', 600, 44, sample.text, sample.direction),
            measureTextSample('Inter', 600, 44, sample.text, sample.direction),
          ]),
        );
        const canvas = canvasRef.current;
        if (!canvas) return;
        await renderArtboardToCanvas(canvas, fixture.document, 0, { assets, scale: 0.28 });
        if (cancelled) return;
        setStatus('ready');
      } catch (reason) {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : 'RTL lab failed.');
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fixture]);

  const notoMetrics = metrics.filter((metric) => metric.family === 'Noto Sans Arabic');
  const interMetrics = metrics.filter((metric) => metric.family === 'Inter');

  return (
    <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]" data-rtl-lab={status}>
      <div>
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--editor-canvas)] p-4">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Persian, Arabic and Pashto screenshot fixture"
            className="mx-auto block h-auto max-h-[72vh] w-auto max-w-full rounded-sm editor-shadow"
          />
          {status === 'loading' ? (
            <p className="mt-3 text-center text-[11px] text-[var(--muted-foreground)]">
              Loading fonts and rendering…
            </p>
          ) : null}
          {status === 'error' ? (
            <p className="mt-3 text-center text-[11px] text-[var(--danger)]">{error}</p>
          ) : null}
        </div>
        <p className="mt-2 text-[11px] leading-5 text-[var(--muted-foreground)]">
          The canvas is rendered from the same fixture used in golden-image tests. Joined glyphs are
          shaped by Chromium&apos;s HarfBuzz pipeline, not by per-character placement.
        </p>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            <CheckCircle2 aria-hidden className="size-3 text-[var(--success)]" />
            Loaded font faces
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {fonts.length ? (
              fonts.map((font) => (
                <Badge key={`${font.family}-${font.weight}`} variant="success">
                  {font.family} · {font.weight}
                </Badge>
              ))
            ) : (
              <span className="text-[11px] text-[var(--muted-foreground)]">Loading…</span>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="border-b border-[var(--border)] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              Shaping measurements · 44px
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[var(--surface-muted)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                <tr>
                  <th className="px-3 py-2 font-medium">String</th>
                  <th className="px-3 py-2 font-medium">Noto width</th>
                  <th className="px-3 py-2 font-medium">Inter width</th>
                  <th className="px-3 py-2 font-medium">Dir</th>
                </tr>
              </thead>
              <tbody>
                {samples.map((sample, index) => {
                  const noto = notoMetrics[index];
                  const inter = interMetrics[index];
                  return (
                    <tr key={sample.label} className="border-t border-[var(--border)]">
                      <td className="max-w-[260px] px-3 py-2">
                        <span
                          className={cn('block font-[\'Noto_Sans_Arabic\'] text-[13px]', sample.direction === 'rtl' && 'text-right')}
                          dir={sample.direction}
                        >
                          {sample.text}
                        </span>
                        <span className="text-[9px] text-[var(--muted-foreground)]">{sample.label}</span>
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-[var(--muted-foreground)]">
                        {noto ? `${noto.width.toFixed(1)}px` : '—'}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-[var(--muted-foreground)]">
                        {inter ? `${inter.width.toFixed(1)}px` : '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[var(--muted-foreground)]">
                        {sample.direction}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[11px] leading-5 text-[var(--muted-foreground)]">
          <p className="font-medium text-[var(--foreground)]">What this proves</p>
          <p className="mt-1.5">
            Arabic-script text loads the pinned Noto Sans Arabic bytes before drawing, shaping is
            delegated to the browser text stack, and RTL direction is applied to the canvas context.
            The worker loads the identical files and runs the same renderer, so shaping cannot drift
            due to a system font.
          </p>
          <p className="mt-2">
            Limitation: a browser can still render a missing face if the fixture requests an unloaded
            family. Appora refuses to render in that case via the font verification step.
          </p>
        </div>
      </div>
    </div>
  );
}
