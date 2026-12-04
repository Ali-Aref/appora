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
    onChange({
      type: 'radial-gradient',
      center: [0.5, 0.5],
      radius: 0.6,
      stops: stopsOf(value),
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
  if (paint.type === 'solid') return paint.color;
  return paint.stops[0]?.color ?? '#6366F1';
}

function stopsOf(paint: Paint): { offset: number; color: string }[] {
  if (paint.type === 'solid') return fallbackStops;
  return paint.stops.length >= 2 ? paint.stops : fallbackStops;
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
