import type { DeviceFrame, DeviceGeometry, DeviceOrientation } from './types';

/**
 * Original vector frames drawn by Appora. No manufacturer artwork, textures or
 * trademarks are bundled. Geometry is versioned so existing projects keep
 * resolving the frame version they were created with.
 */
const frames: DeviceFrame[] = [
  {
    id: 'phone-pro-67',
    version: 1,
    name: 'Pro phone · 6.7"',
    platform: 'ios',
    family: 'phone',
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
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
    },
  },
  {
    id: 'tablet-pro-129',
    version: 1,
    name: 'Pro tablet · 12.9"',
    platform: 'ios',
    family: 'tablet',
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
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
    },
  },
  {
    id: 'android-phone-68',
    version: 1,
    name: 'Android phone · 6.8"',
    platform: 'android',
    family: 'phone',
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
      note: 'Original generic frame geometry authored for Appora. No manufacturer assets.',
    },
  },
];

export function listDeviceFrames(): readonly DeviceFrame[] {
  return frames;
}

export function getDeviceFrame(id: string, version?: number): DeviceFrame | undefined {
  return frames.find((frame) => frame.id === id && (version === undefined || frame.version === version));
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
    return {
      orientation,
      body: { ...frame.body },
      screen: { ...frame.screenRect, cornerRadius: frame.screen.cornerRadius },
      cutout: frame.cutout,
      buttons: frame.buttons,
    };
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

  return {
    orientation,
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
}

export function deviceBodyHeight(frame: DeviceFrame, renderedWidth: number): number {
  return (renderedWidth / frame.body.width) * frame.body.height;
}

export function deviceScreenAspect(frame: DeviceFrame): number {
  return frame.screen.width / frame.screen.height;
}
