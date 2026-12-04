export type FitMode = 'cover' | 'contain' | 'fill';

export type CropWindow = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FitResult = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes source and destination rectangles for drawing an image into a target
 * box. The result is shared by browser and worker rendering and by unit tests.
 */
export function fitImage(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  mode: FitMode,
  crop?: CropWindow,
): FitResult {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error('Source image dimensions must be positive.');
  }
  const cropWindow = crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const sx = clamp(cropWindow.x, 0, 1) * sourceWidth;
  const sy = clamp(cropWindow.y, 0, 1) * sourceHeight;
  const sw = clamp(cropWindow.width, 0.0001, 1 - clamp(cropWindow.x, 0, 1)) * sourceWidth;
  const sh = clamp(cropWindow.height, 0.0001, 1 - clamp(cropWindow.y, 0, 1)) * sourceHeight;

  if (mode === 'fill') {
    return { sx, sy, sw, sh, dx: 0, dy: 0, dw: targetWidth, dh: targetHeight };
  }

  const scale =
    mode === 'cover'
      ? Math.max(targetWidth / sw, targetHeight / sh)
      : Math.min(targetWidth / sw, targetHeight / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  return {
    sx,
    sy,
    sw,
    sh,
    dx: (targetWidth - dw) / 2,
    dy: (targetHeight - dh) / 2,
    dw,
    dh,
  };
}

export function roundedRectPath(
  ctx: Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'lineTo' | 'arcTo' | 'closePath'>,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  if (r === 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function ellipsePath(
  ctx: Pick<CanvasRenderingContext2D, 'beginPath' | 'ellipse'>,
  width: number,
  height: number,
): void {
  ctx.beginPath();
  ctx.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
}

export function panoramaOffset(artboard: {
  panorama?: { sliceIndex: number; sliceWidth: number; offset?: number };
}): number {
  if (!artboard.panorama) return 0;
  return -(artboard.panorama.offset ?? artboard.panorama.sliceIndex * artboard.panorama.sliceWidth);
}

/** Returns the contiguous intersection of two rectangles, or null. */
export function intersectRect(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): { x: number; y: number; width: number; height: number } | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  if (right <= x || bottom <= y) return null;
  return { x, y, width: right - x, height: bottom - y };
}
