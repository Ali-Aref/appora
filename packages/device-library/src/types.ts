export type DevicePlatform = 'ios' | 'android';
export type DeviceFamily = 'phone' | 'tablet';
export type DeviceOrientation = 'portrait' | 'landscape';

/**
 * Visual treatment of a frame. The geometry and screen mask stay authoritative;
 * the style only changes how the body is painted, so captures keep their
 * binding when the user switches between realistic, minimal, clay and
 * frameless presentations.
 */
export type DeviceFrameStyle = 'realistic' | 'minimal' | 'clay' | 'frameless';

export const DEVICE_FRAME_STYLES: readonly DeviceFrameStyle[] = [
  'realistic',
  'minimal',
  'clay',
  'frameless',
];

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Cutout =
  ({ kind: 'island'; radius: number } & Rect) | ({ kind: 'punch-hole'; radius: number } & Rect);

export type FrameLicensing = {
  kind: 'original-vector';
  /** Human-readable license summary shown in the studio. */
  license: string;
  note: string;
  attributionRequired: boolean;
};

export type DeviceFrame = {
  id: string;
  version: number;
  name: string;
  platform: DevicePlatform;
  family: DeviceFamily;
  style: DeviceFrameStyle;
  /** Native logical screen pixels used by capture assets. */
  screen: { width: number; height: number; cornerRadius: number };
  body: { width: number; height: number; cornerRadius: number };
  screenRect: Rect;
  cutout?: Cutout;
  colors: {
    frame: string;
    frameEdge: string;
    frameHighlight: string;
    screen: string;
  };
  buttons: { side: 'left' | 'right'; y: number; height: number }[];
  supportedOrientations: DeviceOrientation[];
  licensing: FrameLicensing;
};

export type DeviceGeometry = {
  orientation: DeviceOrientation;
  style: DeviceFrameStyle;
  body: { width: number; height: number; cornerRadius: number };
  screen: { x: number; y: number; width: number; height: number; cornerRadius: number };
  cutout?: Cutout;
  buttons: { side: 'left' | 'right'; y: number; height: number }[];
};

/**
 * A store-facing preset is deliberately separate from a visual frame: it
 * describes the capture and storefront requirements for a device class while
 * pointing at the frame used to render it. Users can change the visual frame
 * without changing the preset (and therefore without losing the capture slot).
 */
export type DevicePreset = {
  id: string;
  name: string;
  platform: DevicePlatform;
  family: DeviceFamily;
  frameId: string;
  /** Nominal capture / store screenshot size. Orientation swaps the axes. */
  capture: { width: number; height: number };
  /** Apple/Google-facing slot identifier used by later export validation. */
  storeKey: string;
  defaultOrientation: DeviceOrientation;
  supportedOrientations: DeviceOrientation[];
};

export type CaptureAspectCheck = {
  ok: boolean;
  frameId: string;
  orientation: DeviceOrientation;
  expected: number;
  actual: number;
  tolerance: number;
  message: string;
};
