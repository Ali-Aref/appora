'use client';

import type { Paint } from '@appora/design-document';
import { Button, Field, Input, cn } from '@appora/ui';
import { Plus, Trash2 } from 'lucide-react';

const fallbackStops = [
  { offset: 0, color: '#6366F1' },
  { offset: 1, color: '#22D3EE' },
];

export function PaintEditor({
  label = 'Fill',
  value,
  onChange,
}: {
  label?: string;
  value: Paint;
  onChange: (paint: Paint) => void;
}) {
  function changeType(next: Paint['type']) {
    if (next === value.type) return;
    if (next === 'solid') {
      onChange({ type: 'solid', color: firstStopColor(value) });
      return;
    }
    if (next === 'linear-gradient') {
      onChange({
        type: 'linear-gradient',
        from: [0, 0],
        to: [1, 1],
        stops: stopsOf(value),
      });
      return;
    }
    if (next === 'radial-gradient') {
      onChange({
        type: 'radial-gradient',
        center: [0.5, 0.5],
        radius: 0.6,
        stops: stopsOf(value),
      });
      return;
    }
    if (next === 'mesh-gradient') {
      const base = firstStopColor(value);
      onChange({
        type: 'mesh-gradient',
        background: base,
        points: [
          { x: 0.2, y: 0.2, color: '#6366F1', radius: 0.7 },
          { x: 0.8, y: 0.3, color: '#22D3EE', radius: 0.6 },
          { x: 0.5, y: 0.9, color: '#A855F7', radius: 0.8 },
        ],
      });
      return;
    }
    onChange({
      type: 'pattern',
      kind: 'dots',
      background: firstStopColor(value),
      color: '#FFFFFF',
      size: 12,
      spacing: 48,
      thickness: 2,
      opacity: 0.35,
    });
  }

  return (
    <div className="space-y-2">
      <Field label={label} htmlFor={`paint-type-${label.toLowerCase()}`}>
        <select
          id={`paint-type-${label.toLowerCase()}`}
          value={value.type}
          onChange={(event) => changeType(event.target.value as Paint['type'])}
          className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
        >
          <option value="solid">Solid</option>
          <option value="linear-gradient">Linear gradient</option>
          <option value="radial-gradient">Radial gradient</option>
          <option value="mesh-gradient">Mesh gradient</option>
          <option value="pattern">Pattern</option>
        </select>
      </Field>

      {value.type === 'solid' ? (
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <Field label="Color" htmlFor="paint-solid-color">
            <Input
              id="paint-solid-color"
              value={value.color}
              onChange={(event) => onChange({ type: 'solid', color: event.target.value })}
              className="h-8 font-mono text-[11px]"
            />
          </Field>
          <ColorSwatch
            value={value.color}
            onChange={(color) => onChange({ type: 'solid', color })}
          />
        </div>
      ) : null}

      {value.type === 'linear-gradient' ? (
        <>
          <div className="grid grid-cols-4 gap-1.5">
            <CompactNumber
              label="X1"
              value={value.from[0]}
              step={0.05}
              onChange={(next) => onChange({ ...value, from: [next, value.from[1]] })}
            />
            <CompactNumber
              label="Y1"
              value={value.from[1]}
              step={0.05}
              onChange={(next) => onChange({ ...value, from: [value.from[0], next] })}
            />
            <CompactNumber
              label="X2"
              value={value.to[0]}
              step={0.05}
              onChange={(next) => onChange({ ...value, to: [next, value.to[1]] })}
            />
            <CompactNumber
              label="Y2"
              value={value.to[1]}
              step={0.05}
              onChange={(next) => onChange({ ...value, to: [value.to[0], next] })}
            />
          </div>
          <StopList stops={value.stops} onChange={(stops) => onChange({ ...value, stops })} />
        </>
      ) : null}

      {value.type === 'mesh-gradient' ? (
        <>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <Field label="Background" htmlFor="paint-mesh-background">
              <Input
                id="paint-mesh-background"
                value={value.background}
                onChange={(event) => onChange({ ...value, background: event.target.value })}
                className="h-8 font-mono text-[11px]"
              />
            </Field>
            <ColorSwatch
              value={value.background}
              onChange={(background) => onChange({ ...value, background })}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
                Mesh points
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[9px]"
                onClick={() =>
                  onChange({
                    ...value,
                    points: [
                      ...value.points,
                      { x: 0.5, y: 0.5, color: '#F97316', radius: 0.6 },
                    ].slice(0, 24),
                  })
                }
              >
                <Plus aria-hidden /> Point
              </Button>
            </div>
            {value.points.map((point, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-end gap-1">
                <CompactNumber
                  label="X"
                  value={point.x}
                  step={0.05}
                  onChange={(x) =>
                    onChange({
                      ...value,
                      points: value.points.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, x: Math.max(0, Math.min(1, x)) } : entry,
                      ),
                    })
                  }
                />
                <CompactNumber
                  label="Y"
                  value={point.y}
                  step={0.05}
                  onChange={(y) =>
                    onChange({
                      ...value,
                      points: value.points.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, y: Math.max(0, Math.min(1, y)) } : entry,
                      ),
                    })
                  }
                />
                <CompactNumber
                  label="R"
                  value={point.radius}
                  step={0.05}
                  onChange={(radius) =>
                    onChange({
                      ...value,
                      points: value.points.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, radius: Math.max(0.01, radius) } : entry,
                      ),
                    })
                  }
                />
                <input
                  aria-label={`Mesh point ${index + 1} colour`}
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(point.color) ? point.color : '#FFFFFF'}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      points: value.points.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, color: event.target.value } : entry,
                      ),
                    })
                  }
                  className="size-7 rounded border border-[var(--border)] bg-transparent"
                />
                <button
                  type="button"
                  aria-label={`Remove mesh point ${index + 1}`}
                  className="rounded p-1 text-[var(--muted-foreground)] hover:text-[var(--danger)]"
                  onClick={() =>
                    onChange({
                      ...value,
                      points: value.points.filter((_, entryIndex) => entryIndex !== index),
                    })
                  }
                >
                  <Trash2 aria-hidden className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {value.type === 'pattern' ? (
        <div className="space-y-2">
          <Field label="Pattern" htmlFor="paint-pattern-kind">
            <select
              id="paint-pattern-kind"
              value={value.kind}
              onChange={(event) =>
                onChange({ ...value, kind: event.target.value as typeof value.kind })
              }
              className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="dots">Dots</option>
              <option value="grid">Grid</option>
              <option value="diagonal">Diagonal</option>
              <option value="cross">Crosshatch</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Background" htmlFor="paint-pattern-background">
              <Input
                id="paint-pattern-background"
                value={value.background}
                onChange={(event) => onChange({ ...value, background: event.target.value })}
                className="h-8 font-mono text-[11px]"
              />
            </Field>
            <Field label="Ink" htmlFor="paint-pattern-color">
              <Input
                id="paint-pattern-color"
                value={value.color}
                onChange={(event) => onChange({ ...value, color: event.target.value })}
                className="h-8 font-mono text-[11px]"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <CompactNumber
              label="Size"
              value={value.size}
              step={1}
              onChange={(size) => onChange({ ...value, size: Math.max(1, size) })}
            />
            <CompactNumber
              label="Spacing"
              value={value.spacing}
              step={2}
              onChange={(spacing) => onChange({ ...value, spacing: Math.max(1, spacing) })}
            />
            <CompactNumber
              label="Thickness"
              value={value.thickness}
              step={0.5}
              onChange={(thickness) => onChange({ ...value, thickness: Math.max(0.5, thickness) })}
            />
            <CompactNumber
              label="Opacity"
              value={value.opacity}
              step={0.05}
              onChange={(opacity) =>
                onChange({ ...value, opacity: Math.max(0, Math.min(1, opacity)) })
              }
            />
          </div>
        </div>
      ) : null}

      {value.type === 'radial-gradient' ? (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            <CompactNumber
              label="CX"
              value={value.center[0]}
              step={0.05}
              onChange={(next) => onChange({ ...value, center: [next, value.center[1]] })}
            />
            <CompactNumber
              label="CY"
              value={value.center[1]}
              step={0.05}
              onChange={(next) => onChange({ ...value, center: [value.center[0], next] })}
            />
            <CompactNumber
              label="R"
              value={value.radius}
              step={0.05}
              onChange={(radius) => onChange({ ...value, radius: Math.max(0.01, radius) })}
            />
          </div>
          <StopList stops={value.stops} onChange={(stops) => onChange({ ...value, stops })} />
        </>
      ) : null}
    </div>
  );
}

function firstStopColor(paint: Paint): string {
  switch (paint.type) {
    case 'solid':
      return paint.color;
    case 'mesh-gradient':
      return paint.points[0]?.color ?? paint.background;
    case 'pattern':
      return paint.color;
    case 'linear-gradient':
    case 'radial-gradient':
      return paint.stops[0]?.color ?? '#6366F1';
  }
}

function stopsOf(paint: Paint): { offset: number; color: string }[] {
  switch (paint.type) {
    case 'solid':
    case 'mesh-gradient':
    case 'pattern':
      return fallbackStops;
    case 'linear-gradient':
    case 'radial-gradient':
      return paint.stops.length >= 2 ? paint.stops : fallbackStops;
  }
}

function StopList({
  stops,
  onChange,
}: {
  stops: { offset: number; color: string }[];
  onChange: (stops: { offset: number; color: string }[]) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
        Stops
      </p>
      <div
        className="h-3 rounded-[3px] border border-[var(--border)]"
        style={{
          background:
            stops.length >= 2
              ? `linear-gradient(90deg, ${[...stops]
                  .sort((a, b) => a.offset - b.offset)
                  .map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`)
                  .join(', ')})`
              : undefined,
        }}
        aria-hidden
      />
      {stops.map((stop, index) => (
        <div key={index} className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-1.5">
          <CompactNumber
            label="Offset"
            value={stop.offset}
            step={0.05}
            onChange={(offset) => {
              const next = [...stops];
              next[index] = { ...stop, offset: Math.max(0, Math.min(1, offset)) };
              onChange(next);
            }}
          />
          <input
            aria-label={`Stop ${index + 1} color`}
            value={stop.color}
            onChange={(event) => {
              const next = [...stops];
              next[index] = { ...stop, color: event.target.value };
              onChange(next);
            }}
            className="h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 font-mono text-[10px] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          />
          <ColorSwatch
            value={stop.color}
            onChange={(color) => {
              const next = [...stops];
              next[index] = { ...stop, color };
              onChange(next);
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove stop ${index + 1}`}
            disabled={stops.length <= 2}
            onClick={() => onChange(stops.filter((_, candidate) => candidate !== index))}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="w-full"
        onClick={() =>
          onChange([...stops, { offset: 0.5, color: stops.at(-1)?.color ?? '#FFFFFF' }])
        }
      >
        <Plus aria-hidden /> Add stop
      </Button>
    </div>
  );
}

function CompactNumber({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="space-y-1">
      <span className="block text-[9px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
        {label}
      </span>
      <Input
        aria-label={label}
        type="number"
        step={step}
        value={Number.isInteger(value) ? value : Number(value.toFixed(2))}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (Number.isFinite(next)) onChange(next);
        }}
        className="h-7 font-mono text-[10px]"
      />
    </label>
  );
}

export function ColorSwatch({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <input
      type="color"
      aria-label="Pick color"
      value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#ffffff'}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        'size-8 cursor-pointer rounded-md border border-[var(--border)] bg-transparent p-0.5',
        className,
      )}
    />
  );
}
