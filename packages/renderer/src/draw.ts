import {
  findLayer,
  type Artboard,
  type CalloutLayer,
  type DesignDocument,
  type DeviceLayer,
  type GroupLayer,
  type ImageFilters,
  type ImageLayer,
  type Layer,
  type Paint,
  type Redaction,
  type ShapeLayer,
  type TextLayer,
} from '@appora/design-document';
import {
  DeviceFrameError,
  deviceBodyHeight,
  getDeviceFrame,
  resolveDeviceGeometry,
} from '@appora/device-library';
import { ellipsePath, fitImage, panoramaOffset, roundedRectPath } from './geometry';
import { detectDirection, fontStackForText, textBlockHeight, wrapText } from './text';

export type RenderAsset = {
  id: string;
  source: CanvasImageSource;
  width: number;
  height: number;
};

export type RenderAssets = Map<string, RenderAsset>;

export type RenderWarning = {
  code: 'TEXT_OVERFLOW' | 'MISSING_ASSET' | 'UNKNOWN_LAYER';
  message: string;
  layerId?: string;
};

export type RenderResult = {
  width: number;
  height: number;
  warnings: RenderWarning[];
};

export type DrawOptions = {
  assets: RenderAssets;
  missingAsset?: 'throw' | 'warn';
};

export type RenderErrorCode =
  | 'ARTBOARD_NOT_FOUND'
  | 'ASSET_MISSING'
  | 'DEVICE_NOT_FOUND'
  | 'DEVICE_UNSUPPORTED'
  | 'CANVAS_UNAVAILABLE';

export class RenderError extends Error {
  readonly code: RenderErrorCode;

  constructor(code: RenderErrorCode, message: string) {
    super(message);
    this.name = 'RenderError';
    this.code = code;
  }
}

type MutableContext = CanvasRenderingContext2D & {
  letterSpacing?: string;
  fontKerning?: string;
};

function layerSize(layer: Layer): { width: number; height: number } {
  switch (layer.type) {
    case 'shape':
    case 'image':
    case 'callout':
      return { width: layer.width, height: layer.height };
    case 'text':
      return {
        width: layer.width,
        height: layer.height ?? layer.fontSize * layer.lineHeight,
      };
    case 'device': {
      const frame = getDeviceFrame(layer.deviceId, layer.deviceVersion);
      if (!frame) return { width: layer.width, height: layer.width * 2 };
      return {
        width: layer.width,
        height: deviceBodyHeight(frame, layer.width, layer.orientation),
      };
    }
    case 'group':
      return { width: layer.width, height: layer.height };
  }
}

function createScratchCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null {
  const canvasOwner = (ctx as { canvas?: HTMLCanvasElement }).canvas;
  const documentRef = canvasOwner?.ownerDocument ?? globalThis.document;
  if (!documentRef?.createElement) return null;
  const canvas = documentRef.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  return context ? { canvas, context } : null;
}

function patternTile(ctx: CanvasRenderingContext2D, paint: Extract<Paint, { type: 'pattern' }>) {
  const size = Math.ceil(paint.spacing);
  const scratch = createScratchCanvas(ctx, size, size);
  if (!scratch) return paint.background;
  const { canvas, context } = scratch;
  context.fillStyle = paint.background;
  context.fillRect(0, 0, size, size);
  context.save();
  context.globalAlpha = paint.opacity;
  context.strokeStyle = paint.color;
  context.fillStyle = paint.color;
  context.lineWidth = paint.thickness;
  const step = Math.max(paint.size, paint.spacing / 2);
  if (paint.kind === 'dots') {
    for (let y = step / 2; y < size; y += step) {
      for (let x = step / 2; x < size; x += step) {
        context.beginPath();
        context.arc(x, y, paint.size / 2, 0, Math.PI * 2);
        context.fill();
      }
    }
  } else if (paint.kind === 'grid') {
    for (let offset = 0; offset <= size; offset += step) {
      context.beginPath();
      context.moveTo(offset, 0);
      context.lineTo(offset, size);
      context.moveTo(0, offset);
      context.lineTo(size, offset);
      context.stroke();
    }
  } else if (paint.kind === 'diagonal') {
    for (let offset = -size; offset <= size * 2; offset += step) {
      context.beginPath();
      context.moveTo(offset, 0);
      context.lineTo(offset - size, size);
      context.stroke();
    }
  } else {
    for (let offset = 0; offset <= size; offset += step) {
      context.beginPath();
      context.moveTo(offset - size, 0);
      context.lineTo(offset, size);
      context.moveTo(offset, 0);
      context.lineTo(offset - size, size);
      context.stroke();
    }
  }
  context.restore();
  return context.createPattern(canvas, 'repeat') ?? paint.background;
}

function resolvePaint(
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  width: number,
  height: number,
): string | CanvasGradient | CanvasPattern {
  switch (paint.type) {
    case 'solid':
      return paint.color;
    case 'linear-gradient': {
      const gradient = ctx.createLinearGradient(
        paint.from[0] * width,
        paint.from[1] * height,
        paint.to[0] * width,
        paint.to[1] * height,
      );
      for (const stop of [...paint.stops].sort((a, b) => a.offset - b.offset)) {
        gradient.addColorStop(stop.offset, stop.color);
      }
      return gradient;
    }
    case 'radial-gradient': {
      const gradient = ctx.createRadialGradient(
        paint.center[0] * width,
        paint.center[1] * height,
        0,
        paint.center[0] * width,
        paint.center[1] * height,
        paint.radius * Math.max(width, height),
      );
      for (const stop of [...paint.stops].sort((a, b) => a.offset - b.offset)) {
        gradient.addColorStop(stop.offset, stop.color);
      }
      return gradient;
    }
    case 'mesh-gradient': {
      const resolution = 512;
      const scratch = createScratchCanvas(ctx, resolution, resolution);
      if (!scratch) return paint.background;
      const { canvas, context } = scratch;
      context.fillStyle = paint.background;
      context.fillRect(0, 0, resolution, resolution);
      for (const point of paint.points) {
        const gradient = context.createRadialGradient(
          point.x * resolution,
          point.y * resolution,
          0,
          point.x * resolution,
          point.y * resolution,
          point.radius * resolution,
        );
        gradient.addColorStop(0, point.color);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = gradient;
        context.fillRect(0, 0, resolution, resolution);
      }
      const pattern = ctx.createPattern(canvas, 'no-repeat');
      if (!pattern) return paint.background;
      const scaleX = width / resolution;
      const scaleY = height / resolution;
      if (typeof pattern.setTransform === 'function') {
        pattern.setTransform(new DOMMatrix([scaleX, 0, 0, scaleY, 0, 0]));
      }
      return pattern;
    }
    case 'pattern':
      return patternTile(ctx, paint);
    default:
      throw new Error(`Unsupported paint type: ${(paint as { type?: string }).type ?? 'unknown'}`);
  }
}

function filterString(filters: ImageFilters | undefined): string | undefined {
  if (!filters) return undefined;
  const parts: string[] = [];
  if (filters.brightness !== 1) parts.push(`brightness(${filters.brightness})`);
  if (filters.contrast !== 1) parts.push(`contrast(${filters.contrast})`);
  if (filters.saturate !== 1) parts.push(`saturate(${filters.saturate})`);
  if (filters.blur > 0) parts.push(`blur(${filters.blur}px)`);
  if (filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale})`);
  if (filters.sepia > 0) parts.push(`sepia(${filters.sepia})`);
  if (filters.hueRotate !== 0) parts.push(`hue-rotate(${filters.hueRotate}deg)`);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

type ImageFit = ReturnType<typeof fitImage>;

/**
 * Applies redactions to the derivative pixels. Source assets are never mutated;
 * each redaction is rendered into the output (and therefore the export).
 */
function drawRedactions(
  ctx: CanvasRenderingContext2D,
  redactions: readonly Redaction[],
  asset: RenderAsset,
  fit: ImageFit,
  destX: number,
  destY: number,
): void {
  for (const redaction of redactions) {
    const rx = destX + redaction.x * fit.dw;
    const ry = destY + redaction.y * fit.dh;
    const rw = Math.max(1, redaction.width * fit.dw);
    const rh = Math.max(1, redaction.height * fit.dh);
    const sx = fit.sx + redaction.x * fit.sw;
    const sy = fit.sy + redaction.y * fit.sh;
    const sw = Math.max(1, redaction.width * fit.sw);
    const sh = Math.max(1, redaction.height * fit.sh);

    ctx.save();
    ctx.beginPath();
    if (redaction.radius > 0) {
      roundedRectPath(ctx, rx, ry, rw, rh, redaction.radius);
    } else {
      ctx.rect(rx, ry, rw, rh);
    }
    ctx.clip();
    if (redaction.mode === 'solid') {
      ctx.fillStyle = redaction.color;
      ctx.fillRect(rx, ry, rw, rh);
    } else if (redaction.mode === 'blur') {
      ctx.filter = `blur(${redaction.strength}px)`;
      ctx.drawImage(asset.source, sx, sy, sw, sh, rx, ry, rw, rh);
      ctx.filter = 'none';
    } else {
      const block = Math.max(1, Math.round(redaction.strength));
      const scratch = createScratchCanvas(
        ctx,
        Math.max(1, Math.round(rw / block)),
        Math.max(1, Math.round(rh / block)),
      );
      if (scratch) {
        scratch.context.imageSmoothingEnabled = false;
        scratch.context.drawImage(
          asset.source,
          sx,
          sy,
          sw,
          sh,
          0,
          0,
          scratch.canvas.width,
          scratch.canvas.height,
        );
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          scratch.canvas,
          0,
          0,
          scratch.canvas.width,
          scratch.canvas.height,
          rx,
          ry,
          rw,
          rh,
        );
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.fillStyle = redaction.color;
        ctx.fillRect(rx, ry, rw, rh);
      }
    }
    ctx.restore();
  }
}

function applyLayerTransform(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  offsetX: number,
  width: number,
  height: number,
): void {
  const { transform } = layer;
  ctx.translate(transform.x + (layer.panorama ? offsetX : 0), transform.y);
  const centerX = width / 2;
  const centerY = height / 2;
  ctx.translate(centerX, centerY);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.scale(transform.scaleX, transform.scaleY);
  if (layer.type === 'device' && layer.perspective) {
    const perspective = layer.perspective;
    const radX = (perspective.rotateX * Math.PI) / 180;
    const radY = (perspective.rotateY * Math.PI) / 180;
    const radZ = (perspective.rotateZ * Math.PI) / 180;
    ctx.rotate(radZ);
    const sx = Math.max(0.2, Math.cos(radY));
    const sy = Math.max(0.2, Math.cos(radX));
    const skewX = Math.sin(radY) * 0.35;
    const skewY = Math.sin(radX) * 0.2;
    if (typeof ctx.transform === 'function') ctx.transform(sx, skewY, skewX, sy, 0, 0);
  }
  ctx.translate(-centerX, -centerY);
}

function addStarPath(ctx: CanvasRenderingContext2D, sx: number, sy: number, radius: number): void {
  const spikes = 5;
  const inner = radius * 0.45;
  for (let index = 0; index < spikes * 2; index += 1) {
    const angle = (Math.PI / spikes) * index - Math.PI / 2;
    const pointRadius = index % 2 === 0 ? radius : inner;
    const x = sx + Math.cos(angle) * pointRadius;
    const y = sy + Math.sin(angle) * pointRadius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Small, dependency-free icon set. Coordinates use a 24x24 viewBox so icons
 * scale crisply into any layer bounds on both browser and worker renderers.
 */
function drawIconPath(
  ctx: CanvasRenderingContext2D,
  icon: string,
  width: number,
  height: number,
): void {
  const scale = Math.min(width, height) / 24;
  const ox = (width - 24 * scale) / 2;
  const oy = (height - 24 * scale) / 2;
  const x = (value: number) => ox + value * scale;
  const y = (value: number) => oy + value * scale;
  ctx.beginPath();
  switch (icon) {
    case 'star': {
      const spikes = 5;
      const cx = x(12);
      const cy = y(12);
      const outer = 10 * scale;
      const inner = outer * 0.45;
      for (let index = 0; index < spikes * 2; index += 1) {
        const angle = (Math.PI / spikes) * index - Math.PI / 2;
        const radius = index % 2 === 0 ? outer : inner;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'heart':
      ctx.moveTo(x(12), y(21));
      ctx.bezierCurveTo(x(4), y(15), x(1.5), y(10), x(3), y(6));
      ctx.bezierCurveTo(x(4.5), y(2), x(9), y(2), x(12), y(6));
      ctx.bezierCurveTo(x(15), y(2), x(19.5), y(2), x(21), y(6));
      ctx.bezierCurveTo(x(22.5), y(10), x(20), y(15), x(12), y(21));
      ctx.closePath();
      break;
    case 'bolt':
      ctx.moveTo(x(13), y(2));
      ctx.lineTo(x(4), y(14));
      ctx.lineTo(x(11), y(14));
      ctx.lineTo(x(9), y(22));
      ctx.lineTo(x(20), y(9));
      ctx.lineTo(x(13), y(9));
      ctx.closePath();
      break;
    case 'check':
      ctx.moveTo(x(4), y(13));
      ctx.lineTo(x(9.5), y(18.5));
      ctx.lineTo(x(20), y(6));
      ctx.closePath();
      break;
    case 'play':
      ctx.moveTo(x(7), y(4));
      ctx.lineTo(x(20), y(12));
      ctx.lineTo(x(7), y(20));
      ctx.closePath();
      break;
    case 'arrow-right':
      ctx.moveTo(x(3), y(12));
      ctx.lineTo(x(21), y(12));
      ctx.lineTo(x(15), y(6));
      ctx.closePath();
      ctx.moveTo(x(21), y(12));
      ctx.lineTo(x(15), y(18));
      ctx.closePath();
      break;
    case 'sparkles':
      addStarPath(ctx, x(12), y(9), 7 * scale);
      addStarPath(ctx, x(19), y(19), 4 * scale);
      break;
    case 'shield':
      ctx.moveTo(x(12), y(2));
      ctx.lineTo(x(21), y(6));
      ctx.lineTo(x(21), y(12));
      ctx.bezierCurveTo(x(21), y(18), x(16), y(21), x(12), y(22));
      ctx.bezierCurveTo(x(8), y(21), x(3), y(18), x(3), y(12));
      ctx.lineTo(x(3), y(6));
      ctx.closePath();
      break;
    case 'rocket':
      ctx.moveTo(x(12), y(2));
      ctx.bezierCurveTo(x(17), y(4), x(19), y(9), x(18), y(15));
      ctx.lineTo(x(12), y(22));
      ctx.lineTo(x(6), y(15));
      ctx.bezierCurveTo(x(5), y(9), x(7), y(4), x(12), y(2));
      ctx.closePath();
      break;
    case 'plus':
      ctx.moveTo(x(9), y(3));
      ctx.lineTo(x(15), y(3));
      ctx.lineTo(x(15), y(9));
      ctx.lineTo(x(21), y(9));
      ctx.lineTo(x(21), y(15));
      ctx.lineTo(x(15), y(15));
      ctx.lineTo(x(15), y(21));
      ctx.lineTo(x(9), y(21));
      ctx.lineTo(x(9), y(15));
      ctx.lineTo(x(3), y(15));
      ctx.lineTo(x(3), y(9));
      ctx.lineTo(x(9), y(9));
      ctx.closePath();
      break;
    case 'circle':
      ctx.arc(x(12), y(12), 9 * scale, 0, Math.PI * 2);
      break;
    case 'square':
    default:
      roundedRectPath(ctx, x(3), y(3), 18 * scale, 18 * scale, 3 * scale);
      break;
  }
}

function drawLineOrArrow(ctx: CanvasRenderingContext2D, layer: ShapeLayer): void {
  const color = layer.stroke?.color ?? (layer.fill.type === 'solid' ? layer.fill.color : '#FFFFFF');
  const width = layer.stroke?.width ?? Math.max(2, layer.height / 2);
  const midY = layer.height / 2;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (layer.shadow) {
    ctx.shadowColor = layer.shadow.color;
    ctx.shadowBlur = layer.shadow.blur;
    ctx.shadowOffsetX = layer.shadow.offsetX;
    ctx.shadowOffsetY = layer.shadow.offsetY;
  }
  if (layer.shape === 'arrow') {
    const head = Math.max(width * 4, Math.min(layer.width * 0.4, layer.height * 2));
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(Math.max(0, layer.width - head * 0.55), midY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(layer.width, midY);
    ctx.lineTo(layer.width - head, midY - head * 0.55);
    ctx.lineTo(layer.width - head, midY + head * 0.55);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(layer.width, midY);
    ctx.stroke();
  }
  ctx.shadowColor = 'transparent';
}

function drawShape(ctx: CanvasRenderingContext2D, layer: ShapeLayer): void {
  ctx.save();
  if (layer.shape === 'line' || layer.shape === 'arrow') {
    drawLineOrArrow(ctx, layer);
    ctx.restore();
    return;
  }
  if (layer.shape === 'icon') {
    if (layer.shadow) {
      ctx.shadowColor = layer.shadow.color;
      ctx.shadowBlur = layer.shadow.blur;
      ctx.shadowOffsetX = layer.shadow.offsetX;
      ctx.shadowOffsetY = layer.shadow.offsetY;
    }
    drawIconPath(ctx, layer.icon ?? 'star', layer.width, layer.height);
    ctx.fillStyle = resolvePaint(ctx, layer.fill, layer.width, layer.height);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (layer.stroke) {
      ctx.lineWidth = layer.stroke.width;
      ctx.strokeStyle = layer.stroke.color;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (layer.shape === 'ellipse') {
    ellipsePath(ctx, layer.width, layer.height);
  } else {
    roundedRectPath(ctx, 0, 0, layer.width, layer.height, layer.radius);
  }
  if (layer.shadow) {
    ctx.shadowColor = layer.shadow.color;
    ctx.shadowBlur = layer.shadow.blur;
    ctx.shadowOffsetX = layer.shadow.offsetX;
    ctx.shadowOffsetY = layer.shadow.offsetY;
  }
  ctx.fillStyle = resolvePaint(ctx, layer.fill, layer.width, layer.height);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (layer.stroke) {
    ctx.lineWidth = layer.stroke.width;
    ctx.strokeStyle = layer.stroke.color;
    ctx.stroke();
  }
  ctx.restore();
}

function resolveAlign(
  align: TextLayer['align'],
  direction: 'ltr' | 'rtl',
): { canvasAlign: CanvasTextAlign; x: number; innerWidth: number } {
  // filled in by drawText where padding is known; kept as a pure mapping helper
  const start = direction === 'rtl' ? 'right' : 'left';
  const end = direction === 'rtl' ? 'left' : 'right';
  switch (align) {
    case 'center':
      return { canvasAlign: 'center', x: 0, innerWidth: 0 };
    case 'right':
      return { canvasAlign: 'right', x: 0, innerWidth: 0 };
    case 'left':
      return { canvasAlign: 'left', x: 0, innerWidth: 0 };
    case 'end':
      return { canvasAlign: end, x: 0, innerWidth: 0 };
    case 'start':
    default:
      return { canvasAlign: start, x: 0, innerWidth: 0 };
  }
}

function drawText(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  warnings: RenderWarning[],
): void {
  const direction = layer.direction === 'auto' ? detectDirection(layer.text) : layer.direction;
  const padding = layer.padding;
  const innerWidth = Math.max(1, layer.width - padding * 2);
  const innerHeight = layer.height !== undefined ? layer.height - padding * 2 : undefined;
  const mutable = ctx as MutableContext;

  ctx.save();
  ctx.direction = direction;
  ctx.textBaseline = 'top';
  mutable.letterSpacing = `${layer.letterSpacing}px`;
  mutable.fontKerning = 'normal';

  let fontSize = layer.fontSize;
  if (layer.autoFit === 'shrink' && layer.height !== undefined) {
    const minFontSize = layer.minFontSize ?? Math.max(8, layer.fontSize * 0.4);
    while (fontSize > minFontSize) {
      ctx.font = `normal ${layer.fontWeight} ${fontSize}px ${fontStackForText(layer.fontFamily, layer.text)}`;
      const wrapped = wrapText(
        layer.text,
        innerWidth,
        (value) => ctx.measureText(value).width,
        layer.maxLines,
      );
      const block = textBlockHeight(wrapped.lines.length, fontSize, layer.lineHeight);
      if (block <= (innerHeight ?? layer.height)) break;
      fontSize = Math.max(minFontSize, fontSize - 1);
    }
  }

  ctx.font = `normal ${layer.fontWeight} ${fontSize}px ${fontStackForText(layer.fontFamily, layer.text)}`;
  const measure = (value: string) => ctx.measureText(value).width;
  const wrapped = wrapText(layer.text, innerWidth, measure, layer.maxLines);
  const lineHeightPx = fontSize * layer.lineHeight;
  const blockHeight = textBlockHeight(wrapped.lines.length, fontSize, layer.lineHeight);
  const alignment = resolveAlign(layer.align, direction);
  const alignX =
    alignment.canvasAlign === 'center'
      ? layer.width / 2
      : alignment.canvasAlign === 'right'
        ? layer.width - padding
        : padding;

  if (layer.height !== undefined && blockHeight > (innerHeight ?? layer.height)) {
    warnings.push({
      code: 'TEXT_OVERFLOW',
      layerId: layer.id,
      message: `Text layer "${layer.name}" overflows its ${layer.height}px box by ${Math.ceil(blockHeight - (innerHeight ?? layer.height))}px.`,
    });
  }
  if (wrapped.truncated) {
    warnings.push({
      code: 'TEXT_OVERFLOW',
      layerId: layer.id,
      message: `Text layer "${layer.name}" was truncated to ${layer.maxLines ?? 0} lines.`,
    });
  }

  if (layer.backgroundColor) {
    ctx.fillStyle = layer.backgroundColor;
    ctx.fillRect(0, 0, layer.width, layer.height ?? blockHeight + padding * 2);
  }

  ctx.beginPath();
  const clipHeight =
    layer.overflow === 'clip' ? (layer.height ?? blockHeight + padding * 2) : undefined;
  if (clipHeight !== undefined) {
    ctx.rect(0, 0, layer.width, clipHeight);
    ctx.clip();
  }
  ctx.textAlign = alignment.canvasAlign;
  ctx.fillStyle = layer.color;
  wrapped.lines.forEach((line, index) => {
    ctx.fillText(line, alignX, padding + index * lineHeightPx);
  });
  ctx.restore();
}

function assertAsset(assets: RenderAssets, assetId: string, layerId: string): RenderAsset {
  const asset = assets.get(assetId);
  if (!asset) {
    throw new RenderError(
      'ASSET_MISSING',
      `Asset "${assetId}" required by layer "${layerId}" was not provided.`,
    );
  }
  return asset;
}

function drawImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: ImageLayer,
  assets: RenderAssets,
): void {
  const asset = assertAsset(assets, layer.assetId, layer.id);
  ctx.save();
  if (layer.mask === 'circle') {
    ellipsePath(ctx, layer.width, layer.height);
  } else if (layer.radius > 0 || layer.mask === 'rounded') {
    roundedRectPath(ctx, 0, 0, layer.width, layer.height, layer.radius || layer.height / 2);
  }
  if (layer.mask !== 'none' || layer.radius > 0) {
    ctx.clip();
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const filter = filterString(layer.filters);
  if (filter) ctx.filter = filter;
  const fit = fitImage(asset.width, asset.height, layer.width, layer.height, layer.fit, layer.crop);
  ctx.drawImage(asset.source, fit.sx, fit.sy, fit.sw, fit.sh, fit.dx, fit.dy, fit.dw, fit.dh);
  ctx.filter = 'none';
  if (layer.redactions && layer.redactions.length > 0) {
    drawRedactions(ctx, layer.redactions, asset, fit, fit.dx, fit.dy);
  }
  ctx.restore();
}

function drawDevice(ctx: CanvasRenderingContext2D, layer: DeviceLayer, assets: RenderAssets): void {
  const frame = getDeviceFrame(layer.deviceId, layer.deviceVersion);
  if (!frame) {
    throw new RenderError(
      'DEVICE_NOT_FOUND',
      `Device frame "${layer.deviceId}" v${layer.deviceVersion} was not found.`,
    );
  }

  let geometry;
  try {
    geometry = resolveDeviceGeometry(frame, layer.orientation);
  } catch (error) {
    if (error instanceof DeviceFrameError) {
      throw new RenderError('DEVICE_UNSUPPORTED', error.message);
    }
    throw error;
  }

  const scale = layer.width / geometry.body.width;
  const bodyWidth = layer.width;
  const bodyHeight = geometry.body.height * scale;
  const capture = assertAsset(assets, layer.captureAssetId, layer.id);

  ctx.save();
  if (layer.showShadow) {
    ctx.shadowColor = 'rgba(2, 6, 23, 0.38)';
    ctx.shadowBlur = 72 * scale;
    ctx.shadowOffsetY = 34 * scale;
  }

  if (geometry.style === 'minimal') {
    // Flat, quiet frame: a single body color with a thin edge and simple keys.
    ctx.fillStyle = layer.frameColor ?? frame.colors.frame;
    for (const button of geometry.buttons) {
      const x = button.side === 'left' ? -4 * scale : bodyWidth - 2 * scale;
      roundedRectPath(ctx, x, button.y * scale, 6 * scale, button.height * scale, 3 * scale);
      ctx.fill();
    }
    roundedRectPath(ctx, 0, 0, bodyWidth, bodyHeight, geometry.body.cornerRadius * scale);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.strokeStyle = frame.colors.frameEdge;
    roundedRectPath(ctx, 0, 0, bodyWidth, bodyHeight, geometry.body.cornerRadius * scale);
    ctx.stroke();
  } else if (geometry.style === 'clay') {
    // Matte, soft frame without hardware buttons.
    const clayGradient = ctx.createLinearGradient(0, 0, 0, bodyHeight);
    clayGradient.addColorStop(0, frame.colors.frameHighlight);
    clayGradient.addColorStop(0.4, layer.frameColor ?? frame.colors.frame);
    clayGradient.addColorStop(1, frame.colors.frameEdge);
    roundedRectPath(ctx, 0, 0, bodyWidth, bodyHeight, geometry.body.cornerRadius * scale);
    ctx.fillStyle = clayGradient;
    ctx.fill();
    ctx.shadowColor = 'transparent';
  } else if (geometry.style === 'frameless') {
    // No body at all: the screen is the layer, with a barely-there edge.
    roundedRectPath(ctx, 0, 0, bodyWidth, bodyHeight, geometry.body.cornerRadius * scale);
    ctx.fillStyle = frame.colors.screen;
    ctx.fill();
    ctx.shadowColor = 'transparent';
  } else {
    // Side buttons sit just outside the frame body.
    ctx.fillStyle = layer.frameColor ?? frame.colors.frameEdge;
    for (const button of geometry.buttons) {
      const x = button.side === 'left' ? -5 * scale : bodyWidth - 3 * scale;
      roundedRectPath(ctx, x, button.y * scale, 8 * scale, button.height * scale, 4 * scale);
      ctx.fill();
    }

    const bodyGradient = ctx.createLinearGradient(0, 0, bodyWidth, bodyHeight);
    bodyGradient.addColorStop(0, frame.colors.frameHighlight);
    bodyGradient.addColorStop(0.18, layer.frameColor ?? frame.colors.frame);
    bodyGradient.addColorStop(0.82, layer.frameColor ?? frame.colors.frame);
    bodyGradient.addColorStop(1, frame.colors.frameEdge);
    roundedRectPath(ctx, 0, 0, bodyWidth, bodyHeight, geometry.body.cornerRadius * scale);
    ctx.fillStyle = bodyGradient;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.strokeStyle = frame.colors.frameEdge;
    roundedRectPath(ctx, 0, 0, bodyWidth, bodyHeight, geometry.body.cornerRadius * scale);
    ctx.stroke();
  }

  const screenX = geometry.screen.x * scale;
  const screenY = geometry.screen.y * scale;
  const screenW = geometry.screen.width * scale;
  const screenH = geometry.screen.height * scale;
  const screenRadius = geometry.screen.cornerRadius * scale;

  ctx.save();
  roundedRectPath(ctx, screenX, screenY, screenW, screenH, screenRadius);
  ctx.clip();
  ctx.fillStyle = frame.colors.screen;
  ctx.fillRect(screenX, screenY, screenW, screenH);
  const fit = fitImage(capture.width, capture.height, screenW, screenH, layer.fit);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const filter = filterString(layer.filters);
  if (filter) ctx.filter = filter;
  ctx.drawImage(
    capture.source,
    fit.sx,
    fit.sy,
    fit.sw,
    fit.sh,
    screenX + fit.dx,
    screenY + fit.dy,
    fit.dw,
    fit.dh,
  );
  ctx.filter = 'none';
  if (layer.redactions && layer.redactions.length > 0) {
    drawRedactions(ctx, layer.redactions, capture, fit, screenX + fit.dx, screenY + fit.dy);
  }

  // Subtle glass reflection, clipped to the screen.
  const reflection = ctx.createLinearGradient(
    screenX,
    screenY,
    screenX + screenW,
    screenY + screenH,
  );
  reflection.addColorStop(0, 'rgba(255,255,255,0.10)');
  reflection.addColorStop(0.35, 'rgba(255,255,255,0.02)');
  reflection.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = reflection;
  ctx.fillRect(screenX, screenY, screenW, screenH);
  ctx.restore();

  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = Math.max(1, 3 * scale);
  roundedRectPath(ctx, screenX, screenY, screenW, screenH, screenRadius);
  ctx.stroke();

  if (geometry.cutout) {
    const cutout = geometry.cutout;
    const x = cutout.x * scale;
    const y = cutout.y * scale;
    const width = cutout.width * scale;
    const height = cutout.height * scale;
    const radius = cutout.radius * scale;
    roundedRectPath(ctx, x, y, width, height, radius);
    ctx.fillStyle = '#050505';
    ctx.fill();
    if (cutout.kind === 'island') {
      ctx.fillStyle = 'rgba(45, 55, 72, 0.9)';
      roundedRectPath(
        ctx,
        x + width - height * 0.62,
        y + height * 0.36,
        height * 0.26,
        height * 0.26,
        height * 0.13,
      );
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      roundedRectPath(
        ctx,
        x + width * 0.36,
        y + height * 0.3,
        width * 0.28,
        height * 0.28,
        width * 0.14,
      );
      ctx.fill();
    }
  }

  ctx.restore();
}

function sourceAssetFor(
  document: DesignDocument,
  layer: CalloutLayer,
  assets: RenderAssets,
): { asset: RenderAsset; sourceLayer?: Layer } | null {
  const sourceLayer = layer.sourceLayerId ? findLayer(document, layer.sourceLayerId) : undefined;
  let assetId = layer.sourceAssetId;
  if (sourceLayer?.type === 'image') assetId = sourceLayer.assetId;
  if (sourceLayer?.type === 'device') assetId = sourceLayer.captureAssetId;
  if (!assetId) return null;
  const asset = assets.get(assetId);
  return asset ? { asset, sourceLayer } : null;
}

function drawCallout(
  ctx: CanvasRenderingContext2D,
  document: DesignDocument,
  layer: CalloutLayer,
  assets: RenderAssets,
): void {
  const source = sourceAssetFor(document, layer, assets);
  if (!source) {
    throw new RenderError(
      'ASSET_MISSING',
      `Callout layer "${layer.name}" has no source capture or image asset.`,
    );
  }
  const { asset, sourceLayer } = source;
  const anchorX = sourceLayer ? sourceLayer.transform.x + layerSize(sourceLayer).width / 2 : 0;
  const anchorY = sourceLayer ? sourceLayer.transform.y + layerSize(sourceLayer).height / 2 : 0;

  ctx.save();
  if (layer.showConnector) {
    ctx.strokeStyle = layer.connectorColor;
    ctx.lineWidth = Math.max(2, layer.borderWidth * 0.35);
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(layer.width / 2, layer.height / 2);
    ctx.lineTo(anchorX, anchorY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (layer.shape === 'circle') {
    ellipsePath(ctx, layer.width, layer.height);
  } else if (layer.shape === 'rounded') {
    roundedRectPath(ctx, 0, 0, layer.width, layer.height, layer.cornerRadius);
  } else {
    ctx.beginPath();
    ctx.rect(0, 0, layer.width, layer.height);
  }
  ctx.clip();
  ctx.fillStyle = '#0B1020';
  ctx.fillRect(0, 0, layer.width, layer.height);
  const sourceFilters =
    sourceLayer && (sourceLayer.type === 'image' || sourceLayer.type === 'device')
      ? sourceLayer.filters
      : undefined;
  const filter = [filterString(sourceFilters), filterString(layer.filters)]
    .filter(Boolean)
    .join(' ');
  if (filter) ctx.filter = filter;
  const targetAspect = layer.width / layer.height;
  let sw = asset.width / layer.zoom;
  let sh = asset.height / layer.zoom;
  if (sw / sh > targetAspect) sw = sh * targetAspect;
  else sh = sw / targetAspect;
  const sx = Math.max(0, (asset.width - sw) / 2);
  const sy = Math.max(0, (asset.height - sh) / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(asset.source, sx, sy, sw, sh, 0, 0, layer.width, layer.height);
  ctx.filter = 'none';
  const sourceRedactions =
    sourceLayer && (sourceLayer.type === 'image' || sourceLayer.type === 'device')
      ? sourceLayer.redactions
      : undefined;
  if (sourceRedactions && sourceRedactions.length > 0) {
    // Redactions are normalised to the full source asset. Map the full asset into
    // the callout so a magnified crop cannot reveal a redacted region.
    drawRedactions(
      ctx,
      sourceRedactions,
      asset,
      {
        sx: 0,
        sy: 0,
        sw: asset.width,
        sh: asset.height,
        dx: (-sx * layer.width) / sw,
        dy: (-sy * layer.height) / sh,
        dw: (asset.width * layer.width) / sw,
        dh: (asset.height * layer.height) / sh,
      },
      0,
      0,
    );
  }
  ctx.restore();

  if (layer.borderWidth > 0) {
    ctx.save();
    ctx.strokeStyle = layer.borderColor;
    ctx.lineWidth = layer.borderWidth;
    if (layer.shape === 'circle') {
      ellipsePath(ctx, layer.width, layer.height);
    } else if (layer.shape === 'rounded') {
      roundedRectPath(ctx, 0, 0, layer.width, layer.height, layer.cornerRadius);
    } else {
      ctx.beginPath();
      ctx.rect(0, 0, layer.width, layer.height);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (layer.label) {
    ctx.save();
    ctx.font = `600 ${Math.max(12, layer.height * 0.08)}px "Inter", system-ui, sans-serif`;
    const metrics = ctx.measureText(layer.label);
    const padding = Math.max(8, layer.height * 0.04);
    const boxW = metrics.width + padding * 2;
    const boxH = Math.max(24, layer.height * 0.12);
    const boxX = (layer.width - boxW) / 2;
    const boxY = layer.height - boxH - padding;
    roundedRectPath(ctx, boxX, boxY, boxW, boxH, boxH / 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer.label, layer.width / 2, boxY + boxH / 2);
    ctx.restore();
  }
}

function drawGroup(
  ctx: CanvasRenderingContext2D,
  document: DesignDocument,
  artboard: Artboard,
  layer: GroupLayer,
  assets: RenderAssets,
  warnings: RenderWarning[],
  missingAsset: 'throw' | 'warn',
): void {
  ctx.save();
  if (layer.clip) {
    roundedRectPath(ctx, 0, 0, layer.width, layer.height, 0);
    ctx.clip();
  }
  for (const child of layer.children) {
    drawLayer(ctx, document, artboard, child, assets, warnings, missingAsset);
  }
  ctx.restore();
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  document: DesignDocument,
  artboard: Artboard,
  layer: Layer,
  assets: RenderAssets,
  warnings: RenderWarning[],
  missingAsset: 'throw' | 'warn',
): void {
  if (!layer.visible || layer.opacity <= 0) return;
  const size = layerSize(layer);
  const offsetX = panoramaOffset(artboard);

  ctx.save();
  ctx.globalAlpha *= layer.opacity;
  applyLayerTransform(ctx, layer, offsetX, size.width, size.height);

  switch (layer.type) {
    case 'shape':
      drawShape(ctx, layer);
      break;
    case 'text':
      drawText(ctx, layer, warnings);
      break;
    case 'image':
      try {
        drawImageLayer(ctx, layer, assets);
      } catch (error) {
        if (
          missingAsset === 'warn' &&
          error instanceof RenderError &&
          error.code === 'ASSET_MISSING'
        ) {
          warnings.push({ code: 'MISSING_ASSET', layerId: layer.id, message: error.message });
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.fillRect(0, 0, layer.width, layer.height);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
          ctx.setLineDash([12, 8]);
          ctx.strokeRect(1, 1, layer.width - 2, layer.height - 2);
          ctx.setLineDash([]);
        } else {
          throw error;
        }
      }
      break;
    case 'device':
      try {
        drawDevice(ctx, layer, assets);
      } catch (error) {
        if (
          missingAsset === 'warn' &&
          error instanceof RenderError &&
          error.code === 'ASSET_MISSING'
        ) {
          warnings.push({ code: 'MISSING_ASSET', layerId: layer.id, message: error.message });
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.fillRect(0, 0, size.width, size.height);
        } else {
          throw error;
        }
      }
      break;
    case 'callout':
      try {
        drawCallout(ctx, document, layer, assets);
      } catch (error) {
        if (
          missingAsset === 'warn' &&
          error instanceof RenderError &&
          error.code === 'ASSET_MISSING'
        ) {
          warnings.push({ code: 'MISSING_ASSET', layerId: layer.id, message: error.message });
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.fillRect(0, 0, layer.width, layer.height);
        } else {
          throw error;
        }
      }
      break;
    case 'group':
      drawGroup(ctx, document, artboard, layer, assets, warnings, missingAsset);
      break;
    default:
      warnings.push({
        code: 'UNKNOWN_LAYER',
        layerId: (layer as Layer).id,
        message: `Unknown layer type "${(layer as Layer).type}" was skipped.`,
      });
  }

  ctx.restore();
}

/**
 * Draws one artboard into the current 2D context using logical (design) pixels.
 * The caller is responsible for scaling the context for previews or exports.
 */
export function drawArtboard(
  ctx: CanvasRenderingContext2D,
  document: DesignDocument,
  artboard: Artboard,
  options: DrawOptions,
): RenderResult {
  const warnings: RenderWarning[] = [];
  const missingAsset = options.missingAsset ?? 'throw';

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, artboard.width, artboard.height);
  ctx.clip();
  ctx.fillStyle = resolvePaint(ctx, artboard.background, artboard.width, artboard.height);
  ctx.fillRect(0, 0, artboard.width, artboard.height);

  for (const layer of document.sharedLayers) {
    drawLayer(ctx, document, artboard, layer, options.assets, warnings, missingAsset);
  }
  for (const layer of artboard.layers) {
    drawLayer(ctx, document, artboard, layer, options.assets, warnings, missingAsset);
  }

  ctx.restore();
  return { width: artboard.width, height: artboard.height, warnings };
}
