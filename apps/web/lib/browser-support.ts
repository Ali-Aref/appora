'use client';

export type BrowserSupport = {
  supported: boolean;
  missing: string[];
  warnings: string[];
  browser: string;
};

export function detectBrowserSupport(): BrowserSupport {
  if (typeof window === 'undefined') {
    return { supported: true, missing: [], warnings: [], browser: 'server' };
  }
  const missing: string[] = [];
  const warnings: string[] = [];
  if (typeof createImageBitmap !== 'function') missing.push('createImageBitmap');
  if (typeof indexedDB === 'undefined') missing.push('IndexedDB');
  if (typeof CanvasRenderingContext2D === 'undefined') missing.push('Canvas 2D');
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) missing.push('Canvas context');
    else if (typeof context.filter !== 'string') warnings.push('Canvas filters');
  } catch {
    missing.push('Canvas context');
  }
  const browser = navigator.userAgent.includes('Firefox')
    ? 'Firefox'
    : navigator.userAgent.includes('Edg/')
      ? 'Edge'
      : navigator.userAgent.includes('Chrome')
        ? 'Chrome'
        : navigator.userAgent.includes('Safari')
          ? 'Safari'
          : 'unknown';
  if (browser === 'Safari' && !('showSaveFilePicker' in window)) {
    warnings.push('Large ZIP downloads may open in a new tab; allow downloads for this site.');
  }
  return { supported: missing.length === 0, missing, warnings, browser };
}
