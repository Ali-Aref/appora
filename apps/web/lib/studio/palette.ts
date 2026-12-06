'use client';

import type { PaletteColor } from '@appora/ai-core';

function toHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');
}

/**
 * Extracts dominant colours locally from an authorised image URL. The source
 * image never leaves the browser; only the resulting hex list can be sent to an
 * AI endpoint when the workspace has explicitly consented.
 */
export async function extractPaletteFromUrl(url: string, maxColors = 6): Promise<PaletteColor[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the capture (${response.status}).`);
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  const size = 160;
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    throw new Error('Canvas is unavailable in this browser.');
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const buckets = new Map<number, { r: number; g: number; b: number; count: number }>();
  for (let index = 0; index < data.length; index += 16) {
    const alpha = data[index + 3] ?? 255;
    if (alpha < 128) continue;
    const r = data[index] ?? 0;
    const g = data[index + 1] ?? 0;
    const b = data[index + 2] ?? 0;
    // Quantise to 5 bits per channel so visually similar pixels merge.
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.count += 1;
    buckets.set(key, bucket);
  }
  const total = [...buckets.values()].reduce((sum, bucket) => sum + bucket.count, 0) || 1;
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, maxColors)
    .map((bucket) => ({
      hex: `#${toHex(bucket.r / bucket.count)}${toHex(bucket.g / bucket.count)}${toHex(bucket.b / bucket.count)}`.toUpperCase(),
      weight: bucket.count / total,
    }));
}
