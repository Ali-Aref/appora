'use client';

import type { Artboard } from '@appora/design-document';

export const RULER_SIZE = 22;

function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(raw, 0.0001)));
  const normalised = raw / magnitude;
  const multiplier = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
  return multiplier * magnitude;
}

function ticksFor(
  origin: number,
  scale: number,
  size: number,
): { position: number; value: number }[] {
  const step = niceStep(74 / scale);
  const startValue = Math.floor((0 - origin) / scale / step) * step;
  const endValue = (size - origin) / scale;
  const ticks: { position: number; value: number }[] = [];
  for (let value = startValue; value <= endValue + step; value += step) {
    const position = origin + value * scale;
    if (position < -1 || position > size + 1) continue;
    ticks.push({ position, value: Math.round(value) });
  }
  return ticks;
}

export function StudioRulers({
  artboard,
  scale,
  camera,
  size,
  onAddGuide,
}: {
  artboard: Artboard | undefined;
  scale: number;
  camera: { x: number; y: number };
  size: { width: number; height: number };
  onAddGuide: (axis: 'x' | 'y', position: number) => void;
}) {
  if (!artboard) return null;
  const xTicks = ticksFor(camera.x - RULER_SIZE, scale, size.width);
  const yTicks = ticksFor(camera.y - RULER_SIZE, scale, size.height);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none" aria-hidden="true">
      <div
        className="pointer-events-auto absolute left-0 top-0 border-b border-r border-[var(--border)] bg-[var(--surface-muted)]"
        style={{ width: RULER_SIZE, height: RULER_SIZE }}
      />
      <div
        role="presentation"
        className="pointer-events-auto absolute top-0 cursor-col-resize border-b border-[var(--border)] bg-[var(--surface-muted)]"
        style={{ left: RULER_SIZE, right: 0, height: RULER_SIZE }}
        onPointerDown={(event) => {
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          const logical = (event.clientX - rect.left - camera.x + RULER_SIZE) / scale;
          onAddGuide('x', Math.max(0, Math.min(artboard.width, logical)));
        }}
        title="Click to add a vertical guide"
      >
        {xTicks.map((tick) => (
          <span key={tick.value}>
            <span
              className="absolute bottom-0 w-px bg-[var(--border-strong)]"
              style={{ left: tick.position, height: 6 }}
            />
            <span
              className="absolute top-0.5 font-mono text-[8px] text-[var(--subtle-foreground)]"
              style={{ left: tick.position + 2 }}
            >
              {tick.value}
            </span>
          </span>
        ))}
      </div>
      <div
        role="presentation"
        className="pointer-events-auto absolute left-0 cursor-row-resize border-r border-[var(--border)] bg-[var(--surface-muted)]"
        style={{ top: RULER_SIZE, bottom: 0, width: RULER_SIZE }}
        onPointerDown={(event) => {
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          const logical = (event.clientY - rect.top - camera.y + RULER_SIZE) / scale;
          onAddGuide('y', Math.max(0, Math.min(artboard.height, logical)));
        }}
        title="Click to add a horizontal guide"
      >
        {yTicks.map((tick) => (
          <span key={tick.value}>
            <span
              className="absolute right-0 h-px bg-[var(--border-strong)]"
              style={{ top: tick.position, width: 6 }}
            />
            <span
              className="absolute left-0.5 origin-top-left font-mono text-[8px] text-[var(--subtle-foreground)]"
              style={{ top: tick.position + 2, transform: 'rotate(-90deg) translateX(-100%)' }}
            >
              {tick.value}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
