import type { DeviceFrame, DeviceFrameStyle, DeviceGeometry, DeviceOrientation } from './types';
import { DEVICE_FRAME_STYLES } from './types';

/**
 * Original vector frames drawn by Appora. No manufacturer artwork, textures or
 * trademarks are bundled. Geometry is versioned so existing projects keep
 * resolving the frame version they were created with. Every base frame is
 * available as a realistic, minimal, clay or frameless presentation; the
 * screen mask and capture binding are identical across styles.
 */
const baseFrames: DeviceFrame[] = [
  {
    id: 'phone-pro-67',
    version: 1,
    name: 'Pro phone · 6.7"',
    platform: 'ios',
    family: 'phone',
    style: 'realistic',
    screen: { width: 1179, height: 2556, cornerRadius: 160 },
    body: { width: 1236, height: 2622, cornerRadius: 188 },
    screenRect: { x: 28.5, y: 33, width: 1179, height: 2556 },
    cutout: { kind: 'island', x: 468, y: 69, width: 300, height: 84, radius: 42 },
    colors: {
      frame: '#3A3A3E',
      frameEdge: '#17171A',
      frameHighlight: '#6E6E73',
      screen: '#000000',
    },
    buttons: [
      { side: 'left', y: 500, height: 110 },
      { side: 'left', y: 680, height: 180 },
      { side: 'right', y: 620, height: 240 },
    ],
    supportedOrientations: ['portrait', 'landscape'],
    licensing: {
      kind: 'original-vector',
      license: 'Appora original asset',
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
      attributionRequired: false,
    },
  },
  {
    id: 'phone-standard-61',
    version: 1,
    name: 'Standard phone · 6.1"',
    platform: 'ios',
    family: 'phone',
    style: 'realistic',
    screen: { width: 1179, height: 2556, cornerRadius: 150 },
    body: { width: 1230, height: 2614, cornerRadius: 178 },
    screenRect: { x: 25.5, y: 29, width: 1179, height: 2556 },
    cutout: { kind: 'island', x: 470, y: 62, width: 290, height: 80, radius: 40 },
    colors: {
      frame: '#D4D4D8',
      frameEdge: '#71717A',
      frameHighlight: '#FAFAFA',
      screen: '#000000',
    },
    buttons: [
      { side: 'left', y: 460, height: 100 },
      { side: 'left', y: 620, height: 160 },
      { side: 'right', y: 580, height: 220 },
    ],
    supportedOrientations: ['portrait', 'landscape'],
    licensing: {
      kind: 'original-vector',
      license: 'Appora original asset',
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
      attributionRequired: false,
    },
  },
  {
    id: 'tablet-pro-129',
    version: 1,
    name: 'Pro tablet · 12.9"',
    platform: 'ios',
    family: 'tablet',
    style: 'realistic',
    screen: { width: 2048, height: 2732, cornerRadius: 76 },
    body: { width: 2154, height: 2838, cornerRadius: 116 },
    screenRect: { x: 53, y: 53, width: 2048, height: 2732 },
    colors: {
      frame: '#2C2C2E',
      frameEdge: '#101012',
      frameHighlight: '#5C5C61',
      screen: '#000000',
    },
    buttons: [
      { side: 'left', y: 420, height: 130 },
      { side: 'right', y: 520, height: 210 },
    ],
    supportedOrientations: ['portrait', 'landscape'],
    licensing: {
      kind: 'original-vector',
      license: 'Appora original asset',
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
      attributionRequired: false,
    },
  },
  {
    id: 'tablet-air-11',
    version: 1,
    name: 'Air tablet · 11"',
    platform: 'ios',
    family: 'tablet',
    style: 'realistic',
    screen: { width: 1668, height: 2388, cornerRadius: 60 },
    body: { width: 1768, height: 2488, cornerRadius: 92 },
    screenRect: { x: 50, y: 50, width: 1668, height: 2388 },
    colors: {
      frame: '#E4E4E7',
      frameEdge: '#A1A1AA',
      frameHighlight: '#FFFFFF',
      screen: '#000000',
    },
    buttons: [
      { side: 'right', y: 300, height: 120 },
      { side: 'right', y: 460, height: 180 },
    ],
    supportedOrientations: ['portrait', 'landscape'],
    licensing: {
      kind: 'original-vector',
      license: 'Appora original asset',
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
      attributionRequired: false,
    },
  },
  {
    id: 'android-phone-68',
    version: 1,
    name: 'Android phone · 6.8"',
    platform: 'android',
    family: 'phone',
    style: 'realistic',
    screen: { width: 1080, height: 2400, cornerRadius: 108 },
    body: { width: 1140, height: 2480, cornerRadius: 138 },
    screenRect: { x: 30, y: 40, width: 1080, height: 2400 },
    cutout: { kind: 'punch-hole', x: 508, y: 78, width: 64, height: 64, radius: 32 },
    colors: {
      frame: '#24262B',
      frameEdge: '#0B0C0E',
      frameHighlight: '#7A7F87',
      screen: '#000000',
    },
    buttons: [
      { side: 'right', y: 480, height: 120 },
      { side: 'right', y: 640, height: 190 },
    ],
    supportedOrientations: ['portrait', 'landscape'],
    licensing: {
      kind: 'original-vector',
      license: 'Appora original asset',
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
      attributionRequired: false,
    },
  },
  {
    id: 'android-tablet-11',
    version: 1,
    name: 'Android tablet · 11"',
    platform: 'android',
    family: 'tablet',
    style: 'realistic',
    screen: { width: 1600, height: 2560, cornerRadius: 64 },
    body: { width: 1700, height: 2660, cornerRadius: 96 },
    screenRect: { x: 50, y: 50, width: 1600, height: 2560 },
    cutout: { kind: 'punch-hole', x: 780, y: 78, width: 40, height: 40, radius: 20 },
    colors: {
      frame: '#26272B',
      frameEdge: '#0D0E10',
      frameHighlight: '#81858C',
      screen: '#000000',
    },
    buttons: [
      { side: 'right', y: 420, height: 140 },
      { side: 'right', y: 600, height: 220 },
    ],
    supportedOrientations: ['portrait', 'landscape'],
    licensing: {
      kind: 'original-vector',
      license: 'Appora original asset',
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
      attributionRequired: false,
    },
  },
];

const styleLabels: Record<DeviceFrameStyle, string> = {
  realistic: 'Realistic',
  minimal: 'Minimal',
  clay: 'Clay',
  frameless: 'Frameless',
};

const styleColors: Partial<Record<DeviceFrameStyle, DeviceFrame['colors']>> = {
  minimal: {
    frame: '#E4E4E7',
    frameEdge: '#A1A1AA',
    frameHighlight: '#FAFAFA',
    screen: '#000000',
  },
  clay: {
    frame: '#D8D2C8',
    frameEdge: '#A8A092',
    frameHighlight: '#F2EEE8',
    screen: '#000000',
  },
};

function withStyle(base: DeviceFrame, style: DeviceFrameStyle): DeviceFrame {
  if (style === 'realistic') return base;
  return {
    ...base,
    id: `${base.id}-${style}`,
    name: `${base.name} · ${styleLabels[style]}`,
    style,
    colors: styleColors[style] ?? base.colors,
    // A frameless presentation has no physical buttons or cutout.
    buttons: style === 'frameless' ? [] : base.buttons,
    cutout: style === 'frameless' ? undefined : base.cutout,
  };
}

const frames: readonly DeviceFrame[] = baseFrames.flatMap((base) =>
  DEVICE_FRAME_STYLES.map((style) => withStyle(base, style)),
);

export type DeviceFrameFilter = {
  platform?: DeviceFrame['platform'];
  family?: DeviceFrame['family'];
  style?: DeviceFrameStyle;
};

export function listDeviceFrames(filter?: DeviceFrameFilter): readonly DeviceFrame[] {
  if (!filter) return frames;
  return frames.filter(
    (frame) =>
      (filter.platform === undefined || frame.platform === filter.platform) &&
      (filter.family === undefined || frame.family === filter.family) &&
      (filter.style === undefined || frame.style === filter.style),
  );
}

export function getDeviceFrame(id: string, version?: number): DeviceFrame | undefined {
  return frames.find(
    (frame) => frame.id === id && (version === undefined || frame.version === version),
  );
}

/** All style presentations for the base frame that owns `id`. */
export function listFrameStyles(id: string): readonly DeviceFrame[] {
  const baseId = id.replace(/-(minimal|clay|frameless)$/, '');
  return frames.filter((frame) => frame.id === baseId || frame.id.startsWith(`${baseId}-`));
}

export function deviceFrameStyleLabel(style: DeviceFrameStyle): string {
  return styleLabels[style];
}

export class DeviceFrameError extends Error {
  readonly code: 'NOT_FOUND' | 'UNSUPPORTED_ORIENTATION';

  constructor(code: DeviceFrameError['code'], message: string) {
    super(message);
    this.name = 'DeviceFrameError';
    this.code = code;
  }
}

export function resolveDeviceGeometry(
  frame: DeviceFrame,
  orientation: DeviceOrientation = 'portrait',
): DeviceGeometry {
  if (!frame.supportedOrientations.includes(orientation)) {
    throw new DeviceFrameError(
      'UNSUPPORTED_ORIENTATION',
      `Device "${frame.id}" does not support ${orientation} orientation.`,
    );
  }

  if (orientation === 'portrait') {
    const geometry: DeviceGeometry = {
      orientation,
      style: frame.style,
      body: { ...frame.body },
      screen: { ...frame.screenRect, cornerRadius: frame.screen.cornerRadius },
      cutout: frame.cutout,
      buttons: frame.buttons,
    };
    return applyStyleGeometry(geometry);
  }

  // Rotate the frame 90° clockwise. New origin is top-left of the rotated body.
  const originalWidth = frame.body.width;
  const rotate = (x: number, y: number) => ({ x: originalWidth - y, y: x });
  const screenTopLeft = rotate(frame.screenRect.x, frame.screenRect.y + frame.screenRect.height);
  const cutout = frame.cutout
    ? {
        ...frame.cutout,
        ...rotate(frame.cutout.x, frame.cutout.y + frame.cutout.height),
        width: frame.cutout.height,
        height: frame.cutout.width,
      }
    : undefined;

  const geometry: DeviceGeometry = {
    orientation,
    style: frame.style,
    body: {
      width: frame.body.height,
      height: frame.body.width,
      cornerRadius: frame.body.cornerRadius,
    },
    screen: {
      x: screenTopLeft.x,
      y: screenTopLeft.y,
      width: frame.screenRect.height,
      height: frame.screenRect.width,
      cornerRadius: frame.screen.cornerRadius,
    },
    cutout,
    buttons: frame.buttons.map((button) => ({
      side: button.side === 'left' ? 'right' : 'left',
      y: originalWidth - (button.y + button.height),
      height: button.height,
    })),
  };
  return applyStyleGeometry(geometry);
}

function applyStyleGeometry(geometry: DeviceGeometry): DeviceGeometry {
  if (geometry.style !== 'frameless') return geometry;
  return {
    ...geometry,
    body: {
      width: geometry.screen.width,
      height: geometry.screen.height,
      cornerRadius: geometry.screen.cornerRadius,
    },
    screen: { ...geometry.screen, x: 0, y: 0 },
    cutout: undefined,
    buttons: [],
  };
}

export function deviceBodyHeight(
  frame: DeviceFrame,
  renderedWidth: number,
  orientation: DeviceOrientation = 'portrait',
): number {
  const geometry = resolveDeviceGeometry(frame, orientation);
  return (renderedWidth / geometry.body.width) * geometry.body.height;
}

export function deviceScreenAspect(
  frame: DeviceFrame,
  orientation: DeviceOrientation = 'portrait',
): number {
  const geometry = resolveDeviceGeometry(frame, orientation);
  return geometry.screen.width / geometry.screen.height;
}
